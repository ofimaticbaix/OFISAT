-- 0018_error_logs.sql
-- Sink de errores del frontend (JS errors, unhandled promise rejections,
-- React error boundaries). Llamado por la Edge Function `log-error`.
--
-- Estrategia de retención:
--   - Tabla con CHECK que limita el tamaño de cada campo a algo razonable.
--   - pg_cron job borra > 90 días al final del script (si la extensión
--     está disponible — en plan free Supabase no lo está por defecto).
--   - Edge function tiene rate-limit IP-based como primera línea.
-- ────────────────────────────────────────────────────────────

create table if not exists public.error_logs (
  id uuid primary key default gen_random_uuid(),
  -- Identidad opcional del usuario (puede no estar autenticado)
  user_id uuid references auth.users(id) on delete set null,
  org_id uuid references public.organizations(id) on delete set null,
  user_email text check (user_email is null or length(user_email) <= 320),
  -- Contexto técnico
  message text not null check (length(message) between 1 and 5000),
  stack text check (stack is null or length(stack) <= 20000),
  source text check (source is null or length(source) <= 100),
  url text check (url is null or length(url) <= 1000),
  user_agent text check (user_agent is null or length(user_agent) <= 500),
  -- Metadatos de la petición / app
  request_id uuid,
  app_version text check (app_version is null or length(app_version) <= 50),
  -- Auditoría
  created_at timestamptz not null default now()
);

comment on table public.error_logs is
  'Sink de errores reportados desde el frontend. Solo superadmins pueden leer.';

create index if not exists error_logs_created_at_idx on public.error_logs(created_at desc);
create index if not exists error_logs_user_id_idx on public.error_logs(user_id);
create index if not exists error_logs_request_id_idx on public.error_logs(request_id);

alter table public.error_logs enable row level security;

-- Solo superadmins (equipo OFISAT) leen los errores.
create policy "superadmins read error logs"
  on public.error_logs for select
  using (public.is_superadmin());

-- INSERT lo hace la Edge Function con service_role — RLS pasa.
-- Bloqueamos INSERTs directos desde el cliente (defensa en profundidad)
-- NO creando policy para 'authenticated'. La función log-error tiene
-- que usarse para registrar errores.

-- Solo superadmins pueden borrar (limpiar logs viejos manualmente).
create policy "superadmins delete error logs"
  on public.error_logs for delete
  using (public.is_superadmin());

-- ────────────────────────────────────────────────────────────
-- Retención automática (90 días) — opcional, requiere pg_cron.
-- En Supabase plan free puede no estar disponible; en ese caso ejecuta
-- el DELETE manualmente o desde otra herramienta.
-- ────────────────────────────────────────────────────────────
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'purge_error_logs_90d',
      '0 4 * * *',  -- todos los días a las 04:00
      $$delete from public.error_logs where created_at < now() - interval '90 days'$$
    );
  end if;
end $$;
