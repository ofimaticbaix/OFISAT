-- Bootstrap inicial: crea la primera organización + perfil admin
-- enlazado al usuario que acabas de crear en Auth.
--
-- Cambia los valores marcados con ⚠️  antes de ejecutar.

do $$
declare
  v_email text := 'comercial@ofimaticbaix.com';  -- ⚠️  email del usuario que creaste en Auth
  v_org_name text := 'Ofimatic Baix';            -- ⚠️  nombre de tu organización
  v_org_slug text := 'ofimatic-baix';            -- ⚠️  slug (solo minúsculas, números, guiones)
  v_nombre text := 'Alex';                       -- ⚠️  tu nombre
  v_apellidos text := 'Saumell';                 -- ⚠️  tus apellidos
  v_user_id uuid;
  v_org_id uuid;
begin
  -- 1. Buscar el user_id por email en auth.users
  select id into v_user_id from auth.users where email = v_email;
  if v_user_id is null then
    raise exception 'No se encontró usuario con email %', v_email;
  end if;

  -- 2. Crear organización
  insert into public.organizations (name, slug, plan)
  values (v_org_name, v_org_slug, 'trial')
  returning id into v_org_id;

  -- 3. Crear perfil admin enlazado al user de Auth
  insert into public.profiles (id, org_id, email, nombre, apellidos, role, activo)
  values (v_user_id, v_org_id, v_email, v_nombre, v_apellidos, 'admin', true);

  raise notice 'OK: org_id=% user_id=% email=%', v_org_id, v_user_id, v_email;
end $$;
