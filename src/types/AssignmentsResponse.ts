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

/** Respuesta de `GET /api/assignments`. */
export interface AssignmentsResponse {
  period: { startDate: string; endDate: string };
  generatedAt: string;
  meetings: MeetingPayload[];
}
