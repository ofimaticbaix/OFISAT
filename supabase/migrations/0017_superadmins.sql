-- 0017_superadmins.sql
-- Superadmins de OFISAT (equipo de ventas / soporte) que pueden crear
-- organizaciones nuevas y onboardear clientes manualmente.
--
-- NO confundir con el rol 'admin' de la tabla profiles, que es el admin
-- de UNA org. Un superadmin opera por encima de las orgs.
--
-- Modelo: tabla simple por email. El equipo de OFISAT añade emails
-- a esta tabla manualmente desde el dashboard Supabase. Cuando un user
-- con uno de esos emails inicia sesión, le aparece el menú de onboarding
-- en la UI y puede llamar a la Edge Function create-org.
-- ────────────────────────────────────────────────────────────

create table if not exists public.superadmins (
  email text primary key check (btrim(email) <> ''),
  added_at timestamptz not null default now(),
  added_by uuid references public.profiles(id),
  notas text
);

comment on table public.superadmins is
  'Emails de operadores de OFISAT (equipo interno de ventas/soporte) con permisos para crear nuevas organizaciones. NO es el rol admin de una org.';

alter table public.superadmins enable row level security;

-- Solo se puede leer la propia fila (un user solo sabe si ÉL es superadmin,
-- no quién más lo es). Lectura pública sería leakeo de identidad del equipo.
create policy "users see only their own superadmin row"
  on public.superadmins for select
  using (email = (select email from auth.users where id = auth.uid()));

-- Nadie modifica desde el cliente. Solo service_role (panel Supabase).
-- Sin policies de INSERT/UPDATE/DELETE → bloqueadas para 'authenticated'.

-- ── Función helper: público.is_superadmin() ────────────────
-- Devuelve true si el usuario autenticado es superadmin.
-- Stable + security definer → segura para usar en otras policies
-- y en queries del frontend.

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

comment on function public.is_superadmin is
  'true si el usuario autenticado está en la tabla superadmins. Usar para gating UI/feature.';

-- Permitir que authenticated llame a la función.
grant execute on function public.is_superadmin() to authenticated;
