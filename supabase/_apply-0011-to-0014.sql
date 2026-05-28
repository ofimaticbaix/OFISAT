-- ═══════════════════════════════════════════════════════════════
-- Bundle IDEMPOTENTE de migraciones 0011 → 0014.
--
-- Se puede ejecutar varias veces sin romper. Detecta el estado actual
-- de cada tabla/columna/constraint/policy y solo aplica lo que falta.
--
-- Si CUALQUIER paso falla a mitad, todo se revierte (BEGIN ... COMMIT).
-- ═══════════════════════════════════════════════════════════════

begin;

-- ───────────────────────────────────────────────────────────────
-- 0011_maquinas.sql  (idempotente)
-- ───────────────────────────────────────────────────────────────

create table if not exists public.maquinas (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete cascade,

  marca text not null check (btrim(marca) <> ''),
  modelo text not null check (btrim(modelo) <> ''),
  numero_serie text,

  tiene_mantenimiento boolean not null default false,

  ubicacion text,
  direccion text not null check (btrim(direccion) <> ''),
  poblacion text not null check (btrim(poblacion) <> ''),
  cp text,

  notas text,

  archivado boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);

comment on table public.maquinas is
  'Equipos / máquinas instaladas en clientes. Su ubicación física puede no coincidir con la dirección fiscal del cliente.';

create index if not exists maquinas_org_id_idx     on public.maquinas(org_id);
create index if not exists maquinas_cliente_id_idx on public.maquinas(cliente_id);
create index if not exists maquinas_marca_idx      on public.maquinas(marca);
create index if not exists maquinas_modelo_idx     on public.maquinas(modelo);
create index if not exists maquinas_mantenimiento_idx
  on public.maquinas(tiene_mantenimiento)
  where tiene_mantenimiento = true;

alter table public.maquinas enable row level security;

-- Policies SELECT/INSERT/DELETE (UPDATE se define al final en bloque 0014).
drop policy if exists "users see maquinas in own org" on public.maquinas;
create policy "users see maquinas in own org"
  on public.maquinas for select
  using (org_id = public.auth_org_id());

drop policy if exists "office+ creates maquinas in own org" on public.maquinas;
create policy "office+ creates maquinas in own org"
  on public.maquinas for insert
  with check (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  );

drop policy if exists "admin deletes maquinas" on public.maquinas;
create policy "admin deletes maquinas"
  on public.maquinas for delete
  using (
    org_id = public.auth_org_id()
    and public.auth_role() = 'admin'
  );

drop trigger if exists maquinas_set_updated_at on public.maquinas;
create trigger maquinas_set_updated_at
  before update on public.maquinas
  for each row execute procedure public.set_updated_at();


-- ───────────────────────────────────────────────────────────────
-- 0012_clientes_cp_obligatorio.sql  (idempotente)
-- ───────────────────────────────────────────────────────────────

update public.clientes set cp = '-' where cp is null or btrim(cp) = '';

-- SET NOT NULL es idempotente en Postgres (no rompe si ya es not null).
alter table public.clientes alter column cp set not null;

-- ADD CONSTRAINT no acepta IF NOT EXISTS — lo envolvemos en DO $$.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'clientes_cp_no_empty'
      and conrelid = 'public.clientes'::regclass
  ) then
    alter table public.clientes
      add constraint clientes_cp_no_empty check (btrim(cp) <> '');
  end if;
end $$;


-- ───────────────────────────────────────────────────────────────
-- 0013_clientes_telefonos_rename.sql  (idempotente)
-- ───────────────────────────────────────────────────────────────
-- Solo renombra si el nombre viejo aún existe.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='clientes' and column_name='telefono_2'
  ) then
    alter table public.clientes rename column telefono_2 to movil;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='clientes' and column_name='telefono_3'
  ) then
    alter table public.clientes rename column telefono_3 to whatsapp;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='clientes' and column_name='telefono_4'
  ) then
    alter table public.clientes rename column telefono_4 to telefono_otro;
  end if;
end $$;


-- ───────────────────────────────────────────────────────────────
-- 0014_security_hardening.sql  (idempotente)
-- ───────────────────────────────────────────────────────────────

-- 1) profiles: split self-update vs. admin-update
drop policy if exists "users update own profile" on public.profiles;
drop policy if exists "users update own profile (safe fields)" on public.profiles;
drop policy if exists "admin updates other profiles in own org" on public.profiles;

create policy "users update own profile (safe fields)"
  on public.profiles for update
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and org_id = public.auth_org_id()
    and role   = public.auth_role()
  );

create policy "admin updates other profiles in own org"
  on public.profiles for update
  using (
    public.auth_role() = 'admin'
    and org_id = public.auth_org_id()
    and id <> auth.uid()
  )
  with check (
    public.auth_role() = 'admin'
    and org_id = public.auth_org_id()
    and id <> auth.uid()
  );

-- 2) clientes UPDATE: WITH CHECK
drop policy if exists "office+ updates clientes in own org" on public.clientes;
create policy "office+ updates clientes in own org"
  on public.clientes for update
  using (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  )
  with check (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  );

-- 3) maquinas UPDATE: WITH CHECK
drop policy if exists "office+ updates maquinas in own org" on public.maquinas;
create policy "office+ updates maquinas in own org"
  on public.maquinas for update
  using (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  )
  with check (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  );

-- 4) avisos UPDATE: WITH CHECK
drop policy if exists "office+ updates any aviso, tecnico updates own" on public.avisos;
create policy "office+ updates any aviso, tecnico updates own"
  on public.avisos for update
  using (
    org_id = public.auth_org_id()
    and (
      public.auth_role() in ('admin', 'supervisor')
      or (public.auth_role() = 'oficina' and estado != 'en_curso')
      or (public.auth_role() = 'tecnico' and (tecnico_id_principal = auth.uid() or tecnico_id_secundario = auth.uid()))
    )
  )
  with check (
    org_id = public.auth_org_id()
    and (
      public.auth_role() in ('admin', 'supervisor')
      or (public.auth_role() = 'oficina' and estado != 'en_curso')
      or (public.auth_role() = 'tecnico' and (tecnico_id_principal = auth.uid() or tecnico_id_secundario = auth.uid()))
    )
  );

-- 5) aviso_lineas UPDATE: WITH CHECK
drop policy if exists "lineas update via aviso owners" on public.aviso_lineas;
create policy "lineas update via aviso owners"
  on public.aviso_lineas for update
  using (
    org_id = public.auth_org_id()
    and exists (
      select 1 from public.avisos a
      where a.id = aviso_lineas.aviso_id
        and (
          public.auth_role() in ('admin', 'supervisor', 'oficina')
          or a.tecnico_id_principal = auth.uid()
          or a.tecnico_id_secundario = auth.uid()
        )
    )
  )
  with check (
    org_id = public.auth_org_id()
    and exists (
      select 1 from public.avisos a
      where a.id = aviso_lineas.aviso_id
        and (
          public.auth_role() in ('admin', 'supervisor', 'oficina')
          or a.tecnico_id_principal = auth.uid()
          or a.tecnico_id_secundario = auth.uid()
        )
    )
  );

-- 6) aviso_eventos INSERT: prevenir falsificación de usuario_id
drop policy if exists "eventos insert by org members" on public.aviso_eventos;
drop policy if exists "eventos insert by org members (signed)" on public.aviso_eventos;
create policy "eventos insert by org members (signed)"
  on public.aviso_eventos for insert
  with check (
    org_id = public.auth_org_id()
    and (usuario_id is null or usuario_id = auth.uid())
    and exists (
      select 1 from public.avisos a
      where a.id = aviso_eventos.aviso_id
        and a.org_id = public.auth_org_id()
    )
  );

-- 7) organizations: trigger que protege billing/identidad
create or replace function public.protect_organization_billing()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_user <> 'service_role' then
    new.plan          := old.plan;
    new.trial_ends_at := old.trial_ends_at;
    new.slug          := old.slug;
    new.created_at    := old.created_at;
    new.id            := old.id;
  end if;
  return new;
end $$;

comment on function public.protect_organization_billing is
  'Protege columnas de facturación/identidad de organizations contra UPDATE de clientes autenticados. Solo service_role puede modificarlas.';

drop trigger if exists organizations_protect_billing on public.organizations;
create trigger organizations_protect_billing
  before update on public.organizations
  for each row execute procedure public.protect_organization_billing();


commit;

-- ═══════════════════════════════════════════════════════════════
-- ✅ Si no salió ningún ERROR, todo aplicado correctamente.
-- Re-ejecutable: este script puede correrse otra vez sin romper nada.
-- ═══════════════════════════════════════════════════════════════
