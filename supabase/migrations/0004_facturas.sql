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
