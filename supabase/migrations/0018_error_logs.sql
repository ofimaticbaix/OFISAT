-- 0018_error_logs.sql
-- Sink de errores del frontend (JS errors, unhandled promise rejections,
-- React error boundaries). Llamado por la Edge Function `log-error`.
--
-- Estrategia de retención: el equipo (superadmin) puede leer y borrar.
-- Sin TTL automático por ahora — añadir un cron job pg_cron si crece.
-- ────────────────────────────────────────────────────────────

create table if not exists public.error_logs (
  id uuid primary key default gen_random_uuid(),
  -- Identidad opcional del usuario (puede no estar autenticado)
  user_id uuid references auth.users(id) on delete set null,
  org_id uuid references public.organizations(id) on delete set null,
  user_email text,
  -- Contexto técnico
  message text not null,
  stack text,
  source text,                -- 'window.onerror' | 'unhandledrejection' | 'react-boundary' | 'manual'
  url text,
  user_agent text,
  -- Metadatos de la petición / app
  request_id uuid,
  app_version text,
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
