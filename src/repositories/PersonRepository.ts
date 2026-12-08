import type { Person, PersonSummary, PersonWithRoles } from "../models/Person";
import type { Role } from "../models/Role";

interface PersonWithRoleRow {
  id: number;
  name: string;
  active: number;
  roleId: number | null;
  roleCode: string | null;
  roleLabel: string | null;
  roleShortLabel: string | null;
}

/** Acceso a las personas, sus permisos y el catálogo de roles. */
export class PersonRepository {
  /** Recibe la base de datos D1 por inyección de dependencias. */
  public constructor(private readonly database: D1Database) {}

  /** Devuelve todas las personas con sus roles ordenadas por nombre. */
  public async list(): Promise<PersonWithRoles[]> {
    return this.queryWithRoles("");
  }

  /** Devuelve solo las personas activas con sus roles, para el generador. */
  public async listActiveWithRoles(): Promise<PersonWithRoles[]> {
    return this.queryWithRoles("WHERE p.active = 1");
  }

  /** Devuelve todas las personas con solo su identificador y nombre, para filtros. */
  public async listSummaries(): Promise<PersonSummary[]> {
    const result = await this.database
      .prepare("SELECT id, name FROM people ORDER BY name COLLATE NOCASE")
      .all<PersonSummary>();

    return result.results;
  }

  /** Busca una persona por su identificador. */
  public async findById(id: number): Promise<Person | null> {
    const row = await this.database
      .prepare("SELECT id, name, active FROM people WHERE id = ?")
      .bind(id)
      .first<{ id: number; name: string; active: number }>();

    return row === null ? null : { id: row.id, name: row.name, active: row.active === 1 };
  }

  /** Busca una persona por su nombre exacto. */
  public async findByName(name: string): Promise<Person | null> {
    const row = await this.database
      .prepare("SELECT id, name, active FROM people WHERE name = ?")
      .bind(name)
      .first<{ id: number; name: string; active: number }>();

    return row === null ? null : { id: row.id, name: row.name, active: row.active === 1 };
  }

  /** Devuelve el catálogo completo de roles. */
  public async listRoles(): Promise<Role[]> {
    const result = await this.database
      .prepare("SELECT id, code, label, shortLabel FROM roles ORDER BY id")
      .all<Role>();

    return result.results;
  }

  /** Crea una persona con sus roles permitidos y devuelve su identificador. */
  public async create(name: string, roleIds: number[]): Promise<number> {
    const inserted = await this.database
      .prepare("INSERT INTO people (name) VALUES (?)")
      .bind(name)
      .run();
    const personId = inserted.meta.last_row_id;

    await this.replaceRoles(personId, roleIds);
    return personId;
  }

  /** Actualiza nombre, estado y roles de una persona. */
  public async update(id: number, name: string, active: boolean, roleIds: number[]): Promise<void> {
    await this.database
      .prepare("UPDATE people SET name = ?, active = ? WHERE id = ?")
      .bind(name, active ? 1 : 0, id)
      .run();

    await this.replaceRoles(id, roleIds);
  }

  /** Activa o desactiva una persona sin tocar sus roles. */
  public async setActive(id: number, active: boolean): Promise<void> {
    await this.database
      .prepare("UPDATE people SET active = ? WHERE id = ?")
      .bind(active ? 1 : 0, id)
      .run();
  }

  /** Borra una persona; los permisos se eliminan en cascada. */
  public async delete(id: number): Promise<void> {
    await this.database.prepare("DELETE FROM people WHERE id = ?").bind(id).run();
  }

  /** Cuenta las asignaciones históricas de una persona. */
  public async countAssignments(id: number): Promise<number> {
    const row = await this.database
      .prepare("SELECT COUNT(*) AS total FROM assignments WHERE personId = ?")
      .bind(id)
      .first<{ total: number }>();

    return row?.total ?? 0;
  }

  /** Indica si una persona tiene permiso para cubrir un rol. */
  public async hasRole(personId: number, roleId: number): Promise<boolean> {
    const row = await this.database
      .prepare("SELECT 1 AS found FROM peopleRoles WHERE personId = ? AND roleId = ?")
      .bind(personId, roleId)
      .first<{ found: number }>();

    return row !== null;
  }

  /** Devuelve cuántas asignaciones tiene cada persona. */
  public async listAssignmentCounts(): Promise<Map<number, number>> {
    const result = await this.database
      .prepare("SELECT personId, COUNT(*) AS total FROM assignments WHERE personId IS NOT NULL GROUP BY personId")
      .all<{ personId: number; total: number }>();

    return new Map(result.results.map((row) => [row.personId, row.total]));
  }

  /** Consulta personas con roles y opcionalmente un filtro SQL adicional. */
  private async queryWithRoles(filter: string): Promise<PersonWithRoles[]> {
    const result = await this.database
      .prepare(
        `SELECT p.id, p.name, p.active, r.id AS roleId, r.code AS roleCode, r.label AS roleLabel,
                r.shortLabel AS roleShortLabel
         FROM people p
         LEFT JOIN peopleRoles pr ON pr.personId = p.id
         LEFT JOIN roles r ON r.id = pr.roleId
         ${filter}
         ORDER BY p.name COLLATE NOCASE, r.id`,
      )
      .all<PersonWithRoleRow>();

    const people = new Map<number, PersonWithRoles>();
    for (const row of result.results) {
      const person = people.get(row.id) ?? {
        id: row.id,
        name: row.name,
        active: row.active === 1,
        roles: [],
        roleIds: [],
      };

      if (row.roleId !== null && row.roleCode !== null && row.roleLabel !== null) {
        person.roles.push({
          id: row.roleId,
          code: row.roleCode,
          label: row.roleLabel,
          shortLabel: row.roleShortLabel ?? row.roleLabel,
        });
        person.roleIds.push(row.roleId);
      }

      people.set(row.id, person);
    }

    return [...people.values()];
  }

  /** Sustituye los permisos de una persona ignorando roles inexistentes. */
  private async replaceRoles(personId: number, roleIds: number[]): Promise<void> {
    await this.database.prepare("DELETE FROM peopleRoles WHERE personId = ?").bind(personId).run();

    for (const roleId of roleIds) {
      await this.database
        .prepare("INSERT OR IGNORE INTO peopleRoles (personId, roleId) SELECT ?, id FROM roles WHERE id = ?")
        .bind(personId, roleId)
        .run();
    }
  }
}
