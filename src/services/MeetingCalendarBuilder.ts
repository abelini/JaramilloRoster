import type { CalendarBuildInput, CalendarMeeting, WeekEffect } from "../models/Calendar";
import type { ImportantDate } from "../models/ImportantDate";
import type { MeetingType } from "../models/MeetingType";
import { CalendarDates } from "./CalendarDates";
import { ImportantDateRules } from "./ImportantDateRules";

/** Reglas fijas de las fechas importantes y del calendario de reuniones. */
export class MeetingCalendarBuilder {
  /** Construye las reuniones del periodo aplicando horarios y fechas importantes. */
  public build(input: CalendarBuildInput, includeSuspended = false): CalendarMeeting[] {
    const roleIdsByType = new Map<number, number[]>();
    for (const relation of input.meetingTypeRoles) {
      const current = roleIdsByType.get(relation.meetingTypeId) ?? [];
      current.push(relation.roleId);
      roleIdsByType.set(relation.meetingTypeId, current);
    }

    const readerRoleIds = input.roles
      .filter((role) => role.code === "studyReader" || role.code === "articleReader")
      .map((role) => role.id);

    const meetings: CalendarMeeting[] = [];
    const firstMonday = CalendarDates.startOfWeek(input.periodStart);
    const lastSunday = CalendarDates.endOfWeek(input.periodEnd);

    for (let weekStart = firstMonday; weekStart <= lastSunday; weekStart = CalendarDates.addDays(weekStart, 7)) {
      const effect = this.buildWeekEffect(weekStart, input.importantDates);

      for (const meetingType of input.meetingTypes) {
        const isMidweek = meetingType.code === "midweek";
        const suspendedByWeek = isMidweek ? effect.suspendsMidweek : effect.suspendsWeekend;
        const suspended = effect.hasAssembly || suspendedByWeek;
        if (suspended && !includeSuspended) {
          continue;
        }

        const dates =
          isMidweek && effect.hasVisit && !effect.hasAssembly
            ? this.moveMidweekToTuesday(weekStart, input)
            : this.findMeetingDates(meetingType, weekStart, input);

        for (const date of dates) {
          if (suspended) {
            const suspension = effect.hasAssembly
              ? effect.assemblyType === "regional"
                ? "regionalAssembly"
                : "circuitAssembly"
              : "memorial";
            meetings.push({
              date,
              meetingTypeId: meetingType.id,
              requiredRoleIds: [],
              excludedRoleIds: [],
              suspended: true,
              suspension,
            });
            continue;
          }

          const requiredRoleIds = [...(roleIdsByType.get(meetingType.id) ?? [])].sort((a, b) => a - b);
          const excludedRoleIds = effect.hasVisit
            ? requiredRoleIds.filter((roleId) => readerRoleIds.includes(roleId))
            : [];

          meetings.push({
            date,
            meetingTypeId: meetingType.id,
            requiredRoleIds: requiredRoleIds.filter((roleId) => !excludedRoleIds.includes(roleId)),
            excludedRoleIds,
          });
        }
      }
    }

    return meetings.sort((a, b) => a.date.localeCompare(b.date) || a.meetingTypeId - b.meetingTypeId);
  }

  /** Describe en español el efecto de una fecha importante sobre su semana. */
  public describeEffect(date: ImportantDate, importantDates: ImportantDate[]): string {
    const weekEffect = this.buildWeekEffect(CalendarDates.startOfWeek(date.startDate), importantDates);
    const label = CalendarDates.formatWeekLabel(date.startDate);

    if (weekEffect.hasAssembly) {
      return `${label}: sin reuniones.`;
    }

    if (date.type === "overseerVisit") {
      return `${label}: la reunión de entre semana pasa al martes y los lectores quedan sin asignar.`;
    }

    if (date.type === "memorial") {
      if (weekEffect.suspendsWeekend) {
        return `${label}: se suspende la reunión de fin de semana.`;
      }
      if (weekEffect.suspendsMidweek) {
        return weekEffect.hasVisit
          ? `${label}: se suspende la reunión de entre semana (martes, por la visita).`
          : `${label}: se suspende la reunión de entre semana.`;
      }
    }

    return `${label}: sin efecto sobre las reuniones.`;
  }

  /** Calcula asamblea, visita, turno y suspensiones de una semana concreta. */
  private buildWeekEffect(weekStart: string, importantDates: ImportantDate[]): WeekEffect {
    const weekEnd = CalendarDates.addDays(weekStart, 6);
    const effect: WeekEffect = {
      hasAssembly: false,
      assemblyType: null,
      hasVisit: false,
      suspendsMidweek: false,
      suspendsWeekend: false,
    };

    for (const date of importantDates) {
      if (!CalendarDates.rangesOverlap(weekStart, weekEnd, date.startDate, date.endDate)) {
        continue;
      }

      if (date.type === "regionalAssembly") {
        effect.hasAssembly = true;
        effect.assemblyType = "regional";
      } else if (ImportantDateRules.isAssembly(date.type)) {
        effect.hasAssembly = true;
        effect.assemblyType = effect.assemblyType ?? "circuit";
      }

      if (date.type === "overseerVisit") {
        effect.hasVisit = true;
      }

      if (date.type === "memorial") {
        // Se toma el primer día de la conmemoración dentro de la semana para no suspender dos reuniones.
        const firstDay = date.startDate > weekStart ? date.startDate : weekStart;
        if (CalendarDates.weekday(firstDay) <= 5) {
          effect.suspendsMidweek = true;
        } else {
          effect.suspendsWeekend = true;
        }
      }
    }

    return effect;
  }

  /** Devuelve las fechas de la semana en que se celebra un tipo según su horario vigente. */
  private findMeetingDates(meetingType: MeetingType, weekStart: string, input: CalendarBuildInput): string[] {
    const weekEnd = CalendarDates.addDays(weekStart, 6);
    const from = weekStart > input.periodStart ? weekStart : input.periodStart;
    const to = weekEnd < input.periodEnd ? weekEnd : input.periodEnd;
    const dates: string[] = [];

    for (let date = from; date <= to; date = CalendarDates.addDays(date, 1)) {
      const effectiveWeekday = this.effectiveWeekday(meetingType.id, date, input);
      if (effectiveWeekday === CalendarDates.weekday(date)) {
        dates.push(date);
      }
    }

    return dates;
  }

  /** Devuelve el martes de la semana si cae dentro del periodo; si no, ninguna fecha. */
  private moveMidweekToTuesday(weekStart: string, input: CalendarBuildInput): string[] {
    const tuesday = CalendarDates.addDays(weekStart, 1);
    return CalendarDates.isWithin(tuesday, input.periodStart, input.periodEnd) ? [tuesday] : [];
  }

  /** Obtiene el día de la semana vigente de un tipo en una fecha concreta. */
  private effectiveWeekday(meetingTypeId: number, date: string, input: CalendarBuildInput): number | null {
    let weekday: number | null = null;
    let effectiveFrom = "";

    for (const schedule of input.schedules) {
      if (schedule.meetingTypeId !== meetingTypeId || schedule.effectiveFrom > date) {
        continue;
      }
      if (schedule.effectiveFrom >= effectiveFrom) {
        effectiveFrom = schedule.effectiveFrom;
        weekday = schedule.weekday;
      }
    }

    return weekday;
  }
}
