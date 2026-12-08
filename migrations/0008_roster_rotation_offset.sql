-- Desfase de rotación del presidente: cada pulsación de «Rotar presidente» lo incrementa.
ALTER TABLE rosters ADD COLUMN rotationOffset INTEGER NOT NULL DEFAULT 0;
