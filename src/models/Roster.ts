/** Estado de un rol de asignaciones. */
export type RosterStatus = "draft" | "published";

/** Rol de asignaciones de un periodo. */
export interface Roster {
  id: number;
  periodStart: string;
  periodEnd: string;
  status: RosterStatus;
  createdAt: string;
  publishedAt: string | null;
}
