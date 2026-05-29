-- ─────────────────────────────────────────────────────────────
-- 0020: aviso_piezas — structured list of spare parts per aviso
-- ─────────────────────────────────────────────────────────────
-- Complements `materiales_usados` (free text, consumables) and
-- `aviso_lineas` (billing). `aviso_piezas` is a structured record
-- of swappable parts used in an intervention (compressor, filter,
-- fan motor, etc.) "para tener constancia" — NOT for billing.
--
-- Pattern mirrors `aviso_lineas` from 0003_avisos.sql:
--   - RLS gated by parent aviso ownership via public.auth_org_id()
--   - same role-based access (admin/supervisor/oficina see all,
--     tecnicos see their assigned avisos)
--   - set_updated_at trigger
--   - GRANTs to authenticated
--
-- Idempotent: uses IF NOT EXISTS / DROP POLICY IF EXISTS so the
-- migration can be re-run safely. NOTIFY pgrst at the end so
-- PostgREST reloads the schema cache without a restart.
-- ─────────────────────────────────────────────────────────────

BEGIN;

create table if not exists public.aviso_piezas (
  id uuid primary key default gen_random_uuid(),
  aviso_id uuid not null references public.avisos(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  orden integer not null default 0,
  concepto text not null check (length(trim(concepto)) > 0),
  codigo text,
  cantidad numeric(10,3) not null default 1 check (cantidad > 0),
  unidad text,
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null
);

comment on table public.aviso_piezas is
  'Structured list of spare parts (piezas) used in an intervention. For record/audit only — billing lives in aviso_lineas, free-text consumables in avisos.materiales_usados.';

create index if not exists aviso_piezas_aviso_id_orden_idx
  on public.aviso_piezas(aviso_id, orden);
create index if not exists aviso_piezas_org_id_idx
  on public.aviso_piezas(org_id);

alter table public.aviso_piezas enable row level security;

-- RLS: same pattern as aviso_lineas in 0003 — parent-aviso ownership.
drop policy if exists "piezas inherit aviso access" on public.aviso_piezas;
create policy "piezas inherit aviso access"
  on public.aviso_piezas for select
  using (
    org_id = public.auth_org_id()
    and exists (
      select 1 from public.avisos a
      where a.id = aviso_piezas.aviso_id
        and (
          public.auth_role() in ('admin', 'supervisor', 'oficina')
          or a.tecnico_id_principal = auth.uid()
          or a.tecnico_id_secundario = auth.uid()
        )
    )
  );

drop policy if exists "piezas insert via aviso owners" on public.aviso_piezas;
create policy "piezas insert via aviso owners"
  on public.aviso_piezas for insert
  with check (
    org_id = public.auth_org_id()
    and exists (
      select 1 from public.avisos a
      where a.id = aviso_piezas.aviso_id
        and (
          public.auth_role() in ('admin', 'supervisor', 'oficina')
          or a.tecnico_id_principal = auth.uid()
          or a.tecnico_id_secundario = auth.uid()
        )
    )
  );

drop policy if exists "piezas update via aviso owners" on public.aviso_piezas;
create policy "piezas update via aviso owners"
  on public.aviso_piezas for update
  using (
    org_id = public.auth_org_id()
    and exists (
      select 1 from public.avisos a
      where a.id = aviso_piezas.aviso_id
        and (
          public.auth_role() in ('admin', 'supervisor', 'oficina')
          or a.tecnico_id_principal = auth.uid()
          or a.tecnico_id_secundario = auth.uid()
        )
    )
  );

drop policy if exists "piezas delete via aviso owners" on public.aviso_piezas;
create policy "piezas delete via aviso owners"
  on public.aviso_piezas for delete
  using (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  );

grant select, insert, update, delete on public.aviso_piezas to authenticated;

drop trigger if exists aviso_piezas_set_updated_at on public.aviso_piezas;
create trigger aviso_piezas_set_updated_at
  before update on public.aviso_piezas
  for each row execute procedure public.set_updated_at();

COMMIT;

NOTIFY pgrst, 'reload schema';
