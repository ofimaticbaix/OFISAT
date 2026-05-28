// ─────────────────────────────────────────────────────────────
// Edge Function: create-org
//
// Onboardea atómicamente una organización nueva:
//   1) Verifica que el caller es superadmin (tabla superadmins).
//   2) Crea la fila en `organizations` con los datos fiscales mínimos.
//   3) Invita por email al primer admin (auth.admin.inviteUserByEmail).
//   4) Crea su perfil con role='admin' en la nueva org.
//   5) Rollback: si falla cualquier paso, deshace lo anterior.
//
// Usado por la página /admin/onboarding del frontend.
//
// Deploy:
//   supabase functions deploy create-org --project-ref vlnrgwelsjfemiamdatn
// ─────────────────────────────────────────────────────────────

// deno-lint-ignore-file no-explicit-any
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';

interface CreateOrgPayload {
  org_name?: string;
  org_cif?: string;
  admin_email?: string;
  admin_nombre?: string;
  admin_apellidos?: string | null;
  // Opcionales: datos fiscales adicionales
  direccion?: string | null;
  cp?: string | null;
  poblacion?: string | null;
  provincia?: string | null;
}

const ALLOWED_ORIGINS = new Set([
  'https://ofisat.vercel.app',
  'http://localhost:5173',
  'http://localhost:4173',
]);

const corsHeaders = (req: Request): Record<string, string> => {
  const origin = req.headers.get('Origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.has(origin) ? origin : 'https://ofisat.vercel.app',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
};

const json = (req: Request, status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'content-type': 'application/json' },
  });

// Slugify: NFD + strip combining marks (U+0300–U+036F, Unicode block
// "Combining Diacritical Marks") + slug-safe charset. Escape Unicode
// explícito para evitar problemas si un editor altera bytes RAW.
const slugify = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
    .slice(0, 50) || 'org';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (req.method !== 'POST') return json(req, 405, { error: 'Method not allowed' });

  // ── 1. Parse + valida payload ───────────────────────────────
  let payload: CreateOrgPayload;
  try {
    payload = (await req.json()) as CreateOrgPayload;
  } catch {
    return json(req, 400, { error: 'Body JSON no válido' });
  }

  const orgName = payload.org_name?.trim();
  const orgCif = payload.org_cif?.trim();
  const adminEmail = payload.admin_email?.trim().toLowerCase();
  const adminNombre = payload.admin_nombre?.trim();
  const adminApellidos = payload.admin_apellidos?.trim() || null;

  if (!orgName || orgName.length < 2) {
    return json(req, 400, { error: 'Nombre de empresa requerido' });
  }
  if (!orgCif || orgCif.length < 1) {
    return json(req, 400, { error: 'CIF requerido' });
  }
  if (!adminEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(adminEmail)) {
    return json(req, 400, { error: 'Email del admin no válido' });
  }
  if (!adminNombre || adminNombre.length < 2) {
    return json(req, 400, { error: 'Nombre del admin requerido' });
  }

  // ── 2. Verifica que el caller es superadmin ─────────────────
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return json(req, 401, { error: 'Falta token de autenticación' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return json(req, 500, { error: 'Función mal configurada (env vars)' });
  }

  // Verifica identidad del caller con su JWT.
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData.user) {
    return json(req, 401, { error: 'Token inválido o expirado' });
  }
  const callerEmail = userData.user.email;

  // Admin client para todo lo demás.
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: superRow } = await admin
    .from('superadmins')
    .select('email')
    .eq('email', callerEmail)
    .maybeSingle();
  if (!superRow) {
    return json(req, 403, { error: 'Solo un superadmin puede crear organizaciones' });
  }

  // ── 3. Reject if email already used by an existing profile ──
  const { data: existingProfile } = await admin
    .from('profiles')
    .select('id, org_id')
    .eq('email', adminEmail)
    .maybeSingle();
  if (existingProfile) {
    return json(req, 409, {
      error: 'El email del admin ya pertenece a una organización existente.',
    });
  }

  // ── 4. Slug único + crear org (retry sobre 23505 unique_violation) ──
  // El bucle resuelve TOCTOU: si dos llamadas concurrentes pasan la
  // verificación de unicidad, la 2ª choca contra el UNIQUE constraint
  // de slug y aquí reintentamos con un sufijo nuevo.
  const baseSlug = slugify(orgName);
  let slug = baseSlug;
  let orgRow: { id: string } | null = null;
  let orgErrLast: { code?: string; message?: string } | null = null;

  for (let attempt = 0; attempt < 6; attempt++) {
    const { data, error } = await admin
      .from('organizations')
      .insert({
        slug,
        name: orgName,
        cif: orgCif,
        direccion: payload.direccion ?? null,
        cp: payload.cp ?? null,
        poblacion: payload.poblacion ?? null,
        provincia: payload.provincia ?? null,
        // plan/trial_ends_at usan los defaults (trial, +14d).
      })
      .select('id')
      .single();
    if (!error && data) {
      orgRow = data as { id: string };
      break;
    }
    orgErrLast = error as { code?: string; message?: string };
    // 23505 = unique_violation (slug colisión)
    if (error?.code !== '23505') break;
    slug = `${baseSlug}-${Math.floor(Math.random() * 9000 + 1000)}`;
  }

  if (!orgRow) {
    return json(req, 500, {
      error: `No se pudo crear la organización: ${orgErrLast?.message ?? 'desconocido'}`,
    });
  }
  const orgId = orgRow.id;

  // ── 6. Invita al admin por email ────────────────────────────
  const siteUrl = Deno.env.get('SITE_URL') ?? 'https://ofisat.vercel.app';
  let adminUserId: string | null = null;

  const { data: inviteData, error: inviteErr } = await admin.auth.admin.inviteUserByEmail(
    adminEmail,
    {
      data: { nombre: adminNombre, apellidos: adminApellidos, role: 'admin', org_id: orgId },
      redirectTo: `${siteUrl}/login`,
    },
  );

  if (inviteErr || !inviteData.user) {
    // Si ya existe en auth.users (pero sin profile — comprobado arriba),
    // lo localizamos POR EMAIL directamente (sin paginar listUsers, que
    // por defecto solo trae 50 y falla en cuanto la BD crece).
    const msg = inviteErr?.message ?? '';
    if (/already (registered|exists)/i.test(msg)) {
      // getUserByEmail vive en supabase-js >= 2.43; usamos `as any` para
      // sobrevivir si el runtime es más viejo (entonces null y caemos a error).
      let found: { id: string } | null = null;
      try {
        const res = await (admin.auth.admin as any).getUserByEmail?.(adminEmail);
        found = res?.data?.user ?? null;
      } catch (e) {
        console.error('[create-org] getUserByEmail crashed:', e);
      }
      if (!found) {
        const rb = await admin.from('organizations').delete().eq('id', orgId);
        if (rb.error) console.error('[create-org] rollback org failed:', rb.error);
        return json(req, 500, {
          error: 'Email ya registrado pero no se pudo localizar el usuario en auth.users',
        });
      }
      adminUserId = found.id;
    } else {
      const rb = await admin.from('organizations').delete().eq('id', orgId);
      if (rb.error) console.error('[create-org] rollback org failed:', rb.error);
      return json(req, 500, { error: `No se pudo invitar al admin: ${msg || 'desconocido'}` });
    }
  } else {
    adminUserId = inviteData.user.id;
  }

  // ── 7. Crea el profile admin ────────────────────────────────
  const { error: profErr } = await admin.from('profiles').insert({
    id: adminUserId,
    org_id: orgId,
    email: adminEmail,
    nombre: adminNombre,
    apellidos: adminApellidos,
    role: 'admin',
  });
  if (profErr) {
    // Rollback en orden inverso: profile (no creado), user invitado, org.
    // Logueamos cada fallo de rollback para que sea inspeccionable en Edge
    // Function logs — silenciar aquí dejaría orphans imposibles de detectar.
    if (adminUserId) {
      try {
        const { error: delUserErr } = await admin.auth.admin.deleteUser(adminUserId);
        if (delUserErr) console.error('[create-org] rollback user failed:', delUserErr);
      } catch (e) {
        console.error('[create-org] rollback user threw:', e);
      }
    }
    const rb = await admin.from('organizations').delete().eq('id', orgId);
    if (rb.error) console.error('[create-org] rollback org failed:', rb.error);
    return json(req, 500, { error: `No se pudo crear el perfil admin: ${profErr.message}` });
  }

  return json(req, 200, {
    ok: true,
    org_id: orgId,
    org_slug: slug,
    admin_user_id: adminUserId,
    message:
      'Organización creada. Se ha enviado al admin un email para fijar su contraseña.',
  });
});
