/** Resultado de generar o recuperar el siguiente periodo. */
export interface GeneratePeriodResult {
  rosterId: number;
  created: boolean;
  period: { startDate: string; endDate: string };
}

/** Resumen de los roles recalculados tras cambiar una fecha importante. */
export interface RecalculationResult {
  draftRosterIds: number[];
  publishedRosterIds: number[];
}

/** Resultado de cambiar manualmente la persona de una asignación. */
export type AssignmentChangeResult = { ok: true } | { ok: false; error: string };
