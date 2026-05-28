-- 0007_clientes_telefonos.sql
-- Añade hasta 4 números de teléfono por cliente
-- ────────────────────────────────────────────────────────────

alter table public.clientes
  add column if not exists telefono_2 text,
  add column if not exists telefono_3 text,
  add column if not exists telefono_4 text;
