-- 0016_organizations_fiscal.sql
-- Datos fiscales y de configuración de facturación de la organización.
-- Necesarios para emitir facturas legales en España y para que el módulo
-- de Configuración sea editable de verdad (no solo display).
--
-- Trigger protect_organization_billing (0014) solo bloquea plan/trial/slug/id/created_at:
-- los campos añadidos aquí SÍ pueden ser editados por un admin.
-- ────────────────────────────────────────────────────────────

alter table public.organizations
  -- Dirección fiscal (aparece en facturas)
  add column if not exists direccion text,
  add column if not exists cp text,
  add column if not exists poblacion text,
  add column if not exists provincia text,
  add column if not exists pais text default 'España',
  -- Contacto facturación
  add column if not exists email_facturacion text,
  add column if not exists telefono text,
  -- Identidad bancaria
  add column if not exists iban text,
  -- Marca / branding del PDF
  add column if not exists logo_url text,
  add column if not exists pie_factura text,
  -- Series e IVA por defecto
  add column if not exists avisos_serie_default text not null default 'A',
  add column if not exists facturas_serie_default text not null default 'F',
  add column if not exists facturas_iva_default numeric(4,2) not null default 21.00
    check (facturas_iva_default >= 0 and facturas_iva_default <= 100);

comment on column public.organizations.direccion       is 'Dirección fiscal — aparece en el PDF de factura';
comment on column public.organizations.iban            is 'IBAN para recibir transferencias del cliente final';
comment on column public.organizations.logo_url        is 'URL del logo (Supabase Storage o externo) para el PDF';
comment on column public.organizations.pie_factura     is 'Texto libre que aparece al pie del PDF de factura (condiciones de pago, agradecimiento, etc.)';
comment on column public.organizations.avisos_serie_default   is 'Serie por defecto para nuevos avisos (ej. A, A2026)';
comment on column public.organizations.facturas_serie_default is 'Serie por defecto para nuevas facturas (ej. F, FACT/2026)';
comment on column public.organizations.facturas_iva_default   is 'Tipo de IVA por defecto en nuevas líneas de factura';
