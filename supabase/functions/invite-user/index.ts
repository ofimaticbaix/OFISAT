// ─────────────────────────────────────────────────────────────
// Edge Function: invite-user
//
// Invita a un miembro nuevo a la organización del que llama:
//   1) verifica que el JWT del caller es válido y su perfil tiene
//      rol = 'admin' (RLS no protege auth.admin.inviteUserByEmail
//      porque eso usa el service role).
//   2) llama auth.admin.inviteUserByEmail() → Supabase envía el
//      magic-link de invitación al email.
//   3) crea la fila en profiles vinculada al org del invitador,
//      con el role y nombre que ha indicado.
//
// Variables de entorno auto-inyectadas por Supabase:
//   - SUPABASE_URL
//   - SUPABASE_ANON_KEY          (para validar JWT del caller)
//   - SUPABASE_SERVICE_ROLE_KEY  (para auth.admin + insert profile)
//
// Deploy:
//   supabase functions deploy invite-user --project-ref vlnrgwelsjfemiamdatn
// ─────────────────────────────────────────────────────────────

// deno-lint-ignore-file no-explicit-any
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';
import { handlePreflight, json as jsonShared, makeLogger } from '../_shared/cors.ts';

interface InvitePayload {
  email?: string;
  nombre?: string;
  apellidos?: string | null;
  role?: 'admin' | 'supervisor' | 'oficina' | 'tecnico';
}

const ALLOWED_ROLES = ['admin', 'supervisor', 'oficina', 'tecnico'] as const;
const FUNCTION_NAME = 'invite-user';

Deno.serve(async (req: Request) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;

  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
  const log = makeLogger(FUNCTION_NAME, requestId);
  // Wrapper local para preservar el shape `json(status, body)` que usa
  // el cuerpo de la función. (create-org usa `jsonShared(req, status, body)`
  // directamente — divergencia menor, eliminar al unificar funciones.)
  const json = (status: number, body: unknown): Response =>
    jsonShared(req, status, body);

  if (req.method !== 'POST') {
    return json(405, { error: 'Method not allowed' });
  }

  // ── 1. Parse + validate payload ──────────────────────────────
  let payload: InvitePayload;
  try {
    payload = (await req.json()) as InvitePayload;
  } catch {
    return json(400, { error: 'Body JSON no válido' });
  }

  const email = payload.email?.trim().toLowerCase();
  const nombre = payload.nombre?.trim();
  const apellidos = payload.apellidos?.trim() || null;
  const role = payload.role;

  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return json(400, { error: 'Email no válido' });
  }
  if (!nombre || nombre.length < 2) {
    return json(400, { error: 'Nombre requerido (mín. 2 caracteres)' });
  }
  if (!role || !ALLOWED_ROLES.includes(role)) {
    return json(400, { error: 'Rol no válido' });
  }

  // ── 2. Verify caller is admin of an org ─────────────────────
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

  // Cliente con el JWT del caller — para validar identidad.
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData.user) {
    return json(401, { error: 'Token inválido o expirado' });
  }
  const callerId = userData.user.id;

  // Cliente admin con service role — para todo lo demás.
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: callerProfile, error: profileErr } = await admin
    .from('profiles')
    .select('id, org_id, role')
    .eq('id', callerId)
    .single();

  if (profileErr || !callerProfile) {
    return json(403, { error: 'Perfil del usuario no encontrado' });
  }
  if (callerProfile.role !== 'admin') {
    return json(403, { error: 'Solo un administrador puede invitar miembros' });
  }
  const orgId = callerProfile.org_id as string;

  // ── 3. Reject if email already exists in this org ──────────
  const { data: existingProfile } = await admin
    .from('profiles')
    .select('id')
    .eq('email', email)
    .eq('org_id', orgId)
    .maybeSingle();
  if (existingProfile) {
    return json(409, { error: 'Ya existe un miembro con este email en tu organización' });
  }

  // ── 4. Send Supabase magic-link invitation ─────────────────
  const siteUrl = Deno.env.get('SITE_URL') ?? 'https://ofisat.vercel.app';
  const { data: inviteData, error: inviteErr } = await admin.auth.admin.inviteUserByEmail(
    email,
    {
      data: { nombre, apellidos, role, org_id: orgId },
      redirectTo: `${siteUrl}/login`,
    },
  );

  if (inviteErr || !inviteData.user) {
    // Si el usuario ya existe en auth.users (otra org), no podemos
    // re-invitar pero sí podemos crear su profile en NUESTRA org.
    // Solo si el error es claramente "user already exists".
    const msg = inviteErr?.message ?? '';
    if (!/already (registered|exists)/i.test(msg)) {
      return json(500, { error: `No se pudo enviar invitación: ${msg || 'error desconocido'}` });
    }
    // getUserByEmail (supabase-js >= 2.43) evita paginar listUsers.
    let existing: { id: string } | null = null;
    try {
      const res = await (admin.auth.admin as any).getUserByEmail?.(email);
      existing = res?.data?.user ?? null;
    } catch (e) {
      log.error('getUserByEmail crashed', { err: String(e) });
    }
    if (!existing) {
      return json(500, { error: 'No se pudo localizar el usuario existente' });
    }
    // Crear profile sin re-invitar
    const { error: profErr } = await admin.from('profiles').insert({
      id: existing.id,
      org_id: orgId,
      email,
      nombre,
      apellidos,
      role,
    });
    if (profErr) {
      return json(500, { error: `No se pudo crear el perfil: ${profErr.message}` });
    }
    return json(
      200,
      {
        ok: true,
        reinvited: false,
        message: 'El usuario ya tenía cuenta — se ha añadido a tu organización.',
      },
    );
  }

  // ── 5. Create profile linked to org ────────────────────────
  const { error: profErr } = await admin.from('profiles').insert({
    id: inviteData.user.id,
    org_id: orgId,
    email,
    nombre,
    apellidos,
    role,
  });
  if (profErr) {
    // Rollback con log: si el delete falla también, el user queda
    // orphan en auth.users — al menos lo dejamos rastreable en logs.
    try {
      const { error: delErr } = await admin.auth.admin.deleteUser(inviteData.user.id);
      if (delErr) log.error('rollback deleteUser failed', { delErr: delErr.message });
    } catch (e) {
      log.error('rollback deleteUser threw', { err: String(e) });
    }
    return json(500, { error: `No se pudo crear el perfil: ${profErr.message}` });
  }

  return json(200, {
    ok: true,
    reinvited: true,
    user_id: inviteData.user.id,
    message: 'Invitación enviada. Revisa el email para completar el registro.',
  });
});
