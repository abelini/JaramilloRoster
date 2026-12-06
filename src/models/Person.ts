import type { Role } from "./Role";

/** Persona que puede recibir asignaciones. */
export interface Person {
  id: number;
  name: string;
  active: boolean;
}

/** Persona con los roles que tiene permitidos. */
export interface PersonWithRoles extends Person {
  roles: Role[];
  roleIds: number[];
}
