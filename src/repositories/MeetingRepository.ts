import type { AssignmentDetail, Meeting, MeetingView } from "../models/Meeting";
import type { MeetingSchedule } from "../models/MeetingSchedule";
import type { MeetingType, MeetingTypeRole } from "../models/MeetingType";
import type { PersonHistory } from "../models/PersonHistory";

interface MeetingRow {
  id: number;
  rosterId: number;
  date: string;
  meetingTypeId: number;
  meetingTypeCode: string;
  meetingTypeLabel: string;
}

interface ExclusionRow {
  meetingId: number;
  roleId: number;
}

interface AssignmentRow {
  id: number;
  meetingId: number;
  roleId: number;
  roleCode: string;
  roleLabel: string;
  personId: number | null;
  personName: string | null;
}

interface HistoryRow {
  personId: number;
  roleId: number;
  date: string;
}

interface LastAssignmentRow {
  personId: number;
  lastDate: string;
}

/** Acceso a reuniones, sus roles excluidos, asignaciones e historial. */
export class MeetingRepository {
  /** Recibe la base de datos D1 por inyección de dependencias. */
  public constructor(private readonly database: D1Database) {}

  /** Devuelve los tipos de reunión. */
  public async listMeetingTypes(): Promise<MeetingType[]> {
    const result = await this.database
      .prepare("SELECT id, code, label FROM meetingTypes ORDER BY id")
      .all<MeetingType>();

    return result.results;
  }

  /** Devuelve los roles que exige cada tipo de reunión. */
  public async listMeetingTypeRoles(): Promise<MeetingTypeRole[]> {
    const result = await this.database
      .prepare("SELECT meetingTypeId, roleId FROM meetingTypeRoles ORDER BY meetingTypeId, roleId")
      .all<MeetingTypeRole>();

    return result.results;
  }

  /** Devuelve los horarios vigentes de cada tipo de reunión. */
  public async listSchedules(): Promise<MeetingSchedule[]> {
    const result = await this.database
      .prepare("SELECT meetingTypeId, weekday, effectiveFrom FROM meetingSchedules ORDER BY meetingTypeId, effectiveFrom")
      .all<MeetingSchedule>();

    return result.results;
  }

  /** Busca una reunión por su identificador. */
  public async findById(id: number): Promise<Meeting | null> {
    const row = await this.database
      .prepare("SELECT id, rosterId, date, meetingTypeId FROM meetings WHERE id = ?")
      .bind(id)
      .first<Meeting>();

    return row ?? null;
  }

  /** Devuelve las reuniones de un rol con sus exclusiones y asignaciones. */
  public async listByRoster(rosterId: number): Promise<MeetingView[]> {
    const meetingsResult = await this.database
      .prepare(
        `SELECT m.id, m.rosterId, m.date, m.meetingTypeId, mt.code AS meetingTypeCode, mt.label AS meetingTypeLabel
         FROM meetings m
         JOIN meetingTypes mt ON mt.id = m.meetingTypeId
         WHERE m.rosterId = ?
         ORDER BY m.date`,
      )
      .bind(rosterId)
      .all<MeetingRow>();

    const exclusionsResult = await this.database
      .prepare(
        `SELECT e.meetingId, e.roleId
         FROM meetingRoleExclusions e
         JOIN meetings m ON m.id = e.meetingId
         WHERE m.rosterId = ?`,
      )
      .bind(rosterId)
      .all<ExclusionRow>();

    const assignmentsResult = await this.database
      .prepare(
        `SELECT a.id, a.meetingId, a.roleId, r.code AS roleCode, r.label AS roleLabel, a.personId, p.name AS personName
         FROM assignments a
         JOIN meetings m ON m.id = a.meetingId
         JOIN roles r ON r.id = a.roleId
         LEFT JOIN people p ON p.id = a.personId
         WHERE m.rosterId = ?
         ORDER BY a.roleId`,
      )
      .bind(rosterId)
      .all<AssignmentRow>();

    const exclusions = new Map<number, number[]>();
    for (const exclusion of exclusionsResult.results) {
      const list = exclusions.get(exclusion.meetingId) ?? [];
      list.push(exclusion.roleId);
      exclusions.set(exclusion.meetingId, list);
    }

    const assignments = new Map<number, AssignmentRow[]>();
    for (const assignment of assignmentsResult.results) {
      const list = assignments.get(assignment.meetingId) ?? [];
      list.push(assignment);
      assignments.set(assignment.meetingId, list);
    }

    return meetingsResult.results.map((meeting) => ({
      ...meeting,
      excludedRoleIds: exclusions.get(meeting.id) ?? [],
      assignments: (assignments.get(meeting.id) ?? []).map((assignment) => ({
        id: assignment.id,
        roleId: assignment.roleId,
        roleCode: assignment.roleCode,
        roleLabel: assignment.roleLabel,
        personId: assignment.personId,
        personName: assignment.personName,
      })),
    }));
  }

  /** Borra una reunión junto con sus exclusiones y asignaciones. */
  public async deleteMeeting(meetingId: number): Promise<void> {
    await this.database.batch([
      this.database.prepare("DELETE FROM assignments WHERE meetingId = ?").bind(meetingId),
      this.database.prepare("DELETE FROM meetingRoleExclusions WHERE meetingId = ?").bind(meetingId),
      this.database.prepare("DELETE FROM meetings WHERE id = ?").bind(meetingId),
    ]);
  }

  /** Marca un rol como no necesario en una reunión y retira su asignación. */
  public async excludeRole(meetingId: number, roleId: number): Promise<void> {
    await this.database.batch([
      this.database
        .prepare("INSERT OR IGNORE INTO meetingRoleExclusions (meetingId, roleId) SELECT ?, id FROM roles WHERE id = ?")
        .bind(meetingId, roleId),
      this.database.prepare("DELETE FROM assignments WHERE meetingId = ? AND roleId = ?").bind(meetingId, roleId),
    ]);
  }

  /** Busca una asignación con su reunión, rol y persona para validar cambios manuales. */
  public async findAssignmentById(id: number): Promise<AssignmentDetail | null> {
    const row = await this.database
      .prepare(
        `SELECT a.id, a.meetingId, m.rosterId, m.date, mt.label AS meetingTypeLabel,
                r.status AS rosterStatus, a.roleId, ro.label AS roleLabel, a.personId, p.name AS personName
         FROM assignments a
         JOIN meetings m ON m.id = a.meetingId
         JOIN meetingTypes mt ON mt.id = m.meetingTypeId
         JOIN rosters r ON r.id = m.rosterId
         JOIN roles ro ON ro.id = a.roleId
         LEFT JOIN people p ON p.id = a.personId
         WHERE a.id = ?`,
      )
      .bind(id)
      .first<AssignmentDetail>();

    return row ?? null;
  }

  /** Cambia la persona asignada; un identificador nulo deja el hueco sin asignar. */
  public async updateAssignmentPerson(assignmentId: number, personId: number | null): Promise<void> {
    await this.database
      .prepare("UPDATE assignments SET personId = ? WHERE id = ?")
      .bind(personId, assignmentId)
      .run();
  }

  /** Devuelve las personas que ya tienen una asignación en una fecha, ignorando una asignación. */
  public async listPersonIdsAssignedOnDate(date: string, excludeAssignmentId: number): Promise<number[]> {
    const result = await this.database
      .prepare(
        `SELECT a.personId
         FROM assignments a
         JOIN meetings m ON m.id = a.meetingId
         WHERE m.date = ? AND a.personId IS NOT NULL AND a.id <> ?`,
      )
      .bind(date, excludeAssignmentId)
      .all<{ personId: number }>();

    return result.results.map((row) => row.personId);
  }

  /** Cuenta otras asignaciones de una persona en la misma fecha. */
  public async countPersonAssignmentsOnDate(
    date: string,
    personId: number,
    excludeAssignmentId: number,
  ): Promise<number> {
    const row = await this.database
      .prepare(
        `SELECT COUNT(*) AS total
         FROM assignments a
         JOIN meetings m ON m.id = a.meetingId
         WHERE m.date = ? AND a.personId = ? AND a.id <> ?`,
      )
      .bind(date, personId, excludeAssignmentId)
      .first<{ total: number }>();

    return row?.total ?? 0;
  }

  /**
   * Carga el historial anterior a un periodo: asignaciones por rol del periodo previo
   * y última fecha asignada de cada persona.
   */
  public async loadHistory(periodStart: string): Promise<Map<number, PersonHistory>> {
    const history = new Map<number, PersonHistory>();
    const previous = await this.database
      .prepare("SELECT id FROM rosters WHERE periodEnd < ? ORDER BY periodEnd DESC LIMIT 1")
      .bind(periodStart)
      .first<{ id: number }>();

    if (previous !== null) {
      const result = await this.database
        .prepare(
          `SELECT a.personId, a.roleId, m.date
           FROM assignments a
           JOIN meetings m ON m.id = a.meetingId
           WHERE m.rosterId = ? AND a.personId IS NOT NULL`,
        )
        .bind(previous.id)
        .all<HistoryRow>();

      for (const row of result.results) {
        const person = history.get(row.personId) ?? { roleCounts: new Map<number, number>(), totalCount: 0, lastAssignedDate: null };
        person.roleCounts.set(row.roleId, (person.roleCounts.get(row.roleId) ?? 0) + 1);
        person.totalCount += 1;
        history.set(row.personId, person);
      }
    }

    const lastResult = await this.database
      .prepare(
        `SELECT a.personId, MAX(m.date) AS lastDate
         FROM assignments a
         JOIN meetings m ON m.id = a.meetingId
         WHERE a.personId IS NOT NULL AND m.date < ?
         GROUP BY a.personId`,
      )
      .bind(periodStart)
      .all<LastAssignmentRow>();

    for (const row of lastResult.results) {
      const person = history.get(row.personId) ?? { roleCounts: new Map<number, number>(), totalCount: 0, lastAssignedDate: null };
      person.lastAssignedDate = row.lastDate;
      history.set(row.personId, person);
    }

    return history;
  }
}
