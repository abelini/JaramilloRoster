-- La conmemoración pasa a ser un tipo de un solo día, como las asambleas de circuito.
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
  -- Asambleas de circuito y conmemoración no admiten rango: inicio y fin coinciden.
  CHECK (
    type NOT IN ('circuitAssemblyWithBranch', 'circuitAssemblyWithOverseer', 'memorial')
    OR endDate = startDate
  )
);

INSERT INTO importantDatesNew (id, type, startDate, endDate, note)
SELECT id, type, startDate, CASE WHEN type = 'memorial' THEN startDate ELSE endDate END, note
FROM importantDates;

DROP TABLE importantDates;
ALTER TABLE importantDatesNew RENAME TO importantDates;
CREATE INDEX idxImportantDatesRange ON importantDates (startDate, endDate);
