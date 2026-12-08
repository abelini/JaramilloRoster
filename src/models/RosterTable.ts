import type { MeetingSuspension } from "./Calendar";
import type { MeetingAssignmentView } from "./Meeting";

/** Fila de la tabla del rol, incluida la reunión suspendida o sin asignaciones. */
export interface RosterTableRow {
  date: string;
  meetingTypeId: number;
  meetingTypeCode: string;
  meetingTypeLabel: string;
  assignments: MeetingAssignmentView[];
  excludedRoleIds: number[];
  /** Verdadero cuando la reunión no existe en el rol (asamblea, suspensión o reunión quitada). */
  suspended: boolean;
  /** Causa de la suspensión; ausente si la reunión se quitó manualmente. */
  suspension?: MeetingSuspension;
}
