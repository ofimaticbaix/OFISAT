-- 0010_clientes_mantenimiento.sql
-- Marca si el cliente tiene contrato de mantenimiento.
-- Cuando es true, los avisos nuevos del cliente se pre-rellenan
-- con modalidad='mantenimiento' en lugar de 'facturable'.
-- ────────────────────────────────────────────────────────────

alter table public.clientes
  add column if not exists tiene_mantenimiento boolean not null default false;

create index if not exists clientes_tiene_mantenimiento_idx
  on public.clientes(tiene_mantenimiento)
  where tiene_mantenimiento = true;
