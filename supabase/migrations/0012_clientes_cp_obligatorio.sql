-- 0012_clientes_cp_obligatorio.sql
-- Añade el código postal a los campos obligatorios del cliente.
-- Mismo patrón que 0009: backfill defensivo + NOT NULL + CHECK no vacío.
-- ────────────────────────────────────────────────────────────

-- 1) Backfill defensivo de datos legacy
update public.clientes set cp = '-' where cp is null or btrim(cp) = '';

-- 2) NOT NULL
alter table public.clientes
  alter column cp set not null;

-- 3) Rechazar cadenas vacías o solo espacios
alter table public.clientes
  add constraint clientes_cp_no_empty check (btrim(cp) <> '');
