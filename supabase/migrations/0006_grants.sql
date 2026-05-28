-- 0006_grants.sql
-- Conceder permisos base a los roles anon/authenticated.
-- Necesario porque el proyecto tiene "Automatically expose new tables" en OFF,
-- así que las tablas creadas por migración no reciben GRANTs automáticos.
-- RLS sigue mandando: estos GRANTs solo permiten que PostgREST llegue a evaluar las policies.

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on public.organizations to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.clientes to authenticated;
grant select, insert, update, delete on public.avisos to authenticated;
grant select, insert, update, delete on public.aviso_lineas to authenticated;
grant select, insert, update, delete on public.aviso_eventos to authenticated;
grant select, insert, update, delete on public.facturas to authenticated;
grant select, insert, update, delete on public.factura_lineas to authenticated;
grant select, insert, update, delete on public.factura_avisos to authenticated;

grant execute on function public.auth_org_id() to authenticated;
grant execute on function public.auth_role() to authenticated;
grant execute on function public.next_aviso_numero(uuid, text) to authenticated;
grant execute on function public.next_factura_numero(uuid, text) to authenticated;
