import type { ImportantDateType } from "../models/ImportantDate";

/** Reglas fijas de duración y efecto de cada tipo de fecha importante. */
export class ImportantDateRules {
  /** Indica si el tipo suspende todas las reuniones de su semana por asamblea. */
  public static isAssembly(type: ImportantDateType): boolean {
    return (
      type === "regionalAssembly" ||
      type === "circuitAssemblyWithBranch" ||
      type === "circuitAssemblyWithOverseer"
    );
  }

  /**
   * Indica si el tipo dura un solo día y, por tanto, no admite rango:
   * las asambleas de circuito y la conmemoración.
   */
  public static isSingleDay(type: ImportantDateType): boolean {
    return (
      type === "circuitAssemblyWithBranch" ||
      type === "circuitAssemblyWithOverseer" ||
      type === "memorial"
    );
  }

  /** Ajusta el rango: los tipos de un solo día usan la fecha de inicio como fecha de fin. */
  public static normalizeRange(
    type: ImportantDateType,
    startDate: string,
    endDate: string,
  ): { startDate: string; endDate: string } {
    return ImportantDateRules.isSingleDay(type) ? { startDate, endDate: startDate } : { startDate, endDate };
  }
}
