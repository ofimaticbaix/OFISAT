# OFISAT

**Modern Field Service Management + ERP/CRM SaaS para empresas españolas de servicios técnicos.**

Sustituye los ERPs legacy estilo Windows-95 (formularios densos, UX de hace 20 años) por una webapp moderna con app móvil PWA para técnicos de campo.

## Estado actual

🚧 **v1 MVP en construcción** — semana 1 de 10. Roadmap completo en [`docs/2026-04-17-design-spec.md`](docs/2026-04-17-design-spec.md).

## Stack

- React 19 + TypeScript + Vite 8
- Tailwind CSS v4
- Zustand (state)
- Supabase (Postgres + Auth + RLS + Realtime + Storage)
- PWA via `vite-plugin-pwa`
- Hosting: Vercel + Supabase managed

## Estructura

```
OFISAT/
├── app/                   ← Vite React app (la SaaS)
├── supabase/migrations/   ← SQL schema
├── docs/                  ← design specs y competitive analysis
└── README.md
```

## Setup local

1. **Crear proyecto en Supabase** (supabase.com → New project)
2. **Aplicar migraciones** (SQL Editor) en orden: `0001`, `0002`, `0003`, `0004`
3. **Configurar app:**
   ```bash
   cd app
   cp .env.example .env
   # editar .env con URL + anon key del proyecto Supabase
   npm install
   npm run dev
   ```
4. **Crear primera organización + usuario admin** (manualmente via Supabase Dashboard durante semana 1, formal onboarding en semana 9)

## Build

```bash
cd app
npm run build  # → app/dist/
```

## Multi-tenancy

Cada cliente (organización) es un row en `public.organizations`. Todas las tablas tienen `org_id` y RLS policies que filtran por `auth_org_id()`. Verificar siempre que datos de org A no son visibles desde sesión de org B.

## Diferenciación (5 pilares)

1. UX moderna vs legacy español (STEL Order, Holded)
2. Flat pricing por organización
3. Verifactu-ready desde v4 (mandato 2027)
4. Mantenimientos recurrentes B2B (white space)
5. Mobile técnico real (PWA installable, offline básico)
