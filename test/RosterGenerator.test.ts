import { describe, expect, it } from "vitest";
import type { RosterGenerationPerson } from "../src/models/RosterGeneration";
import { RosterGenerator } from "../src/services/RosterGenerator";

/** Crea una persona candidata con historial vacío por defecto. */
function person(
  id: number,
  roleIds: number[],
  options: Partial<RosterGenerationPerson> = {},
): RosterGenerationPerson {
  return {
    id,
    name: `Persona ${id}`,
    roleIds,
    priorRoleCounts: new Map<number, number>(),
    priorTotalCount: 0,
    priorLastAssignedDate: null,
    ...options,
  };
}

describe("RosterGenerator", () => {
  const generator = new RosterGenerator();

  it("solo asigna a personas habilitadas para el rol", () => {
    const result = generator.generate({
      meetings: [{ date: "2026-07-02", meetingTypeId: 1, requiredRoleIds: [1, 2] }],
      people: [person(1, [1]), person(2, [2]), person(3, [])],
    });

    const roleOne = result.assignments.find((assignment) => assignment.roleId === 1);
    const roleTwo = result.assignments.find((assignment) => assignment.roleId === 2);

    expect(roleOne?.personId).toBe(1);
    expect(roleTwo?.personId).toBe(2);
    expect(result.unassigned).toHaveLength(0);
  });

  it("nunca asigna dos roles a la misma persona el mismo día", () => {
    const result = generator.generate({
      meetings: [{ date: "2026-07-02", meetingTypeId: 1, requiredRoleIds: [1, 2] }],
      people: [person(1, [1, 2])],
    });

    expect(result.assignments.filter((assignment) => assignment.personId === 1)).toHaveLength(1);
    expect(result.unassigned).toHaveLength(1);
  });

  it("reparte el mismo rol entre las personas disponibles", () => {
    const result = generator.generate({
      meetings: [
        { date: "2026-07-02", meetingTypeId: 1, requiredRoleIds: [1] },
        { date: "2026-07-09", meetingTypeId: 1, requiredRoleIds: [1] },
        { date: "2026-07-16", meetingTypeId: 1, requiredRoleIds: [1] },
      ],
      people: [person(1, [1]), person(2, [1])],
    });

    const counts = new Map<number, number>();
    for (const assignment of result.assignments) {
      if (assignment.personId !== null) {
        counts.set(assignment.personId, (counts.get(assignment.personId) ?? 0) + 1);
      }
    }

    expect(counts.get(1)).toBe(2);
    expect(counts.get(2)).toBe(1);
  });

  it("tiene en cuenta el historial del periodo anterior", () => {
    const result = generator.generate({
      meetings: [{ date: "2026-07-02", meetingTypeId: 1, requiredRoleIds: [1] }],
      people: [
        person(1, [1], { priorRoleCounts: new Map([[1, 3]]), priorTotalCount: 3 }),
        person(2, [1]),
      ],
    });

    expect(result.assignments[0]?.personId).toBe(2);
  });

  it("desempata por quien lleva más tiempo sin asignación", () => {
    const result = generator.generate({
      meetings: [{ date: "2026-07-02", meetingTypeId: 1, requiredRoleIds: [1] }],
      people: [
        person(1, [1], { priorLastAssignedDate: "2026-05-01", priorTotalCount: 4 }),
        person(2, [1], { priorLastAssignedDate: "2026-06-01", priorTotalCount: 4 }),
        person(3, [1]),
      ],
    });

    expect(result.assignments[0]?.personId).toBe(3);
  });

  it("resuelve primero los roles con menos candidatos", () => {
    const result = generator.generate({
      meetings: [{ date: "2026-07-02", meetingTypeId: 1, requiredRoleIds: [2, 1] }],
      people: [person(1, [1, 2]), person(2, [2])],
    });

    const roleOne = result.assignments.find((assignment) => assignment.roleId === 1);
    const roleTwo = result.assignments.find((assignment) => assignment.roleId === 2);

    expect(roleOne?.personId).toBe(1);
    expect(roleTwo?.personId).toBe(2);
  });

  it("deja un hueco en vez de repetir a la misma persona el mismo día", () => {
    const result = generator.generate({
      meetings: [
        { date: "2026-07-02", meetingTypeId: 1, requiredRoleIds: [1] },
        { date: "2026-07-02", meetingTypeId: 2, requiredRoleIds: [1] },
      ],
      people: [person(1, [1])],
    });

    expect(result.assignments.filter((assignment) => assignment.personId === 1)).toHaveLength(1);
    expect(result.unassigned).toHaveLength(1);
    expect(result.unassigned[0]?.personId).toBeNull();
  });

  it("reporta el hueco cuando no hay ningún candidato", () => {
    const result = generator.generate({
      meetings: [{ date: "2026-07-02", meetingTypeId: 1, requiredRoleIds: [1, 2] }],
      people: [person(1, [1])],
    });

    expect(result.unassigned.map((assignment) => assignment.roleId)).toEqual([2]);
  });

  it("asigna al presidente antes que a un rol con menos candidatos", () => {
    const result = generator.generate({
      meetings: [{ date: "2026-07-02", meetingTypeId: 1, requiredRoleIds: [3, 1] }],
      people: [person(1, [1, 3]), person(2, [1])],
      rolePriority: [1],
    });

    const chairman = result.assignments.find((assignment) => assignment.roleId === 1);
    const scarceRole = result.assignments.find((assignment) => assignment.roleId === 3);

    expect(chairman?.personId).toBe(1);
    expect(scarceRole?.personId).toBeNull();
  });

  it("asigna al presidente antes que al lector de la Atalaya", () => {
    const result = generator.generate({
      meetings: [{ date: "2026-07-02", meetingTypeId: 1, requiredRoleIds: [2, 1] }],
      people: [person(1, [1, 2])],
      rolePriority: [1, 2],
    });

    const chairman = result.assignments.find((assignment) => assignment.roleId === 1);
    const articleReader = result.assignments.find((assignment) => assignment.roleId === 2);

    expect(chairman?.personId).toBe(1);
    expect(articleReader?.personId).toBeNull();
  });

  it("respeta el orden recibido en la lista de prioridades", () => {
    const result = generator.generate({
      meetings: [{ date: "2026-07-02", meetingTypeId: 1, requiredRoleIds: [1, 2] }],
      people: [person(1, [1, 2])],
      rolePriority: [2, 1],
    });

    const articleReader = result.assignments.find((assignment) => assignment.roleId === 2);
    const chairman = result.assignments.find((assignment) => assignment.roleId === 1);

    expect(articleReader?.personId).toBe(1);
    expect(chairman?.personId).toBeNull();
  });

  it("rota el turno del presidente con el desfase indicado", () => {
    const result = generator.generate({
      meetings: [
        { date: "2026-07-04", meetingTypeId: 2, requiredRoleIds: [1] },
        { date: "2026-07-11", meetingTypeId: 2, requiredRoleIds: [1] },
        { date: "2026-07-18", meetingTypeId: 2, requiredRoleIds: [1] },
      ],
      people: [person(1, [1]), person(2, [1]), person(3, [1])],
      rotation: { roleId: 1, offset: 1 },
    });

    expect(result.assignments.map((assignment) => assignment.personId)).toEqual([2, 3, 1]);
  });

  it("con desfase cero mantiene el turno base", () => {
    const result = generator.generate({
      meetings: [
        { date: "2026-07-04", meetingTypeId: 2, requiredRoleIds: [1] },
        { date: "2026-07-11", meetingTypeId: 2, requiredRoleIds: [1] },
        { date: "2026-07-18", meetingTypeId: 2, requiredRoleIds: [1] },
      ],
      people: [person(1, [1]), person(2, [1]), person(3, [1])],
      rotation: { roleId: 1, offset: 0 },
    });

    expect(result.assignments.map((assignment) => assignment.personId)).toEqual([1, 2, 3]);
  });

  it("al rotar no repite a la misma persona el mismo día", () => {
    const result = generator.generate({
      meetings: [{ date: "2026-07-04", meetingTypeId: 2, requiredRoleIds: [1, 2] }],
      people: [person(1, [1]), person(2, [1, 2])],
      rolePriority: [1],
      rotation: { roleId: 1, offset: 1 },
    });

    const chairman = result.assignments.find((assignment) => assignment.roleId === 1);
    const otherRole = result.assignments.find((assignment) => assignment.roleId === 2);

    expect(chairman?.personId).toBe(2);
    expect(otherRole?.personId).toBeNull();
  });
});
