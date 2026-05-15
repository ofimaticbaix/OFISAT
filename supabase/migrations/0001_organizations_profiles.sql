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
