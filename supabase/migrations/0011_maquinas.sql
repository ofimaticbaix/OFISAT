-- 0011_maquinas.sql
-- Fichero de máquinas vinculado a clientes.
-- Cada máquina pertenece a un cliente. La dirección/población puede coincidir
-- con la del cliente o ser distinta (la máquina puede estar en otra ubicación).
-- ────────────────────────────────────────────────────────────

create table public.maquinas (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete cascade,

  -- Identificación de la máquina
  marca text not null check (btrim(marca) <> ''),
  modelo text not null check (btrim(modelo) <> ''),
  numero_serie text,

  -- Estado comercial
  tiene_mantenimiento boolean not null default false,

  -- Ubicación física (puede diferir de la dirección del cliente)
  ubicacion text,        -- descripción libre: "Sala de calderas", "Planta 2 izq"
  direccion text not null check (btrim(direccion) <> ''),
  poblacion text not null check (btrim(poblacion) <> ''),
  cp text,

  -- Observaciones
  notas text,

  archivado boolean not null default false,

  -- Auditoría
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);

comment on table public.maquinas is
  'Equipos / máquinas instaladas en clientes. Su ubicación física puede no coincidir con la dirección fiscal del cliente.';

create index maquinas_org_id_idx     on public.maquinas(org_id);
create index maquinas_cliente_id_idx on public.maquinas(cliente_id);
create index maquinas_marca_idx      on public.maquinas(marca);
create index maquinas_modelo_idx     on public.maquinas(modelo);
create index maquinas_mantenimiento_idx
  on public.maquinas(tiene_mantenimiento)
  where tiene_mantenimiento = true;

alter table public.maquinas enable row level security;

create policy "users see maquinas in own org"
  on public.maquinas for select
  using (org_id = public.auth_org_id());

create policy "office+ creates maquinas in own org"
  on public.maquinas for insert
  with check (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  );

create policy "office+ updates maquinas in own org"
  on public.maquinas for update
  using (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  );

create policy "admin deletes maquinas"
  on public.maquinas for delete
  using (
    org_id = public.auth_org_id()
    and public.auth_role() = 'admin'
  );

create trigger maquinas_set_updated_at
  before update on public.maquinas
  for each row execute procedure public.set_updated_at();
