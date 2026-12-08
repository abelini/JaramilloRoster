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
      congregationName: this.parseCongregationName(values.get("congregationName")),
    };
  }

  /** Guarda la duración del periodo en meses. */
  public async setPeriodMonths(months: 2 | 3 | 4): Promise<void> {
    await this.save("periodMonths", String(months));
  }

  /** Guarda los días de antelación con los que el cron genera el siguiente periodo. */
  public async setGenerateLeadDays(days: number): Promise<void> {
    await this.save("generateLeadDays", String(days));
  }

  /** Guarda el nombre de la congregación que encabeza el rol impreso. */
  public async setCongregationName(name: string): Promise<void> {
    await this.save("congregationName", name);
  }

  /** Inserta o actualiza un ajuste, exista o no la clave. */
  private async save(key: string, value: string): Promise<void> {
    await this.database
      .prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
      .bind(key, value)
      .run();
  }

  /** Normaliza la duración del periodo admitiendo solo 2, 3 o 4 meses. */
  private parsePeriodMonths(value: string | undefined): 2 | 3 | 4 {
    return value === "2" ? 2 : value === "3" ? 3 : 4;
  }

  /** Normaliza los días de antelación para generar el siguiente periodo. */
  private parseLeadDays(value: string | undefined): number {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : 14;
  }

  /** Normaliza el nombre de la congregación; si falta, usa "Jaramillo". */
  private parseCongregationName(value: string | undefined): string {
    const name = value?.trim() ?? "";
    return name === "" ? "Jaramillo" : name;
  }
}
