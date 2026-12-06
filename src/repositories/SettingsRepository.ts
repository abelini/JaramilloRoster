import type { AppSettings } from "../models/AppSettings";

interface SettingRow {
  key: string;
  value: string;
}

/** Lectura de los parámetros guardados en la tabla `settings`. */
export class SettingsRepository {
  /** Recibe la base de datos D1 por inyección de dependencias. */
  public constructor(private readonly database: D1Database) {}

  /** Devuelve la configuración con valores por defecto si falta o no es válida. */
  public async get(): Promise<AppSettings> {
    const result = await this.database.prepare("SELECT key, value FROM settings").all<SettingRow>();
    const values = new Map(result.results.map((row) => [row.key, row.value]));

    return {
      periodMonths: this.parsePeriodMonths(values.get("periodMonths")),
      generateLeadDays: this.parseLeadDays(values.get("generateLeadDays")),
    };
  }

  /** Normaliza la duración del periodo admitiendo solo 2 o 4 meses. */
  private parsePeriodMonths(value: string | undefined): 2 | 4 {
    return value === "2" ? 2 : 4;
  }

  /** Normaliza los días de antelación para generar el siguiente periodo. */
  private parseLeadDays(value: string | undefined): number {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : 14;
  }
}
