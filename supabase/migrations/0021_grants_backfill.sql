-- ─────────────────────────────────────────────────────────────
-- 0021: backfill de GRANTs para tablas creadas tras 0006_grants.sql
-- ─────────────────────────────────────────────────────────────
-- 0006_grants.sql concentra todos los GRANTs base porque el proyecto
-- tiene "Automatically expose new tables" desactivado en Supabase. Las
-- migraciones posteriores que añadieron tablas (0011 maquinas, 0017
-- superadmins, 0018 error_logs) no incluyeron GRANT inline → PostgREST
-- devuelve 403 "permission denied for table X" ANTES de evaluar RLS.
--
-- Las RLS de esas tablas son correctas; solo falta abrir la puerta para
-- que PostgREST las evalúe. Los GRANTs aquí ya fueron aplicados a mano
-- en producción a lo largo del día; esta migración los codifica para
-- que un rebuild desde supabase/migrations/ reproduzca el estado real
-- sin reintroducir el bug.
--
-- Idempotente: GRANT añade, no reemplaza. Re-ejecutable sin daño.
-- ─────────────────────────────────────────────────────────────

BEGIN;

-- Tabla de equipos instalados en cliente (0011_maquinas.sql).
GRANT SELECT, INSERT, UPDATE, DELETE ON public.maquinas TO authenticated;

-- Tabla pivot para detectar superadmins de OFISAT (0017_superadmins.sql).
-- Solo SELECT: el usuario nunca crea/modifica filas, solo se consulta
-- desde el FE para gating de la sección "/admin".
GRANT SELECT ON public.superadmins TO authenticated;

-- Sink de errores de FE (0018_error_logs.sql). SELECT + DELETE para que
-- los admins puedan inspeccionar y purgar; los INSERTs van vía la edge
-- function `log-error` con service_role, no desde el authenticated.
GRANT SELECT, DELETE ON public.error_logs TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
