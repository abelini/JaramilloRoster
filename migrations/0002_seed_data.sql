INSERT INTO roles (code, label) VALUES
  ('entranceUsher', 'Ujier de entrada'),
  ('hallUsher', 'Ujier del salón'),
  ('microphones', 'Micrófonos'),
  ('studyReader', 'Lector del estudio'),
  ('articleReader', 'Lector del artículo'),
  ('chairman', 'Presidente');

INSERT INTO meetingTypes (code, label) VALUES
  ('midweek', 'Reunión de entre semana'),
  ('weekend', 'Reunión de fin de semana');

-- Reunión de entre semana: ujieres, micrófonos y lector del estudio.
INSERT INTO meetingTypeRoles (meetingTypeId, roleId)
SELECT mt.id, r.id
FROM meetingTypes mt
JOIN roles r ON r.code IN ('entranceUsher', 'hallUsher', 'microphones', 'studyReader')
WHERE mt.code = 'midweek';

-- Reunión de fin de semana: ujieres, micrófonos, lector del artículo y presidente.
INSERT INTO meetingTypeRoles (meetingTypeId, roleId)
SELECT mt.id, r.id
FROM meetingTypes mt
JOIN roles r ON r.code IN ('entranceUsher', 'hallUsher', 'microphones', 'articleReader', 'chairman')
WHERE mt.code = 'weekend';

-- Entre semana los jueves; fin de semana los sábados hasta 2026 y los domingos desde 2027.
INSERT INTO meetingSchedules (meetingTypeId, weekday, effectiveFrom)
SELECT id, 4, '2020-01-01' FROM meetingTypes WHERE code = 'midweek';

INSERT INTO meetingSchedules (meetingTypeId, weekday, effectiveFrom)
SELECT id, 6, '2020-01-01' FROM meetingTypes WHERE code = 'weekend';

INSERT INTO meetingSchedules (meetingTypeId, weekday, effectiveFrom)
SELECT id, 7, '2027-01-01' FROM meetingTypes WHERE code = 'weekend';

INSERT INTO settings (key, value) VALUES
  ('periodMonths', '4'),
  ('generateLeadDays', '14');
