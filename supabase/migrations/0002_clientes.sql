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
