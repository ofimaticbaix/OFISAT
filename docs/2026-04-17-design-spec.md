# OFISAT — Design Spec v1 (FSM/ERP SaaS)

## Context

Alex builds and operates [[FRESATITAN-CONTROL]] (React+Supabase, dental CAD-CAM ops). OFISAT is his first SaaS product for commercial sale: a modern Field Service Management + ERP/CRM platform for Spanish SMB technical service companies (HVAC, refrigeration, IT services, equipment maintenance). It will replace legacy Windows-style ERP software that currently dominates this market (forms-heavy, field-dense, dated). FRICOR Serveis Integral is the example reference customer.

Competitive landscape (research synthesis):
- **Spanish direct competitors:** STEL Order (dated UX, OK compliance), Holded (no FSM, good compliance)
- **US leaders:** ServiceTitan/Jobber/Housecall Pro (modern UX, zero Spanish compliance)
- **White space identified:** modern UX + Verifactu/SII + recurring-contract maintenance focus + flat unlimited-users pricing
- **Killer UX moves to copy:** drag-drop dispatch board, mobile-first técnico app with signature, integrated payments CTA, asset trees per client site

## Confirmed decisions (brainstorming)

1. Multi-tenant SaaS commercial from day 1
2. MVP v1 = FSM core (Clientes + Avisos + Técnicos + Dispatch + Facturación básica PDF)
3. Mobile-first PWA for técnicos + web admin (one codebase)
4. Stack: React 19 + TypeScript + Vite + Tailwind v4 + Zustand + Supabase (Postgres + Auth + RLS + Realtime + Storage)
5. Iterative roadmap → full legacy parity over 5 versions
6. Verifactu/SII compliance in v4 (target before Jan 2027 mandate)

## Roadmap

| Version | Scope | Target weeks |
|---|---|---|
| **v1 MVP** | Multi-tenant base, Auth+roles, Clientes, Avisos (work orders), Técnicos, Dispatch board, Estado/timeline, Cierre con firma+foto, Facturación básica PDF | 8-10 |
| v2 | Mantenimientos preventivos recurrentes, Equipos/máquinas por cliente con árbol jerárquico, Histórico de averías por equipo | 4-6 |
| v3 | Almacén, Familias/categorías, Artículos con stock, Pedidos a proveedor | 4-6 |
| v4 | Verifactu/SII/Facturae compliance completo, Albaranes, Comisiones, Márgenes | 6-8 |
| v5+ | App nativa Capacitor, integraciones bancarias, IA (auto-draft partes, sugerencias), informes avanzados | continuous |

## v1 Architecture

### Stack
- **Frontend:** React 19 + TypeScript + Vite 8 + Tailwind v4
- **State:** Zustand (stores por dominio: authStore, avisosStore, clientesStore, tecnicosStore)
- **Forms:** React Hook Form + Zod
- **Routing:** React Router v7
- **Backend:** Supabase (Postgres + Auth + RLS + Realtime + Storage para firmas/fotos)
- **PWA:** `vite-plugin-pwa` para installable+offline mínimo en mobile
- **Hosting:** Vercel para web + Supabase managed para DB

### Multi-tenancy model
- Tabla `organizations` (tenants). Cada org tiene `slug` (subdomain o ?org= path).
- Todas las tablas de datos tienen `org_id` column con FK a `organizations`.
- RLS policy en cada tabla: `WHERE org_id = current_setting('app.current_org')::uuid`.
- Función `auth_org_id()` en Supabase que lee del JWT custom claim `org_id`.
- Login flow: user elige org si pertenece a varias, JWT incluye `org_id`.

### Data model (v1 core entities)

```
organizations (id, slug, name, plan, created_at)
profiles (id, org_id, email, nombre, apellidos, role, activo, telefono)
  role ∈ {admin, supervisor, tecnico, oficina}

clientes (id, org_id, razon_social, cif, direccion, poblacion, cp, provincia,
          telefono, email, contacto_principal, notas, archivado, created_at)

avisos (id, org_id, numero, serie, cliente_id, fecha_creacion, fecha_prevista,
        prioridad, estado, tipo, direccion_servicio,
        descripcion, observaciones,
        tecnico_id_principal, tecnico_id_secundario,
        hora_inicio, hora_fin, fecha_servicio,
        firma_url, fotos_urls[], total_sin_iva, iva, total,
        created_by, completed_at)
  estado ∈ {pendiente, asignado, en_curso, completado, facturado, cancelado}
  prioridad ∈ {baja, normal, alta, urgente}

aviso_lineas (id, aviso_id, concepto, cantidad, precio_unitario, descuento, iva, total)
aviso_eventos (id, aviso_id, tipo, mensaje, usuario_id, timestamp)
  → timeline para auditoría (creado, asignado, iniciado, foto añadida, etc.)

facturas (id, org_id, numero, serie, cliente_id, aviso_ids[],
          fecha, base, iva, total, pagada, pdf_url, created_at)
```

### Roles & permissions (v1)
- **admin:** todo + gestión usuarios + facturación SaaS
- **supervisor:** crea/edita avisos, asigna técnicos, ve todo
- **tecnico:** solo ve sus avisos, marca estados, sube fotos/firma
- **oficina:** ve todo, gestiona clientes, factura, no edita avisos en curso

### Key workflows

**1. Crear aviso (oficina)**
- Form: cliente (autocompletar o crear nuevo), fecha prevista, prioridad, descripción, técnico asignado (opcional)
- Estado inicial: `pendiente` si sin técnico, `asignado` si con técnico
- Notificación realtime al técnico móvil si está asignado

**2. Dispatch board (oficina/supervisor)**
- Vista calendario semana + columna técnicos
- Drag-drop: arrastrar aviso a slot técnico-fecha → cambia asignación
- Filtros: estado, prioridad, técnico, zona
- Indicador color por estado, avatar técnico

**3. Técnico en campo (mobile PWA)**
- Lista "Mis avisos hoy" + lista "Próximos"
- Tap aviso → detalle → botones "Iniciar", "Pausar", "Completar"
- Al completar: firma cliente (canvas), foto opcional, descripción del trabajo, materiales usados
- Geolocalización opcional al iniciar/cerrar
- Offline: cola local de cambios, sync al volver online

**4. Facturación básica**
- Desde aviso completado → "Generar factura"
- O agrupado: seleccionar varios avisos de un cliente → factura combinada
- PDF descargable + envío por email
- Numeración correlativa por serie (configurable por org)

## UI structure

### Web admin (`/`)
```
/login
/orgs/select
/{org}/dashboard           — KPIs hoy
/{org}/avisos              — listado + filtros
/{org}/avisos/new
/{org}/avisos/:id
/{org}/dispatch            — calendar drag-drop
/{org}/clientes
/{org}/clientes/:id
/{org}/tecnicos
/{org}/facturas
/{org}/configuracion       — series, IVA, datos org
```

### Mobile (`/m` subpath, same app, mobile layout)
```
/m/login
/m/avisos                  — list mis avisos del día
/m/avisos/:id              — detalle
/m/avisos/:id/completar    — firma + foto + cierre
/m/perfil
```

## Differentiation strategy

Basado en research competitivo, OFISAT se posiciona como:

1. **"El ERP español que no parece de los 90"** — landing comercial enfatiza modernidad UX vs STEL Order/legacy
2. **Flat pricing por organización (no por usuario)** — disrupte Jobber/STEL Order: 99-199 EUR/mes "usuarios ilimitados"
3. **Verifactu-ready desde v4** — antes del mandato de 2027, pre-vendible como ventaja
4. **Mantenimientos recurrentes B2B** desde v2 — donde nadie está fuerte (Jobber/Housecall son residencial one-off)
5. **Mobile técnico de verdad** — no responsive, sino app real con PWA installable

Estos 5 puntos son los pilares de marketing y se traducen en features priorizadas.

## v1 Build sequence

1. **Setup base** (semana 1)
   - Crear proyecto Vite + Tailwind + Supabase + Vercel
   - Schema inicial Supabase (organizations, profiles)
   - Auth básico Supabase con custom JWT claim org_id
   - Layout shared (Nav, Sidebar, mobile bottom-nav)

2. **Clientes module** (semana 2)
   - Tabla clientes + RLS
   - CRUD UI web admin
   - Búsqueda + filtros

3. **Técnicos / usuarios** (semana 3)
   - Tabla profiles roles
   - Pantalla gestión usuarios (invitar, editar, archivar)
   - Auth flow completo con selección org

4. **Avisos — core** (semanas 4-5)
   - Tabla avisos + eventos + líneas + RLS
   - CRUD UI web
   - Estados + transiciones
   - Asignación a técnico
   - Listado con filtros

5. **Dispatch board** (semana 6)
   - Vista calendar drag-drop (react-dnd o @dnd-kit)
   - Realtime updates via Supabase Realtime
   - Filtros y vistas

6. **Mobile PWA técnico** (semana 7)
   - Layout mobile-first
   - Lista mis avisos
   - Detalle + cambio estados
   - Firma (canvas) + upload foto Supabase Storage
   - PWA manifest + service worker básico

7. **Facturación básica** (semana 8)
   - Tabla facturas + numeración correlativa por serie
   - Generación desde aviso(s)
   - PDF con `@react-pdf/renderer` o `pdfmake`
   - Envío por email (Supabase Edge Function + Resend)

8. **Onboarding + landing** (semana 9-10)
   - Landing comercial pública
   - Signup → crear organización → invitar primeros usuarios
   - Tour producto
   - Beta cerrada con FRICOR

## Files to create (initial)

```
/Volumes/ALEX DISK/Alex 1.0/SaaS-Empresas/OFISAT/
├── BRIEF.md
├── README.md
├── app/                          ← Vite React project (the SaaS itself)
│   ├── src/
│   │   ├── components/           (UI shared)
│   │   ├── modules/
│   │   │   ├── avisos/
│   │   │   ├── clientes/
│   │   │   ├── tecnicos/
│   │   │   ├── dispatch/
│   │   │   └── facturas/
│   │   ├── lib/supabase.ts
│   │   ├── store/
│   │   ├── types/
│   │   └── App.tsx
│   ├── public/
│   └── package.json
├── supabase/
│   ├── migrations/
│   │   ├── 0001_organizations_profiles.sql
│   │   ├── 0002_clientes.sql
│   │   ├── 0003_avisos.sql
│   │   ├── 0004_facturas.sql
│   │   └── 0005_rls_policies.sql
│   └── functions/
│       └── send-invoice-email/
├── landing/                      ← Next.js landing site (separate)
└── docs/
    ├── 2026-04-17-ofisat-design.md (this doc copy)
    └── competitor-analysis.md
```

## Verification (how we know v1 is done)

1. FRICOR (o cualquier empresa demo) puede:
   - Crear cuenta + invitar 3 técnicos + 1 admin
   - Crear 5 clientes
   - Crear 10 avisos, asignarlos a técnicos
   - Técnicos los ven en su móvil, los completan con firma + foto
   - Oficina genera factura combinada de avisos completados
   - Todo el flujo end-to-end en menos de 30 minutos sin fricciones
2. PWA instalable en iOS y Android desde el navegador
3. Multi-tenancy verificado: org A no ve datos de org B
4. Tests E2E con Playwright para los 5 flujos críticos
5. Lighthouse mobile score > 90 en mobile

## Open questions for Alex

Antes de implementar quedan 3 cosas a resolver:

1. **Naming/branding** — ¿OFISAT es nombre final o quieres explorar alternativas?
2. **Verticales target inicial** — ¿broad (todos los servicios técnicos) o focus en 1-2 (HVAC/refrigeración)?
3. **Pricing tier exacto v1** — ¿lanzamos con plan único 149 EUR/mes usuarios ilimitados, o 3 tiers (basic/pro/enterprise)?

Estas se resuelven cuando empecemos el módulo de signup/billing (semana 9), no bloquean el inicio.
