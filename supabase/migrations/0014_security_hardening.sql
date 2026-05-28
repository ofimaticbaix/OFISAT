-- 0014_security_hardening.sql
-- Parches de seguridad RLS detectados en auditoría:
--   1) profiles UPDATE permitía self-privilege-escalation (cambiar role/org_id)
--   2) clientes/maquinas/avisos UPDATE sin WITH CHECK → cross-org takeover
--   3) aviso_eventos INSERT permitía falsificar usuario_id de otro técnico
--   4) organizations UPDATE permitía a admin auto-upgradar plan + extender trial
-- ────────────────────────────────────────────────────────────

-- ═══════════════════════════════════════════════════════════════
-- 1) PROFILES: split self-update vs. admin-update
-- ═══════════════════════════════════════════════════════════════
-- Antes: una sola policy `using (id = auth.uid())` SIN with check.
-- Cualquier usuario podía hacer
--   update profiles set role='admin', org_id='<other-org>' where id = auth.uid()
-- desde la consola del navegador.
--
-- Después: dos policies (postgres las OR'ea, así que se evalúan ambas):
--   A) Self-update: solo campos seguros (no role, no org_id, no id)
--   B) Admin-update: solo sobre OTROS perfiles del mismo org
-- ─────────────────────────────────────────────────────────────

drop policy if exists "users update own profile" on public.profiles;

-- (A) Cualquier usuario puede actualizar su propio perfil, salvo
--     role / org_id / id (que quedan inmutables vía WITH CHECK).
create policy "users update own profile (safe fields)"
  on public.profiles for update
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and org_id = public.auth_org_id()
    and role   = public.auth_role()
  );

-- (B) Admin puede actualizar OTROS perfiles de su mismo org
--     (cambiar role/activo, nunca id, nunca mover a otra org).
create policy "admin updates other profiles in own org"
  on public.profiles for update
  using (
    public.auth_role() = 'admin'
    and org_id = public.auth_org_id()
    and id <> auth.uid()
  )
  with check (
    public.auth_role() = 'admin'
    and org_id = public.auth_org_id()
    and id <> auth.uid()
  );

-- ═══════════════════════════════════════════════════════════════
-- 2) CLIENTES UPDATE: añadir WITH CHECK
-- ═══════════════════════════════════════════════════════════════
-- Sin WITH CHECK, un user de oficina podía hacer
--   update clientes set org_id='<other-org>' where id='<mine>'
-- y mover un cliente a otra organización.
-- ─────────────────────────────────────────────────────────────

drop policy if exists "office+ updates clientes in own org" on public.clientes;

create policy "office+ updates clientes in own org"
  on public.clientes for update
  using (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  )
  with check (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  );

-- ═══════════════════════════════════════════════════════════════
-- 3) MAQUINAS UPDATE: añadir WITH CHECK
-- ═══════════════════════════════════════════════════════════════

drop policy if exists "office+ updates maquinas in own org" on public.maquinas;

create policy "office+ updates maquinas in own org"
  on public.maquinas for update
  using (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  )
  with check (
    org_id = public.auth_org_id()
    and public.auth_role() in ('admin', 'supervisor', 'oficina')
  );

-- ═══════════════════════════════════════════════════════════════
-- 4) AVISOS UPDATE: añadir WITH CHECK (misma lógica que USING)
-- ═══════════════════════════════════════════════════════════════

drop policy if exists "office+ updates any aviso, tecnico updates own" on public.avisos;

create policy "office+ updates any aviso, tecnico updates own"
  on public.avisos for update
  using (
    org_id = public.auth_org_id()
    and (
      public.auth_role() in ('admin', 'supervisor')
      or (public.auth_role() = 'oficina' and estado != 'en_curso')
      or (public.auth_role() = 'tecnico' and (tecnico_id_principal = auth.uid() or tecnico_id_secundario = auth.uid()))
    )
  )
  with check (
    org_id = public.auth_org_id()
    and (
      public.auth_role() in ('admin', 'supervisor')
      or (public.auth_role() = 'oficina' and estado != 'en_curso')
      or (public.auth_role() = 'tecnico' and (tecnico_id_principal = auth.uid() or tecnico_id_secundario = auth.uid()))
    )
  );

-- ═══════════════════════════════════════════════════════════════
-- 5) AVISO_LINEAS UPDATE: añadir WITH CHECK
-- ═══════════════════════════════════════════════════════════════

drop policy if exists "lineas update via aviso owners" on public.aviso_lineas;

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
  )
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

-- ═══════════════════════════════════════════════════════════════
-- 6) AVISO_EVENTOS INSERT: prevenir falsificación de usuario_id
-- ═══════════════════════════════════════════════════════════════
-- Antes: cualquier user del org podía insertar un evento con
-- usuario_id = '<otro técnico>' y tipo='completado'. Audit log inútil.
-- ─────────────────────────────────────────────────────────────

drop policy if exists "eventos insert by org members" on public.aviso_eventos;

create policy "eventos insert by org members (signed)"
  on public.aviso_eventos for insert
  with check (
    org_id = public.auth_org_id()
    and (usuario_id is null or usuario_id = auth.uid())
    and exists (
      select 1 from public.avisos a
      where a.id = aviso_eventos.aviso_id
        and a.org_id = public.auth_org_id()
    )
  );

-- ═══════════════════════════════════════════════════════════════
-- 7) ORGANIZATIONS: trigger que protege billing/identidad
-- ═══════════════════════════════════════════════════════════════
-- Antes: admin podía
--   update organizations set plan='enterprise', trial_ends_at='2099-01-01'
-- desde devtools. Pérdida directa de ingresos.
--
-- Solución: trigger BEFORE UPDATE que descarta cambios en columnas
-- sensibles a menos que el rol postgres actual sea service_role
-- (que es el rol que usa el backend admin / billing webhook).
-- ─────────────────────────────────────────────────────────────

create or replace function public.protect_organization_billing()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- En Supabase, las peticiones del cliente van como rol 'authenticated'.
  -- Solo 'service_role' (backend con SUPABASE_SERVICE_ROLE_KEY) puede
  -- tocar plan, trial_ends_at, slug e id/created_at.
  if current_user <> 'service_role' then
    new.plan          := old.plan;
    new.trial_ends_at := old.trial_ends_at;
    new.slug          := old.slug;
    new.created_at    := old.created_at;
    new.id            := old.id;
  end if;
  return new;
end $$;

comment on function public.protect_organization_billing is
  'Protege columnas de facturación/identidad de organizations contra UPDATE de clientes autenticados. Solo service_role puede modificarlas.';

drop trigger if exists organizations_protect_billing on public.organizations;
create trigger organizations_protect_billing
  before update on public.organizations
  for each row execute procedure public.protect_organization_billing();
