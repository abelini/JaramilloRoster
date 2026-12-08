import type { ImportantDate } from "./ImportantDate";
import type { MeetingSchedule } from "./MeetingSchedule";
import type { MeetingType, MeetingTypeRole } from "./MeetingType";
import type { Role } from "./Role";

/** Causa por la que una reunión aparece suspendida en la tabla del rol. */
export type MeetingSuspension = "regionalAssembly" | "circuitAssembly" | "memorial";

/** Reunión calculada por el calendario, antes de asignar personas. */
export interface CalendarMeeting {
  date: string;
  meetingTypeId: number;
  requiredRoleIds: number[];
  excludedRoleIds: number[];
  /** Verdadero cuando la reunión se muestra en la tabla pero está suspendida. */
  suspended?: boolean;
  /** Motivo de la suspensión, para mostrar el icono adecuado. */
  suspension?: MeetingSuspension;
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
  /** Tipo de asamblea de la semana: regional o de circuito. */
  assemblyType: "regional" | "circuit" | null;
  hasVisit: boolean;
  suspendsMidweek: boolean;
  suspendsWeekend: boolean;
}
