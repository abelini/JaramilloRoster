import type {
  GeneratedAssignment,
  RosterGenerationPerson,
  RosterGenerationResult,
  RosterGeneratorInput,
} from "../models/RosterGeneration";

/** Estado mutable de una persona durante el reparto. */
interface PersonState extends RosterGenerationPerson {
  roleCounts: Map<number, number>;
  totalCount: number;
  lastAssignedDate: string | null;
}

/** Reparte las reuniones entre las personas aplicando permisos, balanceo y huecos. */
export class RosterGenerator {
  /**
   * Genera las asignaciones del periodo sin acceder a la base de datos.
   * Los roles prioritarios (presidente y lector de la Atalaya) se reparten primero,
   * después los de menos candidatos, y nadie repite el mismo día.
   */
  public generate(input: RosterGeneratorInput): RosterGenerationResult {
    const rolePriority = input.rolePriority ?? [];
    const people = new Map<number, PersonState>();
    for (const person of input.people) {
      people.set(person.id, {
        ...person,
        roleCounts: new Map(person.priorRoleCounts),
        totalCount: person.priorTotalCount,
        lastAssignedDate: person.priorLastAssignedDate,
      });
    }

    const assignments: GeneratedAssignment[] = [];
    const unassigned: GeneratedAssignment[] = [];
    const meetings = [...input.meetings].sort((a, b) => a.date.localeCompare(b.date));
    const datesByPerson = new Map<number, Set<string>>();

    for (const meeting of meetings) {
      const usedPersonIds = new Set<number>();
      const roleIds = this.sortRolesByCandidates(meeting.requiredRoleIds, people, rolePriority);

      for (const roleId of roleIds) {
        const candidates = [...people.values()]
          .filter(
            (person) =>
              person.roleIds.includes(roleId) &&
              !usedPersonIds.has(person.id) &&
              !datesByPerson.get(person.id)?.has(meeting.date),
          )
          .sort((first, second) => this.compareCandidates(first, second, roleId));

        const chosen = candidates[0];
        if (chosen === undefined) {
          const hole: GeneratedAssignment = { meetingDate: meeting.date, roleId, personId: null };
          assignments.push(hole);
          unassigned.push(hole);
          continue;
        }

        usedPersonIds.add(chosen.id);
        const usedDates = datesByPerson.get(chosen.id) ?? new Set<string>();
        usedDates.add(meeting.date);
        datesByPerson.set(chosen.id, usedDates);
        chosen.roleCounts.set(roleId, (chosen.roleCounts.get(roleId) ?? 0) + 1);
        chosen.totalCount += 1;
        chosen.lastAssignedDate = meeting.date;
        assignments.push({ meetingDate: meeting.date, roleId, personId: chosen.id });
      }
    }

    return { assignments, unassigned };
  }

  /**
   * Ordena los roles de la reunión: primero los prioritarios en el orden recibido
   * y después los que tienen menos candidatos.
   */
  private sortRolesByCandidates(
    roleIds: number[],
    people: Map<number, PersonState>,
    rolePriority: number[],
  ): number[] {
    return [...roleIds].sort((first, second) => {
      const firstRank = this.priorityRank(first, rolePriority);
      const secondRank = this.priorityRank(second, rolePriority);
      if (firstRank !== secondRank) {
        return firstRank - secondRank;
      }

      const firstCount = this.countCandidates(first, people);
      const secondCount = this.countCandidates(second, people);
      return firstCount - secondCount || first - second;
    });
  }

  /** Posición del rol en la lista de prioridades; los no prioritarios van al final. */
  private priorityRank(roleId: number, rolePriority: number[]): number {
    const index = rolePriority.indexOf(roleId);
    return index === -1 ? rolePriority.length : index;
  }

  /** Cuenta cuántas personas pueden cubrir un rol. */
  private countCandidates(roleId: number, people: Map<number, PersonState>): number {
    let count = 0;
    for (const person of people.values()) {
      if (person.roleIds.includes(roleId)) {
        count += 1;
      }
    }
    return count;
  }

  /**
   * Compara dos candidatos: menos asignaciones del rol, luego más tiempo sin asignación,
   * después menos asignaciones totales y por último el identificador.
   */
  private compareCandidates(first: PersonState, second: PersonState, roleId: number): number {
    const firstRoleCount = first.roleCounts.get(roleId) ?? 0;
    const secondRoleCount = second.roleCounts.get(roleId) ?? 0;
    if (firstRoleCount !== secondRoleCount) {
      return firstRoleCount - secondRoleCount;
    }

    const firstLast = first.lastAssignedDate ?? "";
    const secondLast = second.lastAssignedDate ?? "";
    if (firstLast !== secondLast) {
      return firstLast < secondLast ? -1 : 1;
    }

    if (first.totalCount !== second.totalCount) {
      return first.totalCount - second.totalCount;
    }

    return first.id - second.id;
  }
}
