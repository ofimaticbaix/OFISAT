-- 0009_clientes_campos_obligatorios.sql
-- Hace obligatorios CIF, dirección, teléfono y población en clientes.
--
-- Estrategia:
--   1) Backfill seguro de NULL/vacíos con placeholder '-' (no inventa datos).
--      El equipo puede limpiar luego esos registros desde la UI.
--   2) ALTER COLUMN ... SET NOT NULL para que la DB rechace inserts incompletos.
--   3) CHECK btrim(col) <> '' para evitar strings vacíos o solo espacios.
-- ────────────────────────────────────────────────────────────

-- 1) Backfill defensivo de datos legacy
update public.clientes set cif       = '-' where cif       is null or btrim(cif)       = '';
update public.clientes set telefono  = '-' where telefono  is null or btrim(telefono)  = '';
update public.clientes set direccion = '-' where direccion is null or btrim(direccion) = '';
update public.clientes set poblacion = '-' where poblacion is null or btrim(poblacion) = '';

-- 2) NOT NULL en las cuatro columnas
alter table public.clientes
  alter column cif       set not null,
  alter column telefono  set not null,
  alter column direccion set not null,
  alter column poblacion set not null;

-- 3) Rechazar cadenas vacías o solo espacios
alter table public.clientes
  add constraint clientes_cif_no_empty       check (btrim(cif)       <> ''),
  add constraint clientes_telefono_no_empty  check (btrim(telefono)  <> ''),
  add constraint clientes_direccion_no_empty check (btrim(direccion) <> ''),
  add constraint clientes_poblacion_no_empty check (btrim(poblacion) <> '');
