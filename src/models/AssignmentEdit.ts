import type { AssignmentDetail } from "./Meeting";

/** Persona que puede cubrir una asignación concreta. */
export interface AssignmentCandidate {
  id: number;
  name: string;
  canTakeRole: boolean;
  busyOnDate: boolean;
  assignmentCount: number;
}

/** Datos de la pantalla para cambiar la persona de una asignación. */
export interface AssignmentEditData {
  detail: AssignmentDetail;
  candidates: AssignmentCandidate[];
}
