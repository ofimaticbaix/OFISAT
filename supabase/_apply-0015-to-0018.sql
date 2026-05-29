-- ═══════════════════════════════════════════════════════════════
-- Bundle IDEMPOTENTE 0015 → 0018 — pega en Supabase SQL editor.
--
-- Una sola transacción: si algo falla, todo se revierte. Re-ejecutable
-- sin romper (usa if not exists / if exists guards).
--
-- Aplica:
--   0015  avisos.maquina_id FK
--   0016  organizations campos fiscales (dirección, IBAN, logo, series, IVA)
--   0017  superadmins + is_superadmin()
--   0018  error_logs sink (con CHECKs de tamaño + pg_cron retention 90d)
--
-- Al final añade tu email como superadmin (modifícalo).
-- ═══════════════════════════════════════════════════════════════

begin;

-- ───────────────────────────────────────────────────────────────
-- 0015  avisos.maquina_id
-- ───────────────────────────────────────────────────────────────
alter table public.avisos
  add column if not exists maquina_id uuid
  references public.maquinas(id) on delete set null;

create index if not exists avisos_maquina_id_idx on public.avisos(maquina_id);

comment on column public.avisos.maquina_id is
  'Máquina del cliente sobre la que se actúa. Opcional. Si se borra la máquina, el aviso conserva marca/modelo/numero_serie como snapshot.';

-- ───────────────────────────────────────────────────────────────
-- 0016  organizations fiscal data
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
  add column if not exists facturas_iva_default numeric(4,2) not null default 21.00
    check (facturas_iva_default >= 0 and facturas_iva_default <= 100);

-- ───────────────────────────────────────────────────────────────
-- 0017  superadmins + is_superadmin()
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

-- ───────────────────────────────────────────────────────────────
-- 0018  error_logs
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

-- Retention 90d via pg_cron (skip silenciosamente si la extensión no está).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'purge_error_logs_90d',
      '0 4 * * *',
      $$delete from public.error_logs where created_at < now() - interval '90 days'$$
    );
  end if;
end $$;

-- ───────────────────────────────────────────────────────────────
-- Insert: tú como superadmin
-- ───────────────────────────────────────────────────────────────
insert into public.superadmins (email)
  values ('a.saumellortuno98@gmail.com')
  on conflict (email) do nothing;

commit;

-- ═══════════════════════════════════════════════════════════════
-- ✅ Si no salió ningún ERROR, las 4 migraciones están aplicadas.
-- Verifica: select * from public.superadmins;
-- ═══════════════════════════════════════════════════════════════
