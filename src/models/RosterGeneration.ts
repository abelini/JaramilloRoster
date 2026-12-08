/** Reunión que recibe el generador, ya filtrada y con sus roles finales. */
export interface RosterGenerationMeeting {
  date: string;
  meetingTypeId: number;
  requiredRoleIds: number[];
}

/** Persona candidata con su historial previo. */
export interface RosterGenerationPerson {
  id: number;
  name: string;
  roleIds: number[];
  priorRoleCounts: Map<number, number>;
  priorTotalCount: number;
  priorLastAssignedDate: string | null;
}

/** Desfase que se aplica al turno de un rol concreto (el presidente). */
export interface RosterRoleRotation {
  /** Rol cuyo turno rota; el resto de roles se reparte con el balanceo normal. */
  roleId: number;
  /** Posiciones que se adelanta el turno; 0 mantiene el reparto base. */
  offset: number;
}

/** Datos de entrada del generador. */
export interface RosterGeneratorInput {
  meetings: RosterGenerationMeeting[];
  people: RosterGenerationPerson[];
  /** Roles que se asignan antes que el resto, en el orden recibido. */
  rolePriority?: number[];
  /** Rotación opcional del turno de un rol, por ejemplo el presidente. */
  rotation?: RosterRoleRotation;
}

/** Asignación producida por el generador; personId nulo es un hueco. */
export interface GeneratedAssignment {
  meetingDate: string;
  roleId: number;
  personId: number | null;
}

/** Resultado del generador con los huecos que quedaron sin cubrir. */
export interface RosterGenerationResult {
  assignments: GeneratedAssignment[];
  unassigned: GeneratedAssignment[];
}
