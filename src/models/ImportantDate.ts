/** Tipos de fecha importante admitidos. */
export type ImportantDateType =
  | "regionalAssembly"
  | "circuitAssemblyWithBranch"
  | "circuitAssemblyWithOverseer"
  | "overseerVisit"
  | "memorial";

/** Fecha que altera el calendario de uno o varios periodos. */
export interface ImportantDate {
  id: number;
  type: ImportantDateType;
  startDate: string;
  endDate: string;
  note: string | null;
}

/** Etiquetas en español de los tipos de fecha importante. */
export const importantDateTypeLabels: Record<ImportantDateType, string> = {
  regionalAssembly: "Asamblea regional",
  circuitAssemblyWithBranch: "Asamblea de circuito con el representante de la sucursal",
  circuitAssemblyWithOverseer: "Asamblea de circuito con el superintendente de circuito",
  overseerVisit: "Visita del superintendente",
  memorial: "Conmemoración",
};

/** Tipos válidos para los formularios del panel. */
export const importantDateTypes: ImportantDateType[] = [
  "regionalAssembly",
  "circuitAssemblyWithBranch",
  "circuitAssemblyWithOverseer",
  "overseerVisit",
  "memorial",
];
