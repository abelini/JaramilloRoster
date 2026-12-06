import { describe, expect, it } from "vitest";
import type { AssignmentDetail } from "../src/models/Meeting";
import type { Person, PersonWithRoles } from "../src/models/Person";
import type { MeetingRepository } from "../src/repositories/MeetingRepository";
import type { PersonRepository } from "../src/repositories/PersonRepository";
import { AssignmentEditor } from "../src/services/AssignmentEditor";

const detail: AssignmentDetail = {
  id: 10,
  meetingId: 3,
  rosterId: 1,
  date: "2027-01-07",
  meetingTypeLabel: "Reunión de entre semana",
  rosterStatus: "draft",
  roleId: 2,
  roleLabel: "Lector del estudio bíblico",
  personId: 1,
  personName: "Ana",
};

interface StubOptions {
  detail?: AssignmentDetail | null;
  people?: PersonWithRoles[];
  busyPersonIds?: number[];
  hasRole?: boolean;
  active?: boolean;
  otherAssignments?: number;
}

/** Crea un editor con repositorios simulados y registra los cambios aplicados. */
function createEditor(options: StubOptions = {}) {
  const changes: Array<number | null> = [];

  const people = {
    findById: async (id: number): Promise<Person> => ({ id, name: "Ana", active: options.active ?? true }),
    hasRole: async (): Promise<boolean> => options.hasRole ?? true,
    listActiveWithRoles: async (): Promise<PersonWithRoles[]> => options.people ?? [],
    listAssignmentCounts: async (): Promise<Map<number, number>> => new Map([[1, 4]]),
  } as unknown as PersonRepository;

  const meetings = {
    findAssignmentById: async (): Promise<AssignmentDetail | null> =>
      options.detail === undefined ? detail : options.detail,
    listPersonIdsAssignedOnDate: async (): Promise<number[]> => options.busyPersonIds ?? [],
    countPersonAssignmentsOnDate: async (): Promise<number> => options.otherAssignments ?? 0,
    updateAssignmentPerson: async (_assignmentId: number, personId: number | null): Promise<void> => {
      changes.push(personId);
    },
  } as unknown as MeetingRepository;

  return { editor: new AssignmentEditor(people, meetings), changes };
}

/** Crea una persona con roles para las pruebas de candidatos. */
function person(id: number, roleIds: number[]): PersonWithRoles {
  return { id, name: `Persona ${id}`, active: true, roleIds, roles: [] };
}

describe("AssignmentEditor", () => {
  it("deja el hueco sin asignar cuando se pide", async () => {
    const { editor, changes } = createEditor();

    const result = await editor.change(10, null);

    expect(result.ok).toBe(true);
    expect(changes).toEqual([null]);
  });

  it("rechaza una persona inactiva", async () => {
    const { editor, changes } = createEditor({ active: false });

    const result = await editor.change(10, 2);

    expect(result).toEqual({ ok: false, error: "Ana está inactiva." });
    expect(changes).toHaveLength(0);
  });

  it("rechaza una persona sin permiso para el rol", async () => {
    const { editor, changes } = createEditor({ hasRole: false });

    const result = await editor.change(10, 2);

    expect(result.ok).toBe(false);
    expect(changes).toHaveLength(0);
  });

  it("rechaza una persona que ya tiene otra asignación ese día", async () => {
    const { editor, changes } = createEditor({ otherAssignments: 1 });

    const result = await editor.change(10, 2);

    expect(result).toEqual({ ok: false, error: "Ana ya tiene otra asignación ese día." });
    expect(changes).toHaveLength(0);
  });

  it("cambia la persona cuando cumple las reglas", async () => {
    const { editor, changes } = createEditor();

    const result = await editor.change(10, 2);

    expect(result.ok).toBe(true);
    expect(changes).toEqual([2]);
  });

  it("marca el permiso y la disponibilidad de cada candidato", async () => {
    const { editor } = createEditor({
      people: [person(1, [2]), person(2, [1]), person(3, [2])],
      busyPersonIds: [3],
    });

    const data = await editor.load(10);

    expect(data?.candidates).toEqual([
      { id: 1, name: "Persona 1", canTakeRole: true, busyOnDate: false, assignmentCount: 4 },
      { id: 2, name: "Persona 2", canTakeRole: false, busyOnDate: false, assignmentCount: 0 },
      { id: 3, name: "Persona 3", canTakeRole: true, busyOnDate: true, assignmentCount: 0 },
    ]);
  });

  it("devuelve null si la asignación no existe", async () => {
    const { editor } = createEditor({ detail: null });

    await expect(editor.load(99)).resolves.toBeNull();
  });
});
