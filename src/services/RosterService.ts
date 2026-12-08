import type { CalendarBuildInput } from "../models/Calendar";
import type { PeriodRange } from "../models/Period";
import type { Role } from "../models/Role";
import type { Roster } from "../models/Roster";
import type { GeneratePeriodResult, RecalculationResult } from "../models/RosterOutcome";
import type { RosterGenerationPerson } from "../models/RosterGeneration";
import type { RosterTableRow } from "../models/RosterTable";
import { ImportantDateRepository } from "../repositories/ImportantDateRepository";
import { MeetingRepository } from "../repositories/MeetingRepository";
import { PersonRepository } from "../repositories/PersonRepository";
import { RosterRepository } from "../repositories/RosterRepository";
import { SettingsRepository } from "../repositories/SettingsRepository";
import { CalendarDates } from "./CalendarDates";
import { MeetingCalendarBuilder } from "./MeetingCalendarBuilder";
import { RosterGenerator } from "./RosterGenerator";

/** Orquesta la generación, el recálculo y la publicación de los roles. */
export class RosterService {
  /** Recibe los repositorios y servicios por inyección de dependencias. */
  public constructor(
    private readonly people: PersonRepository,
    private readonly importantDates: ImportantDateRepository,
    private readonly meetings: MeetingRepository,
    private readonly rosters: RosterRepository,
    private readonly settings: SettingsRepository,
    private readonly calendarBuilder: MeetingCalendarBuilder,
    private readonly generator: RosterGenerator,
  ) {}

  /** Calcula el siguiente periodo alineado a la duración configurada. */
  public async findNextPeriod(): Promise<PeriodRange> {
    const settings = await this.settings.get();
    const latest = await this.rosters.findLatest();
    const base = latest === null ? CalendarDates.today() : CalendarDates.addDays(latest.periodEnd, 1);
    const startDate = CalendarDates.alignedMonthStart(base, settings.periodMonths);

    return { startDate, endDate: CalendarDates.lastDayOfPeriod(startDate, settings.periodMonths) };
  }

  /** Genera el siguiente periodo en borrador o devuelve el que ya existía. */
  public async generateNextPeriod(): Promise<GeneratePeriodResult> {
    const period = await this.findNextPeriod();
    const existing = await this.rosters.findByPeriodStart(period.startDate);
    if (existing !== null) {
      return { rosterId: existing.id, created: false, period };
    }

    const rosterId = await this.createRoster(period);
    return { rosterId, created: true, period };
  }

  /** Genera el siguiente periodo solo si está dentro de la ventana configurada. */
  public async generateIfDue(): Promise<GeneratePeriodResult | null> {
    const settings = await this.settings.get();
    const period = await this.findNextPeriod();
    const existing = await this.rosters.findByPeriodStart(period.startDate);
    if (existing !== null) {
      return null;
    }

    const daysUntilStart = CalendarDates.daysBetween(CalendarDates.today(), period.startDate);
    if (daysUntilStart > settings.generateLeadDays) {
      return null;
    }

    try {
      const rosterId = await this.createRoster(period);
      return { rosterId, created: true, period };
    } catch (error) {
      // Otra ejecución pudo crear el periodo entre la comprobación y la inserción.
      const created = await this.rosters.findByPeriodStart(period.startDate);
      if (created !== null) {
        return null;
      }
      throw error;
    }
  }

  /** Recalcula un rol concreto conservando su estado y su fecha de publicación. */
  public async recalculate(rosterId: number): Promise<void> {
    const roster = await this.rosters.findById(rosterId);
    if (roster === null) {
      throw new Error(`No existe el rol ${rosterId}.`);
    }

    await this.rebuild(rosterId, { startDate: roster.periodStart, endDate: roster.periodEnd });
  }

  /** Avanza una reunión el turno del presidente y reconstruye el rol. */
  public async rotateChairman(rosterId: number): Promise<void> {
    const roster = await this.rosters.findById(rosterId);
    if (roster === null) {
      throw new Error(`No existe el rol ${rosterId}.`);
    }

    await this.rosters.updateRotationOffset(rosterId, roster.rotationOffset + 1);
    await this.rebuild(rosterId, { startDate: roster.periodStart, endDate: roster.periodEnd });
  }

  /**
   * Recalcula los borradores afectados por un rango de fechas y, si se pide,
   * también los roles publicados afectados.
   */
  public async recalculateAffected(
    startDate: string,
    endDate: string,
    includePublished: boolean,
  ): Promise<RecalculationResult> {
    const affected = await this.rosters.listOverlapping(startDate, endDate);
    const result: RecalculationResult = { draftRosterIds: [], publishedRosterIds: [] };

    for (const roster of affected) {
      if (roster.status === "published") {
        result.publishedRosterIds.push(roster.id);
        if (includePublished) {
          await this.rebuild(roster.id, { startDate: roster.periodStart, endDate: roster.periodEnd });
        }
      } else {
        result.draftRosterIds.push(roster.id);
        await this.rebuild(roster.id, { startDate: roster.periodStart, endDate: roster.periodEnd });
      }
    }

    return result;
  }

  /** Publica un rol y guarda la fecha de publicación. */
  public async publish(rosterId: number): Promise<void> {
    await this.rosters.updateStatus(rosterId, "published", new Date().toISOString());
  }

  /**
   * Devuelve las filas de la tabla del rol incluyendo las reuniones suspendidas,
   * para que las semanas sin asignaciones no parezcan saltadas.
   */
  public async listTableRows(roster: Roster): Promise<RosterTableRow[]> {
    const input = await this.loadCalendarInput({ startDate: roster.periodStart, endDate: roster.periodEnd });
    const slots = this.calendarBuilder.build(input, true);
    const actual = await this.meetings.listByRoster(roster.id);
    const actualByKey = new Map(actual.map((meeting) => [`${meeting.date}|${meeting.meetingTypeId}`, meeting]));
    const typeById = new Map(input.meetingTypes.map((type) => [type.id, type]));
    const rows: RosterTableRow[] = [];
    const usedKeys = new Set<string>();

    for (const slot of slots) {
      const key = `${slot.date}|${slot.meetingTypeId}`;
      const meeting = actualByKey.get(key);
      if (meeting !== undefined) {
        usedKeys.add(key);
      }
      const type = typeById.get(slot.meetingTypeId);
      rows.push({
        date: slot.date,
        meetingTypeId: slot.meetingTypeId,
        meetingTypeCode: type?.code ?? "",
        meetingTypeLabel: type?.label ?? "",
        assignments: meeting?.assignments ?? [],
        excludedRoleIds: meeting?.excludedRoleIds ?? [],
        suspended: meeting === undefined,
        suspension: slot.suspension,
      });
    }

    for (const meeting of actual) {
      const key = `${meeting.date}|${meeting.meetingTypeId}`;
      if (usedKeys.has(key)) {
        continue;
      }
      rows.push({
        date: meeting.date,
        meetingTypeId: meeting.meetingTypeId,
        meetingTypeCode: meeting.meetingTypeCode,
        meetingTypeLabel: meeting.meetingTypeLabel,
        assignments: meeting.assignments,
        excludedRoleIds: meeting.excludedRoleIds,
        suspended: false,
      });
    }

    return rows.sort(
      (first, second) => first.date.localeCompare(second.date) || first.meetingTypeId - second.meetingTypeId,
    );
  }

  /** Elimina una reunión concreta de un rol. */
  public async removeMeeting(meetingId: number): Promise<void> {
    await this.meetings.deleteMeeting(meetingId);
  }

  /** Excluye un rol de una reunión concreta. */
  public async excludeRole(meetingId: number, roleId: number): Promise<void> {
    await this.meetings.excludeRole(meetingId, roleId);
  }

  /** Crea el rol y lo rellena con el calendario y las asignaciones. */
  private async createRoster(period: PeriodRange): Promise<number> {
    const rosterId = await this.rosters.create(period.startDate, period.endDate, "draft");
    await this.rebuild(rosterId, period);

    return rosterId;
  }

  /** Reconstruye el calendario y las asignaciones de un rol existente. */
  private async rebuild(rosterId: number, period: PeriodRange): Promise<void> {
    const roster = await this.rosters.findById(rosterId);
    const input = await this.loadCalendarInput(period);
    const meetings = this.calendarBuilder.build(input);
    const people = await this.people.listActiveWithRoles();
    const history = await this.meetings.loadHistory(period.startDate);

    const generationPeople: RosterGenerationPerson[] = people.map((person) => {
      const previous = history.get(person.id);
      return {
        id: person.id,
        name: person.name,
        roleIds: person.roleIds,
        priorRoleCounts: previous?.roleCounts ?? new Map<number, number>(),
        priorTotalCount: previous?.totalCount ?? 0,
        priorLastAssignedDate: previous?.lastAssignedDate ?? null,
      };
    });

    const chairmanRoleId = this.findRoleId(input.roles, "chairman");
    const generation = this.generator.generate({
      meetings: meetings.map((meeting) => ({
        date: meeting.date,
        meetingTypeId: meeting.meetingTypeId,
        requiredRoleIds: meeting.requiredRoleIds,
      })),
      people: generationPeople,
      rolePriority: this.resolveRolePriority(input.roles),
      rotation:
        chairmanRoleId === null
          ? undefined
          : { roleId: chairmanRoleId, offset: roster?.rotationOffset ?? 0 },
    });

    await this.rosters.saveContent(rosterId, meetings, generation.assignments);
  }

  /** Devuelve el identificador de un rol por su código, o nulo si no existe. */
  private findRoleId(roles: Role[], code: string): number | null {
    const role = roles.find((candidate) => candidate.code === code);
    return role?.id ?? null;
  }

  /** Devuelve los roles que se asignan primero: presidente y lector de la Atalaya. */
  private resolveRolePriority(roles: Role[]): number[] {
    const priorityCodes = ["chairman", "articleReader"];
    return priorityCodes.flatMap((code) => {
      const role = roles.find((candidate) => candidate.code === code);
      return role === undefined ? [] : [role.id];
    });
  }

  /** Carga los datos de calendario necesarios para un periodo. */
  private async loadCalendarInput(period: PeriodRange): Promise<CalendarBuildInput> {
    const roles = await this.people.listRoles();
    const meetingTypes = await this.meetings.listMeetingTypes();
    const meetingTypeRoles = await this.meetings.listMeetingTypeRoles();
    const schedules = await this.meetings.listSchedules();
    const importantDates = await this.importantDates.list();

    return {
      periodStart: period.startDate,
      periodEnd: period.endDate,
      roles,
      meetingTypes,
      meetingTypeRoles,
      schedules,
      importantDates,
    };
  }
}
