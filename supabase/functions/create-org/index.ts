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

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'content-type': 'application/json' },
  });

const slugify = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
    .slice(0, 50) || 'org';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

  // ── 1. Parse + valida payload ───────────────────────────────
  let payload: CreateOrgPayload;
  try {
    payload = (await req.json()) as CreateOrgPayload;
  } catch {
    return json(400, { error: 'Body JSON no válido' });
  }

  const orgName = payload.org_name?.trim();
  const orgCif = payload.org_cif?.trim();
  const adminEmail = payload.admin_email?.trim().toLowerCase();
  const adminNombre = payload.admin_nombre?.trim();
  const adminApellidos = payload.admin_apellidos?.trim() || null;

  if (!orgName || orgName.length < 2) {
    return json(400, { error: 'Nombre de empresa requerido' });
  }
  if (!orgCif || orgCif.length < 1) {
    return json(400, { error: 'CIF requerido' });
  }
  if (!adminEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(adminEmail)) {
    return json(400, { error: 'Email del admin no válido' });
  }
  if (!adminNombre || adminNombre.length < 2) {
    return json(400, { error: 'Nombre del admin requerido' });
  }

  // ── 2. Verifica que el caller es superadmin ─────────────────
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return json(401, { error: 'Falta token de autenticación' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return json(500, { error: 'Función mal configurada (env vars)' });
  }

  // Verifica identidad del caller con su JWT.
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData.user) {
    return json(401, { error: 'Token inválido o expirado' });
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
    return json(403, { error: 'Solo un superadmin puede crear organizaciones' });
  }

  // ── 3. Reject if email already used by an existing profile ──
  const { data: existingProfile } = await admin
    .from('profiles')
    .select('id, org_id')
    .eq('email', adminEmail)
    .maybeSingle();
  if (existingProfile) {
    return json(409, {
      error: 'El email del admin ya pertenece a una organización existente.',
    });
  }

  // ── 4. Slug único para la org ────────────────────────────────
  const baseSlug = slugify(orgName);
  let slug = baseSlug;
  for (let i = 0; i < 30; i++) {
    const { data: clash } = await admin
      .from('organizations')
      .select('id')
      .eq('slug', slug)
      .maybeSingle();
    if (!clash) break;
    slug = `${baseSlug}-${Math.floor(Math.random() * 9000 + 1000)}`;
  }

  // ── 5. Crea la organización ──────────────────────────────────
  const { data: orgRow, error: orgErr } = await admin
    .from('organizations')
    .insert({
      slug,
      name: orgName,
      cif: orgCif,
      direccion: payload.direccion ?? null,
      cp: payload.cp ?? null,
      poblacion: payload.poblacion ?? null,
      provincia: payload.provincia ?? null,
      // plan/trial_ends_at quedan con sus defaults (trial, +14d).
    })
    .select()
    .single();
  if (orgErr || !orgRow) {
    return json(500, { error: `No se pudo crear la organización: ${orgErr?.message ?? 'desconocido'}` });
  }
  const orgId = orgRow.id as string;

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
    // lo localizamos.
    const msg = inviteErr?.message ?? '';
    if (/already (registered|exists)/i.test(msg)) {
      const { data: userList } = await admin.auth.admin.listUsers();
      const found = userList?.users.find((u: any) => u.email === adminEmail);
      if (!found) {
        // Rollback org y abortar
        await admin.from('organizations').delete().eq('id', orgId);
        return json(500, { error: 'Email ya registrado pero no se pudo localizar el user' });
      }
      adminUserId = found.id;
    } else {
      // Rollback org
      await admin.from('organizations').delete().eq('id', orgId);
      return json(500, { error: `No se pudo invitar al admin: ${msg || 'desconocido'}` });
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
    // Rollback: borrar user y org
    if (adminUserId) await admin.auth.admin.deleteUser(adminUserId).catch(() => {});
    await admin.from('organizations').delete().eq('id', orgId);
    return json(500, { error: `No se pudo crear el perfil admin: ${profErr.message}` });
  }

  return json(200, {
    ok: true,
    org_id: orgId,
    org_slug: slug,
    admin_user_id: adminUserId,
    message:
      'Organización creada. Se ha enviado al admin un email para fijar su contraseña.',
  });
});
