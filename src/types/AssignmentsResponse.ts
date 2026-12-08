/** Persona tal como la devuelve la API. */
export interface AssignmentPersonPayload {
  id: number;
  name: string;
}

/** Asignación de un rol en la API. */
export interface AssignmentPayload {
  role: string;
  person: AssignmentPersonPayload | null;
}

/** Reunión tal como la devuelve la API. */
export interface MeetingPayload {
  date: string;
  type: string;
  assignments: AssignmentPayload[];
}

/** Referencia al siguiente rol publicado, con su URL relativa. */
export interface NextRosterPayload {
  id: number;
  url: string;
}

/** Respuesta de `GET /api/assignments`. */
export interface AssignmentsResponse {
  id: number;
  period: { startDate: string; endDate: string };
  generatedAt: string;
  next: NextRosterPayload | null;
  meetings: MeetingPayload[];
}
