import type { CalendarMeeting } from "../models/Calendar";
import type { GeneratedAssignment } from "../models/RosterGeneration";
import type { Roster, RosterStatus } from "../models/Roster";

interface RosterRow {
  id: number;
  periodStart: string;
  periodEnd: string;
  status: string;
  createdAt: string;
  publishedAt: string | null;
  rotationOffset: number;
}

/** Acceso a los roles de asignaciones y a su contenido. */
export class RosterRepository {
  /** Recibe la base de datos D1 por inyección de dependencias. */
  public constructor(private readonly database: D1Database) {}

  /** Devuelve todos los roles ordenados del periodo más reciente al más antiguo. */
  public async list(): Promise<Roster[]> {
    const result = await this.database
      .prepare("SELECT id, periodStart, periodEnd, status, createdAt, publishedAt, rotationOffset FROM rosters ORDER BY periodStart DESC")
      .all<RosterRow>();

    return result.results.map((row) => this.mapRow(row));
  }

  /** Busca un rol por su identificador. */
  public async findById(id: number): Promise<Roster | null> {
    const row = await this.database
      .prepare("SELECT id, periodStart, periodEnd, status, createdAt, publishedAt, rotationOffset FROM rosters WHERE id = ?")
      .bind(id)
      .first<RosterRow>();

    return row === null ? null : this.mapRow(row);
  }

  /** Devuelve el rol más reciente, publicado o no. */
  public async findLatest(): Promise<Roster | null> {
    const row = await this.database
      .prepare("SELECT id, periodStart, periodEnd, status, createdAt, publishedAt, rotationOffset FROM rosters ORDER BY periodStart DESC LIMIT 1")
      .first<RosterRow>();

    return row === null ? null : this.mapRow(row);
  }

  /** Devuelve el rol publicado más reciente, que es el que sirve la API. */
  public async findLatestPublished(): Promise<Roster | null> {
    const row = await this.database
      .prepare(
        "SELECT id, periodStart, periodEnd, status, createdAt, publishedAt, rotationOffset FROM rosters WHERE status = 'published' ORDER BY periodStart DESC LIMIT 1",
      )
      .first<RosterRow>();

    return row === null ? null : this.mapRow(row);
  }

  /** Devuelve un rol publicado por su identificador. */
  public async findPublishedById(id: number): Promise<Roster | null> {
    const row = await this.database
      .prepare(
        "SELECT id, periodStart, periodEnd, status, createdAt, publishedAt, rotationOffset FROM rosters WHERE id = ? AND status = 'published'",
      )
      .bind(id)
      .first<RosterRow>();

    return row === null ? null : this.mapRow(row);
  }

  /** Devuelve el rol publicado que empieza exactamente en la fecha indicada. */
  public async findPublishedByPeriodStart(periodStart: string): Promise<Roster | null> {
    const row = await this.database
      .prepare(
        "SELECT id, periodStart, periodEnd, status, createdAt, publishedAt, rotationOffset FROM rosters WHERE periodStart = ? AND status = 'published'",
      )
      .bind(periodStart)
      .first<RosterRow>();

    return row === null ? null : this.mapRow(row);
  }

  /** Devuelve el rol publicado cuyo periodo contiene la fecha indicada. */
  public async findPublishedCovering(date: string): Promise<Roster | null> {
    const row = await this.database
      .prepare(
        "SELECT id, periodStart, periodEnd, status, createdAt, publishedAt, rotationOffset FROM rosters WHERE status = 'published' AND periodStart <= ? AND periodEnd >= ? ORDER BY periodStart DESC LIMIT 1",
      )
      .bind(date, date)
      .first<RosterRow>();

    return row === null ? null : this.mapRow(row);
  }

  /** Devuelve el siguiente rol publicado después del inicio indicado. */
  public async findNextPublishedAfter(periodStart: string): Promise<Roster | null> {
    const row = await this.database
      .prepare(
        "SELECT id, periodStart, periodEnd, status, createdAt, publishedAt, rotationOffset FROM rosters WHERE status = 'published' AND periodStart > ? ORDER BY periodStart ASC LIMIT 1",
      )
      .bind(periodStart)
      .first<RosterRow>();

    return row === null ? null : this.mapRow(row);
  }

  /** Busca un rol por la fecha de inicio de su periodo. */
  public async findByPeriodStart(periodStart: string): Promise<Roster | null> {
    const row = await this.database
      .prepare("SELECT id, periodStart, periodEnd, status, createdAt, publishedAt, rotationOffset FROM rosters WHERE periodStart = ?")
      .bind(periodStart)
      .first<RosterRow>();

    return row === null ? null : this.mapRow(row);
  }

  /** Devuelve los roles cuyo periodo se solapa con el rango indicado. */
  public async listOverlapping(startDate: string, endDate: string): Promise<Roster[]> {
    const result = await this.database
      .prepare(
        "SELECT id, periodStart, periodEnd, status, createdAt, publishedAt, rotationOffset FROM rosters WHERE periodStart <= ? AND periodEnd >= ? ORDER BY periodStart DESC",
      )
      .bind(endDate, startDate)
      .all<RosterRow>();

    return result.results.map((row) => this.mapRow(row));
  }

  /** Crea un rol vacío con el estado indicado y devuelve su identificador. */
  public async create(periodStart: string, periodEnd: string, status: RosterStatus): Promise<number> {
    const inserted = await this.database
      .prepare("INSERT INTO rosters (periodStart, periodEnd, status) VALUES (?, ?, ?)")
      .bind(periodStart, periodEnd, status)
      .run();

    return inserted.meta.last_row_id;
  }

  /** Cambia el estado de un rol y su fecha de publicación. */
  public async updateStatus(id: number, status: RosterStatus, publishedAt: string | null): Promise<void> {
    await this.database
      .prepare("UPDATE rosters SET status = ?, publishedAt = ? WHERE id = ?")
      .bind(status, publishedAt, id)
      .run();
  }

  /**
   * Elimina un rol junto con sus asignaciones, exclusiones y reuniones.
   * El borrado es en cascada y en ese orden, así que no quedan asignaciones huérfanas
   * aunque las claves foráneas estuvieran desactivadas.
   */
  public async delete(id: number): Promise<void> {
    await this.database
      .prepare("DELETE FROM assignments WHERE meetingId IN (SELECT id FROM meetings WHERE rosterId = ?)")
      .bind(id)
      .run();
    await this.database
      .prepare("DELETE FROM meetingRoleExclusions WHERE meetingId IN (SELECT id FROM meetings WHERE rosterId = ?)")
      .bind(id)
      .run();
    await this.database.prepare("DELETE FROM meetings WHERE rosterId = ?").bind(id).run();
    await this.database.prepare("DELETE FROM rosters WHERE id = ?").bind(id).run();
  }

  /** Guarda el desfase de rotación del turno del presidente. */
  public async updateRotationOffset(id: number, rotationOffset: number): Promise<void> {
    await this.database
      .prepare("UPDATE rosters SET rotationOffset = ? WHERE id = ?")
      .bind(rotationOffset, id)
      .run();
  }

  /** Reemplaza las reuniones, exclusiones y asignaciones de un rol. */
  public async saveContent(
    rosterId: number,
    meetings: CalendarMeeting[],
    assignments: GeneratedAssignment[],
  ): Promise<void> {
    const assignmentByKey = new Map<string, GeneratedAssignment>();
    for (const assignment of assignments) {
      assignmentByKey.set(`${assignment.meetingDate}|${assignment.roleId}`, assignment);
    }

    await this.database
      .prepare("DELETE FROM assignments WHERE meetingId IN (SELECT id FROM meetings WHERE rosterId = ?)")
      .bind(rosterId)
      .run();
    await this.database
      .prepare("DELETE FROM meetingRoleExclusions WHERE meetingId IN (SELECT id FROM meetings WHERE rosterId = ?)")
      .bind(rosterId)
      .run();
    await this.database.prepare("DELETE FROM meetings WHERE rosterId = ?").bind(rosterId).run();

    for (const meeting of meetings) {
      const inserted = await this.database
        .prepare("INSERT INTO meetings (rosterId, date, meetingTypeId) VALUES (?, ?, ?)")
        .bind(rosterId, meeting.date, meeting.meetingTypeId)
        .run();
      const meetingId = inserted.meta.last_row_id;

      for (const roleId of meeting.excludedRoleIds) {
        await this.database
          .prepare("INSERT OR IGNORE INTO meetingRoleExclusions (meetingId, roleId) SELECT ?, id FROM roles WHERE id = ?")
          .bind(meetingId, roleId)
          .run();
      }

      for (const roleId of meeting.requiredRoleIds) {
        const assignment = assignmentByKey.get(`${meeting.date}|${roleId}`);
        await this.database
          .prepare("INSERT INTO assignments (meetingId, roleId, personId) SELECT ?, id, ? FROM roles WHERE id = ?")
          .bind(meetingId, assignment?.personId ?? null, roleId)
          .run();
      }
    }
  }

  /** Convierte una fila de D1 al modelo de rol. */
  private mapRow(row: RosterRow): Roster {
    return {
      id: row.id,
      periodStart: row.periodStart,
      periodEnd: row.periodEnd,
      status: row.status === "published" ? "published" : "draft",
      createdAt: row.createdAt,
      publishedAt: row.publishedAt,
      rotationOffset: row.rotationOffset,
    };
  }
}
