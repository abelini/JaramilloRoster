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
  /** Desfase aplicado al turno del presidente; 0 es el reparto base. */
  rotationOffset: number;
}
