import type { AssignmentEditData } from "../models/AssignmentEdit";
import type { AssignmentChangeResult } from "../models/RosterOutcome";
import type { MeetingRepository } from "../repositories/MeetingRepository";
import type { PersonRepository } from "../repositories/PersonRepository";

/** Carga y valida los cambios manuales de las asignaciones de un rol. */
export class AssignmentEditor {
  /** Recibe los repositorios de personas y reuniones por inyección de dependencias. */
  public constructor(
    private readonly people: PersonRepository,
    private readonly meetings: MeetingRepository,
  ) {}

  /** Carga una asignación junto con las personas activas y su disponibilidad. */
  public async load(assignmentId: number): Promise<AssignmentEditData | null> {
    const detail = await this.meetings.findAssignmentById(assignmentId);
    if (detail === null) {
      return null;
    }

    const [people, busyPersonIds, assignmentCounts] = await Promise.all([
      this.people.listActiveWithRoles(),
      this.meetings.listPersonIdsAssignedOnDate(detail.date, detail.id),
      this.people.listAssignmentCounts(),
    ]);
    const busy = new Set(busyPersonIds);

    return {
      detail,
      candidates: people.map((person) => ({
        id: person.id,
        name: person.name,
        canTakeRole: person.roleIds.includes(detail.roleId),
        busyOnDate: busy.has(person.id),
        assignmentCount: assignmentCounts.get(person.id) ?? 0,
      })),
    };
  }

  /** Cambia la persona asignada validando que esté activa, habilitada y libre ese día. */
  public async change(assignmentId: number, personId: number | null): Promise<AssignmentChangeResult> {
    const detail = await this.meetings.findAssignmentById(assignmentId);
    if (detail === null) {
      return { ok: false, error: "La asignación no existe." };
    }

    if (personId === null) {
      await this.meetings.updateAssignmentPerson(assignmentId, null);
      return { ok: true };
    }

    const person = await this.people.findById(personId);
    if (person === null) {
      return { ok: false, error: "La persona no existe." };
    }
    if (!person.active) {
      return { ok: false, error: `${person.name} está inactiva.` };
    }

    const hasRole = await this.people.hasRole(personId, detail.roleId);
    if (!hasRole) {
      return { ok: false, error: `${person.name} no está habilitada para «${detail.roleLabel}».` };
    }

    const otherAssignments = await this.meetings.countPersonAssignmentsOnDate(detail.date, personId, assignmentId);
    if (otherAssignments > 0) {
      return { ok: false, error: `${person.name} ya tiene otra asignación ese día.` };
    }

    await this.meetings.updateAssignmentPerson(assignmentId, personId);
    return { ok: true };
  }
}
