import type { ImportantDate, ImportantDateType } from "../models/ImportantDate";

interface ImportantDateRow {
  id: number;
  type: string;
  startDate: string;
  endDate: string;
  note: string | null;
}

/** Acceso a las fechas importantes que modifican el calendario. */
export class ImportantDateRepository {
  /** Recibe la base de datos D1 por inyección de dependencias. */
  public constructor(private readonly database: D1Database) {}

  /** Devuelve todas las fechas importantes ordenadas por fecha de inicio. */
  public async list(): Promise<ImportantDate[]> {
    const result = await this.database
      .prepare("SELECT id, type, startDate, endDate, note FROM importantDates ORDER BY startDate, id")
      .all<ImportantDateRow>();

    return result.results.map((row) => this.mapRow(row));
  }

  /** Busca una fecha importante por su identificador. */
  public async findById(id: number): Promise<ImportantDate | null> {
    const row = await this.database
      .prepare("SELECT id, type, startDate, endDate, note FROM importantDates WHERE id = ?")
      .bind(id)
      .first<ImportantDateRow>();

    return row === null ? null : this.mapRow(row);
  }

  /** Crea una fecha importante y devuelve su identificador. */
  public async create(
    type: ImportantDateType,
    startDate: string,
    endDate: string,
    note: string | null,
  ): Promise<number> {
    const inserted = await this.database
      .prepare("INSERT INTO importantDates (type, startDate, endDate, note) VALUES (?, ?, ?, ?)")
      .bind(type, startDate, endDate, note)
      .run();

    return inserted.meta.last_row_id;
  }

  /** Actualiza una fecha importante existente. */
  public async update(
    id: number,
    type: ImportantDateType,
    startDate: string,
    endDate: string,
    note: string | null,
  ): Promise<void> {
    await this.database
      .prepare("UPDATE importantDates SET type = ?, startDate = ?, endDate = ?, note = ? WHERE id = ?")
      .bind(type, startDate, endDate, note, id)
      .run();
  }

  /** Borra una fecha importante. */
  public async delete(id: number): Promise<void> {
    await this.database.prepare("DELETE FROM importantDates WHERE id = ?").bind(id).run();
  }

  /** Convierte una fila de D1 al modelo de dominio validando el tipo. */
  private mapRow(row: ImportantDateRow): ImportantDate {
    return {
      id: row.id,
      type: row.type as ImportantDateType,
      startDate: row.startDate,
      endDate: row.endDate,
      note: row.note,
    };
  }
}
