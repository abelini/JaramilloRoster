import type { ImportantDate } from "./ImportantDate";
import type { MeetingSchedule } from "./MeetingSchedule";
import type { MeetingType, MeetingTypeRole } from "./MeetingType";
import type { Role } from "./Role";

/** Reunión calculada por el calendario, antes de asignar personas. */
export interface CalendarMeeting {
  date: string;
  meetingTypeId: number;
  requiredRoleIds: number[];
  excludedRoleIds: number[];
  /** Verdadero cuando la reunión se muestra en la tabla pero está suspendida. */
  suspended?: boolean;
}

/** Datos necesarios para construir el calendario de un periodo. */
export interface CalendarBuildInput {
  periodStart: string;
  periodEnd: string;
  roles: Role[];
  meetingTypes: MeetingType[];
  meetingTypeRoles: MeetingTypeRole[];
  schedules: MeetingSchedule[];
  importantDates: ImportantDate[];
}

/** Efectos que una o varias fechas importantes provocan en una semana. */
export interface WeekEffect {
  hasAssembly: boolean;
  hasVisit: boolean;
  suspendsMidweek: boolean;
  suspendsWeekend: boolean;
}
