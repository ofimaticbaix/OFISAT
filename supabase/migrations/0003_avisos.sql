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
