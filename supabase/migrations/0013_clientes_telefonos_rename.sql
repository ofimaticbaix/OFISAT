-- 0013_clientes_telefonos_rename.sql
-- Renombra las columnas de teléfono adicional a algo semántico.
--   telefono_2 → movil
--   telefono_3 → whatsapp
--   telefono_4 → telefono_otro
--
-- `telefono` (principal, obligatorio) se mantiene tal cual.
-- RENAME COLUMN es metadata-only en Postgres: no toca los datos.
-- ────────────────────────────────────────────────────────────

alter table public.clientes rename column telefono_2 to movil;
alter table public.clientes rename column telefono_3 to whatsapp;
alter table public.clientes rename column telefono_4 to telefono_otro;
