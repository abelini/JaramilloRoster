/** Historial de una persona en el periodo anterior. */
export interface PersonHistory {
  roleCounts: Map<number, number>;
  totalCount: number;
  lastAssignedDate: string | null;
}
