-- 0005_fix_profiles_rls.sql
-- Fix: chicken-and-egg en RLS de profiles
-- ────────────────────────────────────────────────────────────
-- La policy original usa `org_id = public.auth_org_id()`, donde
-- `auth_org_id()` consulta profiles internamente. Aunque la función
-- está marcada SECURITY DEFINER, en algunos escenarios PostgREST
-- evalúa antes de que el bypass tenga efecto.
--
-- Solución: añadir una policy explícita para leer el propio perfil
-- (basada en `id = auth.uid()`, que no toca profiles recursivamente).
-- Postgres OR'ea las policies del mismo comando, así que cualquiera
-- de las dos vale.

drop policy if exists "users see profiles in own org" on public.profiles;

create policy "users see own profile"
  on public.profiles for select
  using (id = auth.uid());

create policy "users see profiles in same org"
  on public.profiles for select
  using (org_id = public.auth_org_id());
