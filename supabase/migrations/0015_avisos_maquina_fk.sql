-- 0015_avisos_maquina_fk.sql
-- Enlaza un aviso a una máquina concreta del cliente (opcional).
-- Cuando se enlaza, el formulario autocompleta marca/modelo/numero_serie.
--
-- ON DELETE SET NULL: si se borra la máquina, el aviso histórico
-- conserva los campos marca/modelo/numero_serie y queda huérfano del FK.
-- ────────────────────────────────────────────────────────────

alter table public.avisos
  add column if not exists maquina_id uuid
  references public.maquinas(id) on delete set null;

create index if not exists avisos_maquina_id_idx on public.avisos(maquina_id);

comment on column public.avisos.maquina_id is
  'Máquina del cliente sobre la que se actúa. Opcional. Si se borra la máquina, el aviso conserva marca/modelo/numero_serie como snapshot.';
