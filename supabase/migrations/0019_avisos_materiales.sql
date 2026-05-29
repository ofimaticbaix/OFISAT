-- ─────────────────────────────────────────────────────────────
-- 0019: campo `materiales_usados` en avisos
-- ─────────────────────────────────────────────────────────────
-- Texto libre para que el técnico anote los materiales utilizados
-- en la intervención "para tener constancia" (no es facturación —
-- eso vive en aviso_lineas). Junto con `trabajo_realizado` (ya
-- existente desde 0003) forma el binomio "qué se hizo + qué se usó".
--
-- IDempotente: ADD COLUMN IF NOT EXISTS + NOTIFY al final para que
-- PostgREST recargue la cache de schema sin pedir reinicio.
-- ─────────────────────────────────────────────────────────────

BEGIN;

ALTER TABLE public.avisos
  ADD COLUMN IF NOT EXISTS materiales_usados text;

COMMENT ON COLUMN public.avisos.materiales_usados IS
  'Texto libre con materiales utilizados en la intervención. Para registro/auditoría, no para facturación (usar aviso_lineas).';

COMMIT;

NOTIFY pgrst, 'reload schema';
