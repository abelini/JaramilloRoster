-- Las asambleas de circuito pasan a ser dos tipos de un solo día.
-- Se reconstruye la tabla porque SQLite no permite modificar un CHECK existente.
CREATE TABLE importantDatesNew (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (
    type IN (
      'regionalAssembly',
      'circuitAssemblyWithBranch',
      'circuitAssemblyWithOverseer',
      'overseerVisit',
      'memorial'
    )
  ),
  startDate TEXT NOT NULL,
  endDate TEXT NOT NULL,
  note TEXT,
  CHECK (endDate >= startDate),
  -- Las asambleas de circuito no admiten rango: inicio y fin coinciden.
  CHECK (
    type NOT IN ('circuitAssemblyWithBranch', 'circuitAssemblyWithOverseer')
    OR endDate = startDate
  )
);

INSERT INTO importantDatesNew (id, type, startDate, endDate, note)
SELECT
  id,
  CASE WHEN type = 'circuitAssembly' THEN 'circuitAssemblyWithOverseer' ELSE type END,
  startDate,
  CASE WHEN type = 'circuitAssembly' THEN startDate ELSE endDate END,
  note
FROM importantDates;

DROP TABLE importantDates;
ALTER TABLE importantDatesNew RENAME TO importantDates;
CREATE INDEX idxImportantDatesRange ON importantDates (startDate, endDate);

-- Los "ujieres" pasan a llamarse "acomodadores".
UPDATE roles SET label = 'Acomodador de entrada' WHERE code = 'entranceUsher';
UPDATE roles SET label = 'Acomodador de auditorio' WHERE code = 'hallUsher';
