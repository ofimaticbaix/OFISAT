-- OFISAT — Combined initial migrations
-- Run this in Supabase SQL Editor → New query → Run


-- ============================================================
-- 0001_organizations_profiles.sql
-- ============================================================
-- 0001_organizations_profiles.sql
-- Multi-tenant base: organizations + profiles with roles
-- ────────────────────────────────────────────────────────────

-- Organizations (tenants)
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  cif text,
  plan text not null default 'trial' check (plan in ('trial', 'starter', 'pro', 'enterprise')),
  trial_ends_at timestamptz default (now() + interval '14 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.organizations is 'Tenants of the OFISAT SaaS — one row per customer company.';

-- Profiles (users) — extends Supabase auth.users
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  nombre text not null,
  apellidos text,
  telefono text,
  role text not null default 'tecnico' check (role in ('admin', 'supervisor', 'oficina', 'tecnico')),
  activo boolean not null default true,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'User profiles tied to an organization. Role determines permissions.';

create index profiles_org_id_idx on public.profiles(org_id);
create index profiles_role_idx on public.profiles(role);

-- Helper: auth_org_id() — reads current user's org from profiles
create or replace function public.auth_org_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select org_id from public.profiles where id = auth.uid()
$$;

comment on function public.auth_org_id is 'Returns the org_id of the currently authenticated user. Used in RLS policies.';

-- Helper: auth_role() — reads current user's role
create or replace function public.auth_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

-- RLS enabled
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;

-- Organizations: users see only their own org
create policy "users see own org"
  on public.organizations for select
  using (id = public.auth_org_id());

create policy "admins update own org"
  on public.organizations for update
  using (id = public.auth_org_id() and public.auth_role() = 'admin');

-- Profiles: users see profiles in their org; admins manage them
create policy "users see profiles in own org"
  on public.profiles for select
  using (org_id = public.auth_org_id());

create policy "users update own profile"
  on public.profiles for update
  using (id = auth.uid());

create policy "admins insert profiles in own org"
  on public.profiles for insert
  with check (org_id = public.auth_org_id() and public.auth_role() = 'admin');

create policy "admins delete profiles in own org"
  on public.profiles for delete
  using (org_id = public.auth_org_id() and public.auth_role() = 'admin' and id != auth.uid());

-- Updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger organizations_set_updated_at
  before update on public.organizations
  for each row execute procedure public.set_updated_at();

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

-- ============================================================
-- 0002_clientes.sql
-- ============================================================
-- 0002_clientes.sql
-- Clientes (CRM core)
-- ────────────────────────────────────────────────────────────

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  -- Identidad fiscal
  razon_social text not null,
  cif text,
  -- Contacto
  contacto_principal text,
  telefono text,
  email text,
  -- Dirección fiscal
  direccion text,
  poblacion text,
  cp text,
  provincia text,
  pais text default 'España',
  -- Comerciales
  forma_pago text default 'contado',
  iva_aplicable numeric(4,2) default 21.00 check (iva_aplicable >= 0 and iva_aplicable <= 100),
  notas text,
  archivado boolean not null default false,
  -- Auditoría
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);

comment on table public.clientes is 'Customers of an organization — replaces "Cliente" entity in legacy ERP.';

create index clientes_org_id_idx on public.clientes(org_id);
create index clientes_razon_social_idx on public.clientes(razon_social);
create index clientes_cif_idx on public.clientes(cif);

alter table public.clientes enable row level security;

create policy "users see clientes in own org"
  on public.clientes for select
  using (org_id = public.auth_org_id());

create policy "office+ creates clientes in own org"
  on public.clientes for insert
  with check (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  );

create policy "office+ updates clientes in own org"
  on public.clientes for update
  using (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  );

create policy "admin deletes clientes"
  on public.clientes for delete
  using (
    org_id = public.auth_org_id()
    and public.auth_role() = 'admin'
  );

create trigger clientes_set_updated_at
  before update on public.clientes
  for each row execute procedure public.set_updated_at();

-- ============================================================
-- 0003_avisos.sql
-- ============================================================
-- 0003_avisos.sql
-- Avisos (work orders / FSM core entity)
-- ────────────────────────────────────────────────────────────

create table public.avisos (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  -- Numeración
  serie text not null default 'A',
  numero int not null,
  -- Cliente y servicio
  cliente_id uuid not null references public.clientes(id),
  direccion_servicio text,
  poblacion_servicio text,
  cp_servicio text,
  -- Tipo y prioridad
  tipo text default 'reparacion' check (tipo in ('reparacion', 'instalacion', 'mantenimiento', 'presupuesto', 'urgencia')),
  prioridad text not null default 'normal' check (prioridad in ('baja', 'normal', 'alta', 'urgente')),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'asignado', 'en_curso', 'completado', 'facturado', 'cancelado')),
  -- Descripción del trabajo
  descripcion text not null,
  observaciones_internas text,
  -- Equipo a reparar (texto libre v1, FK en v2)
  marca text,
  modelo text,
  numero_serie text,
  -- Fechas
  fecha_creacion timestamptz not null default now(),
  fecha_prevista date,
  fecha_servicio date,
  hora_inicio timestamptz,
  hora_fin timestamptz,
  completed_at timestamptz,
  -- Técnicos asignados
  tecnico_id_principal uuid references public.profiles(id),
  tecnico_id_secundario uuid references public.profiles(id),
  -- Cierre (firma cliente y fotos)
  firma_url text,
  fotos_urls text[] default '{}',
  trabajo_realizado text,
  -- Totales
  total_sin_iva numeric(12,2) default 0,
  iva_aplicado numeric(4,2) default 21.00,
  total_con_iva numeric(12,2) default 0,
  -- Auditoría
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  -- Numeración única por org+serie
  unique (org_id, serie, numero)
);

comment on table public.avisos is 'Work orders — replaces "Aviso" entity in legacy ERP. Core FSM entity.';

create index avisos_org_id_idx on public.avisos(org_id);
create index avisos_cliente_id_idx on public.avisos(cliente_id);
create index avisos_estado_idx on public.avisos(estado);
create index avisos_tecnico_principal_idx on public.avisos(tecnico_id_principal);
create index avisos_fecha_prevista_idx on public.avisos(fecha_prevista);

-- Líneas de aviso (materiales + mano de obra)
create table public.aviso_lineas (
  id uuid primary key default gen_random_uuid(),
  aviso_id uuid not null references public.avisos(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  orden int not null default 0,
  concepto text not null,
  cantidad numeric(10,3) not null default 1,
  precio_unitario numeric(12,4) not null default 0,
  descuento_pct numeric(5,2) not null default 0 check (descuento_pct >= 0 and descuento_pct <= 100),
  iva_pct numeric(5,2) not null default 21.00,
  total numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);

create index aviso_lineas_aviso_id_idx on public.aviso_lineas(aviso_id);

-- Timeline / eventos del aviso (auditoría)
create table public.aviso_eventos (
  id uuid primary key default gen_random_uuid(),
  aviso_id uuid not null references public.avisos(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  tipo text not null check (tipo in ('creado', 'asignado', 'iniciado', 'pausado', 'completado', 'facturado', 'cancelado', 'foto_anadida', 'firma_anadida', 'comentario', 'estado_cambiado')),
  mensaje text,
  metadata jsonb default '{}',
  usuario_id uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create index aviso_eventos_aviso_id_idx on public.aviso_eventos(aviso_id);

-- RLS
alter table public.avisos enable row level security;
alter table public.aviso_lineas enable row level security;
alter table public.aviso_eventos enable row level security;

-- Avisos: técnicos solo ven los suyos; oficina+ ve todos del org
create policy "tecnicos see only own avisos"
  on public.avisos for select
  using (
    org_id = public.auth_org_id()
    and (
      public.auth_role() in ('admin', 'supervisor', 'oficina')
      or tecnico_id_principal = auth.uid()
      or tecnico_id_secundario = auth.uid()
    )
  );

create policy "office+ creates avisos"
  on public.avisos for insert
  with check (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  );

create policy "office+ updates any aviso, tecnico updates own"
  on public.avisos for update
  using (
    org_id = public.auth_org_id()
    and (
      public.auth_role() in ('admin', 'supervisor')
      or (public.auth_role() = 'oficina' and estado != 'en_curso')
      or (public.auth_role() = 'tecnico' and (tecnico_id_principal = auth.uid() or tecnico_id_secundario = auth.uid()))
    )
  );

create policy "admin deletes avisos"
  on public.avisos for delete
  using (
    org_id = public.auth_org_id()
    and public.auth_role() = 'admin'
  );

-- Líneas y eventos: same access as parent aviso
create policy "lineas inherit aviso access"
  on public.aviso_lineas for select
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
  );

create policy "lineas insert via aviso owners"
  on public.aviso_lineas for insert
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
  );

create policy "lineas delete via aviso owners"
  on public.aviso_lineas for delete
  using (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  );

create policy "eventos read in org"
  on public.aviso_eventos for select
  using (org_id = public.auth_org_id());

create policy "eventos insert by org members"
  on public.aviso_eventos for insert
  with check (org_id = public.auth_org_id());

-- Numeración correlativa por (org, serie)
create or replace function public.next_aviso_numero(p_org_id uuid, p_serie text)
returns int
language plpgsql
as $$
declare
  v_max int;
begin
  select coalesce(max(numero), 0) into v_max
  from public.avisos
  where org_id = p_org_id and serie = p_serie;
  return v_max + 1;
end;
$$;

-- Trigger para auto-asignar número si no se especifica
create or replace function public.assign_aviso_numero()
returns trigger
language plpgsql
as $$
begin
  if new.numero is null then
    new.numero := public.next_aviso_numero(new.org_id, new.serie);
  end if;
  return new;
end;
$$;

create trigger avisos_assign_numero
  before insert on public.avisos
  for each row execute procedure public.assign_aviso_numero();

create trigger avisos_set_updated_at
  before update on public.avisos
  for each row execute procedure public.set_updated_at();

-- ============================================================
-- 0004_facturas.sql
-- ============================================================
-- 0004_facturas.sql
-- Facturas básicas (v1 — sin Verifactu/SII, eso llega en v4)
-- ────────────────────────────────────────────────────────────

create table public.facturas (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  serie text not null default 'F',
  numero int not null,
  cliente_id uuid not null references public.clientes(id),
  -- Datos al momento de emisión (snapshot)
  cliente_razon_social text not null,
  cliente_cif text,
  cliente_direccion text,
  -- Importes
  base_imponible numeric(12,2) not null default 0,
  iva_pct numeric(5,2) not null default 21.00,
  iva_importe numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  -- Estado
  pagada boolean not null default false,
  fecha_pago date,
  fecha_emision date not null default current_date,
  fecha_vencimiento date,
  forma_pago text default 'contado',
  -- Documentos
  pdf_url text,
  -- Auditoría
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  unique (org_id, serie, numero)
);

-- Líneas de factura (snapshot de líneas de avisos)
create table public.factura_lineas (
  id uuid primary key default gen_random_uuid(),
  factura_id uuid not null references public.facturas(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  orden int not null default 0,
  concepto text not null,
  cantidad numeric(10,3) not null default 1,
  precio_unitario numeric(12,4) not null default 0,
  descuento_pct numeric(5,2) not null default 0,
  iva_pct numeric(5,2) not null default 21.00,
  total numeric(12,2) not null default 0
);

-- Relación factura ↔ avisos (m-to-n para facturas combinadas)
create table public.factura_avisos (
  factura_id uuid not null references public.facturas(id) on delete cascade,
  aviso_id uuid not null references public.avisos(id) on delete cascade,
  primary key (factura_id, aviso_id)
);

create index facturas_org_id_idx on public.facturas(org_id);
create index facturas_cliente_id_idx on public.facturas(cliente_id);
create index facturas_fecha_emision_idx on public.facturas(fecha_emision);

alter table public.facturas enable row level security;
alter table public.factura_lineas enable row level security;
alter table public.factura_avisos enable row level security;

create policy "office+ access facturas"
  on public.facturas for all
  using (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  )
  with check (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  );

create policy "lineas inherit factura access"
  on public.factura_lineas for all
  using (org_id = public.auth_org_id() and public.auth_role() in ('admin', 'supervisor', 'oficina'))
  with check (org_id = public.auth_org_id() and public.auth_role() in ('admin', 'supervisor', 'oficina'));

create policy "factura_avisos inherit access"
  on public.factura_avisos for all
  using (
    exists (
      select 1 from public.facturas f
      where f.id = factura_avisos.factura_id and f.org_id = public.auth_org_id()
        and public.auth_role() in ('admin', 'supervisor', 'oficina')
    )
  )
  with check (
    exists (
      select 1 from public.facturas f
      where f.id = factura_avisos.factura_id and f.org_id = public.auth_org_id()
        and public.auth_role() in ('admin', 'supervisor', 'oficina')
    )
  );

-- Numeración correlativa
create or replace function public.next_factura_numero(p_org_id uuid, p_serie text)
returns int
language plpgsql
as $$
declare
  v_max int;
begin
  select coalesce(max(numero), 0) into v_max
  from public.facturas
  where org_id = p_org_id and serie = p_serie;
  return v_max + 1;
end;
$$;

create or replace function public.assign_factura_numero()
returns trigger
language plpgsql
as $$
begin
  if new.numero is null then
    new.numero := public.next_factura_numero(new.org_id, new.serie);
  end if;
  return new;
end;
$$;

create trigger facturas_assign_numero
  before insert on public.facturas
  for each row execute procedure public.assign_factura_numero();

create trigger facturas_set_updated_at
  before update on public.facturas
  for each row execute procedure public.set_updated_at();
