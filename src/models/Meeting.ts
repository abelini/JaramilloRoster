import type { RosterStatus } from "./Roster";

/** Reunión guardada dentro de un rol. */
export interface Meeting {
  id: number;
  rosterId: number;
  date: string;
  meetingTypeId: number;
}

/** Asignación visible de una reunión. */
export interface MeetingAssignmentView {
  id: number;
  roleId: number;
  roleCode: string;
  roleLabel: string;
  personId: number | null;
  personName: string | null;
}

/** Asignación con los datos necesarios para validar un cambio manual. */
export interface AssignmentDetail {
  id: number;
  meetingId: number;
  rosterId: number;
  date: string;
  meetingTypeLabel: string;
  rosterStatus: RosterStatus;
  roleId: number;
  roleLabel: string;
  personId: number | null;
  personName: string | null;
}

/** Reunión con sus roles excluidos y asignaciones para el panel. */
export interface MeetingView extends Meeting {
  meetingTypeCode: string;
  meetingTypeLabel: string;
  excludedRoleIds: number[];
  assignments: MeetingAssignmentView[];
}
