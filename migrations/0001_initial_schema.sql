-- Personas que pueden recibir asignaciones.
CREATE TABLE people (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
);

-- Catálogo de puestos que se cubren en las reuniones.
CREATE TABLE roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL
);

-- Permisos: qué roles puede cubrir cada persona.
CREATE TABLE peopleRoles (
  personId INTEGER NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  roleId INTEGER NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
  PRIMARY KEY (personId, roleId)
);

CREATE INDEX idxPeopleRolesRoleId ON peopleRoles (roleId);

-- Tipos de reunión de la congregación.
CREATE TABLE meetingTypes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL
);

-- Roles que exige cada tipo de reunión.
CREATE TABLE meetingTypeRoles (
  meetingTypeId INTEGER NOT NULL REFERENCES meetingTypes (id) ON DELETE CASCADE,
  roleId INTEGER NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
  PRIMARY KEY (meetingTypeId, roleId)
);

CREATE INDEX idxMeetingTypeRolesRoleId ON meetingTypeRoles (roleId);

-- Día de la semana vigente de cada tipo (1 = lunes ... 7 = domingo).
CREATE TABLE meetingSchedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  meetingTypeId INTEGER NOT NULL REFERENCES meetingTypes (id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  effectiveFrom TEXT NOT NULL,
  UNIQUE (meetingTypeId, effectiveFrom)
);

CREATE INDEX idxMeetingSchedulesMeetingTypeId ON meetingSchedules (meetingTypeId);

-- Fechas que alteran el calendario de un periodo.
CREATE TABLE importantDates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('regionalAssembly', 'circuitAssembly', 'overseerVisit', 'memorial')),
  startDate TEXT NOT NULL,
  endDate TEXT NOT NULL,
  note TEXT,
  CHECK (endDate >= startDate)
);

CREATE INDEX idxImportantDatesRange ON importantDates (startDate, endDate);

-- Roles de asignaciones por periodo.
CREATE TABLE rosters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  periodStart TEXT NOT NULL UNIQUE,
  periodEnd TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  publishedAt TEXT,
  CHECK (periodEnd >= periodStart)
);

CREATE INDEX idxRostersStatus ON rosters (status);

-- Reuniones incluidas en un rol.
CREATE TABLE meetings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rosterId INTEGER NOT NULL REFERENCES rosters (id) ON DELETE CASCADE,
  date TEXT NOT NULL UNIQUE,
  meetingTypeId INTEGER NOT NULL REFERENCES meetingTypes (id)
);

CREATE INDEX idxMeetingsRosterId ON meetings (rosterId);

-- Roles que no se necesitan en una reunión concreta.
CREATE TABLE meetingRoleExclusions (
  meetingId INTEGER NOT NULL REFERENCES meetings (id) ON DELETE CASCADE,
  roleId INTEGER NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
  PRIMARY KEY (meetingId, roleId)
);

-- Asignaciones; personId nulo representa un hueco sin candidato.
CREATE TABLE assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  meetingId INTEGER NOT NULL REFERENCES meetings (id) ON DELETE CASCADE,
  roleId INTEGER NOT NULL REFERENCES roles (id),
  personId INTEGER REFERENCES people (id),
  UNIQUE (meetingId, roleId)
);

CREATE INDEX idxAssignmentsPersonId ON assignments (personId);
CREATE INDEX idxAssignmentsRoleId ON assignments (roleId);

-- Parámetros de configuración de la aplicación.
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
