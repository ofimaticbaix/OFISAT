-- ═══════════════════════════════════════════════════════════════
-- MEGA-FIX schema drift detectado en producción
--
-- Cubre TODAS las migraciones 0008-0018 con ADD COLUMN IF NOT EXISTS
-- y CREATE OR REPLACE. 100% idempotente, re-ejecutable.
-- ═══════════════════════════════════════════════════════════════

begin;

-- ───────────────────────────────────────────────────────────────
-- 0008 — avisos.modalidad
-- ───────────────────────────────────────────────────────────────
alter table public.avisos
  add column if not exists modalidad text not null default 'facturable'
    check (modalidad in ('facturable', 'mantenimiento', 'garantia'));

-- ───────────────────────────────────────────────────────────────
-- 0010 — clientes.tiene_mantenimiento
-- ───────────────────────────────────────────────────────────────
alter table public.clientes
  add column if not exists tiene_mantenimiento boolean not null default false;

-- ───────────────────────────────────────────────────────────────
-- 0011 — maquinas tabla (idempotente)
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

alter table public.maquinas enable row level security;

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

drop policy if exists "office+ updates maquinas in own org" on public.maquinas;
create policy "office+ updates maquinas in own org"
  on public.maquinas for update
  using (org_id = public.auth_org_id() and public.auth_role() in ('admin','supervisor','oficina'))
  with check (org_id = public.auth_org_id() and public.auth_role() in ('admin','supervisor','oficina'));

drop policy if exists "admin deletes maquinas" on public.maquinas;
create policy "admin deletes maquinas"
  on public.maquinas for delete
  using (org_id = public.auth_org_id() and public.auth_role() = 'admin');

drop trigger if exists maquinas_set_updated_at on public.maquinas;
create trigger maquinas_set_updated_at
  before update on public.maquinas
  for each row execute procedure public.set_updated_at();

-- ───────────────────────────────────────────────────────────────
-- 0013 — clientes phone columns (idempotente con rename condicional)
-- ───────────────────────────────────────────────────────────────
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='clientes' and column_name='telefono_2')
     and not exists (select 1 from information_schema.columns where table_schema='public' and table_name='clientes' and column_name='movil') then
    alter table public.clientes rename column telefono_2 to movil;
  end if;
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='clientes' and column_name='telefono_3')
     and not exists (select 1 from information_schema.columns where table_schema='public' and table_name='clientes' and column_name='whatsapp') then
    alter table public.clientes rename column telefono_3 to whatsapp;
  end if;
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='clientes' and column_name='telefono_4')
     and not exists (select 1 from information_schema.columns where table_schema='public' and table_name='clientes' and column_name='telefono_otro') then
    alter table public.clientes rename column telefono_4 to telefono_otro;
  end if;
end $$;

alter table public.clientes
  add column if not exists movil text,
  add column if not exists whatsapp text,
  add column if not exists telefono_otro text;

-- ───────────────────────────────────────────────────────────────
-- 0015 — avisos.maquina_id FK
-- ───────────────────────────────────────────────────────────────
alter table public.avisos
  add column if not exists maquina_id uuid
  references public.maquinas(id) on delete set null;

create index if not exists avisos_maquina_id_idx on public.avisos(maquina_id);

-- ───────────────────────────────────────────────────────────────
-- 0016 — organizations columnas fiscales
-- NOTA: el CHECK de facturas_iva_default lo añadimos por separado
-- envuelto en DO $$ para que no falle si ya existe (re-ejecuciones).
-- ───────────────────────────────────────────────────────────────
alter table public.organizations
  add column if not exists direccion text,
  add column if not exists cp text,
  add column if not exists poblacion text,
  add column if not exists provincia text,
  add column if not exists pais text default 'España',
  add column if not exists email_facturacion text,
  add column if not exists telefono text,
  add column if not exists iban text,
  add column if not exists logo_url text,
  add column if not exists pie_factura text,
  add column if not exists avisos_serie_default text not null default 'A',
  add column if not exists facturas_serie_default text not null default 'F',
  add column if not exists facturas_iva_default numeric(4,2) not null default 21.00;

-- CHECK constraint del IVA — añadido condicionalmente.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'organizations_facturas_iva_default_check'
       or (conrelid = 'public.organizations'::regclass
           and pg_get_constraintdef(oid) like '%facturas_iva_default >= 0%')
  ) then
    alter table public.organizations
      add constraint organizations_facturas_iva_default_check
      check (facturas_iva_default >= 0 and facturas_iva_default <= 100);
  end if;
end $$;

-- ───────────────────────────────────────────────────────────────
-- 0017 — superadmins + is_superadmin()
-- ───────────────────────────────────────────────────────────────
create table if not exists public.superadmins (
  email text primary key check (btrim(email) <> ''),
  added_at timestamptz not null default now(),
  added_by uuid references public.profiles(id),
  notas text
);

alter table public.superadmins enable row level security;

drop policy if exists "users see only their own superadmin row" on public.superadmins;
create policy "users see only their own superadmin row"
  on public.superadmins for select
  using (email = (select email from auth.users where id = auth.uid()));

create or replace function public.is_superadmin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.superadmins sa
    where sa.email = (select email from auth.users where id = auth.uid())
  );
$$;

grant execute on function public.is_superadmin() to authenticated;

insert into public.superadmins (email) values ('a.saumellortuno98@gmail.com')
  on conflict (email) do nothing;

-- ───────────────────────────────────────────────────────────────
-- 0018 — error_logs (sink de errores frontend)
-- ───────────────────────────────────────────────────────────────
create table if not exists public.error_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  org_id uuid references public.organizations(id) on delete set null,
  user_email text check (user_email is null or length(user_email) <= 320),
  message text not null check (length(message) between 1 and 5000),
  stack text check (stack is null or length(stack) <= 20000),
  source text check (source is null or length(source) <= 100),
  url text check (url is null or length(url) <= 1000),
  user_agent text check (user_agent is null or length(user_agent) <= 500),
  request_id uuid,
  app_version text check (app_version is null or length(app_version) <= 50),
  created_at timestamptz not null default now()
);

create index if not exists error_logs_created_at_idx on public.error_logs(created_at desc);
create index if not exists error_logs_user_id_idx on public.error_logs(user_id);
create index if not exists error_logs_request_id_idx on public.error_logs(request_id);

alter table public.error_logs enable row level security;

drop policy if exists "superadmins read error logs" on public.error_logs;
create policy "superadmins read error logs"
  on public.error_logs for select
  using (public.is_superadmin());

drop policy if exists "superadmins delete error logs" on public.error_logs;
create policy "superadmins delete error logs"
  on public.error_logs for delete
  using (public.is_superadmin());

-- ───────────────────────────────────────────────────────────────
-- Refresca el schema cache de PostgREST (CRÍTICO)
-- ───────────────────────────────────────────────────────────────
notify pgrst, 'reload schema';

commit;

-- ═══════════════════════════════════════════════════════════════
-- ✅ Verificación rápida:
--   select column_name from information_schema.columns
--     where table_name='clientes'
--       and column_name in ('movil','whatsapp','telefono_otro','tiene_mantenimiento');
--   -- 4 filas esperadas.
--
--   select column_name from information_schema.columns
--     where table_name='avisos' and column_name in ('modalidad','maquina_id');
--   -- 2 filas esperadas.
--
--   select column_name from information_schema.columns
--     where table_name='organizations' and column_name='iban';
--   -- 1 fila esperada.
-- ═══════════════════════════════════════════════════════════════
