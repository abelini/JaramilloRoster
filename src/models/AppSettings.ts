/** Parámetros configurables de la aplicación. */
export interface AppSettings {
  periodMonths: 2 | 3 | 4;
  generateLeadDays: number;
  /** Nombre de la congregación que aparece en el encabezado impreso del rol. */
  congregationName: string;
}
