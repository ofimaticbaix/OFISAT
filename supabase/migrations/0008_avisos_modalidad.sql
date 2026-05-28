-- 0008_avisos_modalidad.sql
-- Modalidad de cobro del aviso: facturable, mantenimiento o garantía
-- ────────────────────────────────────────────────────────────

alter table public.avisos
  add column if not exists modalidad text not null default 'facturable'
    check (modalidad in ('facturable', 'mantenimiento', 'garantia'));
