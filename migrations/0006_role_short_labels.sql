-- Etiquetas cortas para las cabeceras de la tabla del rol.
ALTER TABLE roles ADD COLUMN shortLabel TEXT NOT NULL DEFAULT '';

UPDATE roles SET shortLabel = 'Entrada' WHERE code = 'entranceUsher';
UPDATE roles SET shortLabel = 'Auditorio' WHERE code = 'hallUsher';
UPDATE roles SET shortLabel = 'Micrófonos' WHERE code = 'microphones';
UPDATE roles SET shortLabel = 'Lector EBC' WHERE code = 'studyReader';
UPDATE roles SET shortLabel = 'Lector Atalaya' WHERE code = 'articleReader';
UPDATE roles SET shortLabel = 'Presidente' WHERE code = 'chairman';
