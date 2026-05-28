import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Copy,
  Loader2,
  Rocket,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { supabase } from '../lib/supabase';

// ── Schema ──────────────────────────────────────────────────

const optional = z.string().trim().optional().or(z.literal(''));

const schema = z.object({
  org_name: z.string().trim().min(2, 'Nombre de empresa requerido').max(160),
  org_cif: z.string().trim().min(1, 'CIF requerido').max(40),
  admin_email: z.string().trim().toLowerCase().email('Email no válido'),
  admin_nombre: z.string().trim().min(2, 'Nombre requerido'),
  admin_apellidos: optional,
  direccion: optional,
  cp: optional,
  poblacion: optional,
  provincia: optional,
});

type FormValues = z.infer<typeof schema>;

interface CreateOrgResponse {
  ok: boolean;
  org_id?: string;
  org_slug?: string;
  admin_user_id?: string;
  message?: string;
  error?: string;
}

// ── Página ──────────────────────────────────────────────────

const AdminOnboarding = () => {
  const isSuperadmin = useAuthStore((s) => s.isSuperadmin);
  const initialized = useAuthStore((s) => s.initialized);

  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<CreateOrgResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: {
      org_name: '',
      org_cif: '',
      admin_email: '',
      admin_nombre: '',
      admin_apellidos: '',
      direccion: '',
      cp: '',
      poblacion: '',
      provincia: '',
    },
  });

  // Mientras inicializa auth, mostrar spinner mínimo
  if (!initialized) {
    return <div className="p-8 text-[var(--color-text-mute)]">Cargando…</div>;
  }
  if (!isSuperadmin) {
    return <Navigate to="/dashboard" replace />;
  }

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);
    setError(null);
    setDone(null);
    try {
      const empty = (v?: string) => (!v || v.trim().length === 0 ? null : v.trim());
      const { data, error: invokeErr } = await supabase.functions.invoke<CreateOrgResponse>(
        'create-org',
        {
          body: {
            org_name: values.org_name.trim(),
            org_cif: values.org_cif.trim(),
            admin_email: values.admin_email.trim().toLowerCase(),
            admin_nombre: values.admin_nombre.trim(),
            admin_apellidos: empty(values.admin_apellidos),
            direccion: empty(values.direccion),
            cp: empty(values.cp),
            poblacion: empty(values.poblacion),
            provincia: empty(values.provincia),
          },
        },
      );
      if (invokeErr) {
        // FunctionsHttpError.context es el Response real — hay que await .json()
        // para acceder al body. invokeErr.message es genérico ("Edge Function
        // returned a non-2xx status code"), no útil para el usuario.
        const ctx = (invokeErr as { context?: Response }).context;
        let serverMsg: string | null = null;
        if (ctx && typeof ctx.json === 'function') {
          try {
            const parsed = (await ctx.clone().json()) as { error?: string };
            serverMsg = parsed?.error ?? null;
          } catch {
            // ignora si no es JSON parseable
          }
        }
        throw new Error(serverMsg ?? invokeErr.message ?? 'Error desconocido');
      }
      if (!data?.ok) {
        throw new Error(data?.error ?? 'No se pudo crear la organización');
      }
      setDone(data);
      reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error desconocido');
    } finally {
      setSubmitting(false);
    }
  });

  const copySlug = async () => {
    if (!done?.org_slug) return;
    try {
      await navigator.clipboard.writeText(done.org_slug);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  // ── Pantalla éxito ─────────────────────────────────────────
  if (done) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-text-soft)] hover:text-[var(--color-text)]"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver al inicio
        </Link>
        <section className="card p-8 text-center space-y-5">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-[var(--color-success-soft)] text-[var(--color-success)] grid place-items-center">
            <CheckCircle2 className="w-8 h-8" strokeWidth={2.25} />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Organización creada</h1>
            <p className="text-[var(--color-text-soft)] mt-1.5 max-w-md mx-auto">
              {done.message}
            </p>
          </div>
          {done.org_slug && (
            <div className="card-soft p-4 max-w-md mx-auto flex items-center gap-3">
              <div className="text-xs uppercase tracking-wider font-semibold text-[var(--color-text-mute)] shrink-0">
                Slug
              </div>
              <div className="font-mono text-sm flex-1 truncate text-[var(--color-text)]">
                {done.org_slug}
              </div>
              <button
                type="button"
                onClick={copySlug}
                className="text-xs font-semibold text-[var(--color-brand-700)] hover:underline focus-ring rounded inline-flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? 'Copiado' : 'Copiar'}
              </button>
            </div>
          )}
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDone(null)}
              className="brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 focus-ring"
            >
              Crear otra organización
            </button>
            <Link
              to="/dashboard"
              className="px-5 py-2.5 rounded-xl border border-[var(--color-border-2)] font-semibold text-sm hover:bg-[var(--color-cream-2)] focus-ring"
            >
              Volver al inicio
            </Link>
          </div>
        </section>
      </div>
    );
  }

  // ── Formulario ─────────────────────────────────────────────
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-text-soft)] hover:text-[var(--color-text)]"
      >
        <ArrowLeft className="w-4 h-4" />
        Volver al inicio
      </Link>

      <header className="relative overflow-hidden rounded-2xl warm-gradient border border-[var(--color-border)] p-6 md:p-7">
        <div className="relative z-10 flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center shrink-0">
            <Rocket className="w-6 h-6" strokeWidth={2.25} />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-[var(--color-text)]">
              Onboarding de nuevo cliente
            </h1>
            <p className="text-sm text-[var(--color-text-soft)] mt-1 max-w-xl">
              Crea una organización y envía la invitación al primer admin. Solo visible para superadmins de OFISAT.
            </p>
          </div>
        </div>
        <div
          className="absolute -right-12 -top-12 w-56 h-56 rounded-full opacity-30 blur-3xl"
          style={{ background: 'radial-gradient(circle, #fdba74 0%, transparent 70%)' }}
          aria-hidden
        />
      </header>

      {error && (
        <div className="card p-4 bg-[var(--color-danger-soft)] text-[var(--color-danger)] text-sm">
          {error}
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-6">
        {/* Identidad de la empresa */}
        <section className="card p-6 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[var(--color-border)]">
            <Building2 className="w-4 h-4 text-[var(--color-text-mute)]" />
            <h2 className="text-xs uppercase tracking-wider font-bold text-[var(--color-text-mute)]">
              Empresa
            </h2>
          </div>
          <Field label="Razón social" error={errors.org_name?.message} required>
            <input
              type="text"
              autoComplete="organization"
              className={inputCls(!!errors.org_name)}
              placeholder="Servicios Técnicos Pérez S.L."
              disabled={submitting}
              {...register('org_name')}
            />
          </Field>
          <Field label="CIF / NIF" error={errors.org_cif?.message} required>
            <input
              type="text"
              className={inputCls(!!errors.org_cif)}
              placeholder="B12345678"
              disabled={submitting}
              {...register('org_cif')}
            />
          </Field>
          <details className="border-t border-[var(--color-border)] pt-3">
            <summary className="text-xs font-semibold cursor-pointer text-[var(--color-text-soft)]">
              Dirección fiscal (opcional, el admin puede rellenarla luego)
            </summary>
            <div className="mt-3 space-y-3">
              <Field label="Dirección" error={errors.direccion?.message}>
                <input
                  type="text"
                  className={inputCls(!!errors.direccion)}
                  placeholder="Calle, número, piso…"
                  disabled={submitting}
                  {...register('direccion')}
                />
              </Field>
              <div className="grid sm:grid-cols-3 gap-3">
                <Field label="Código postal" error={errors.cp?.message}>
                  <input
                    type="text"
                    inputMode="numeric"
                    className={inputCls(!!errors.cp)}
                    placeholder="08001"
                    disabled={submitting}
                    {...register('cp')}
                  />
                </Field>
                <Field label="Población" error={errors.poblacion?.message}>
                  <input
                    type="text"
                    className={inputCls(!!errors.poblacion)}
                    disabled={submitting}
                    {...register('poblacion')}
                  />
                </Field>
                <Field label="Provincia" error={errors.provincia?.message}>
                  <input
                    type="text"
                    className={inputCls(!!errors.provincia)}
                    disabled={submitting}
                    {...register('provincia')}
                  />
                </Field>
              </div>
            </div>
          </details>
        </section>

        {/* Primer admin de la org */}
        <section className="card p-6 space-y-4">
          <div className="pb-2 border-b border-[var(--color-border)]">
            <h2 className="text-xs uppercase tracking-wider font-bold text-[var(--color-text-mute)]">
              Primer administrador
            </h2>
            <p className="text-xs text-[var(--color-text-mute)] mt-1 normal-case font-normal">
              Recibirá un email para fijar su contraseña.
            </p>
          </div>
          <Field label="Email" error={errors.admin_email?.message} required>
            <input
              type="email"
              autoComplete="email"
              className={inputCls(!!errors.admin_email)}
              placeholder="admin@empresa.com"
              disabled={submitting}
              {...register('admin_email')}
            />
          </Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Nombre" error={errors.admin_nombre?.message} required>
              <input
                type="text"
                autoComplete="given-name"
                className={inputCls(!!errors.admin_nombre)}
                disabled={submitting}
                {...register('admin_nombre')}
              />
            </Field>
            <Field label="Apellidos" error={errors.admin_apellidos?.message}>
              <input
                type="text"
                autoComplete="family-name"
                className={inputCls(!!errors.admin_apellidos)}
                disabled={submitting}
                {...register('admin_apellidos')}
              />
            </Field>
          </div>
        </section>

        <div className="flex items-center justify-end gap-2">
          <Link
            to="/dashboard"
            className="px-4 py-2 rounded-xl text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring"
          >
            Cancelar
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Rocket className="w-4 h-4" strokeWidth={2.5} />
            )}
            {submitting ? 'Creando…' : 'Crear organización'}
          </button>
        </div>
      </form>
    </div>
  );
};

// ── Helpers UI ──────────────────────────────────────────────

interface FieldProps {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}

const Field = ({ label, error, required, children }: FieldProps) => (
  <label className="block">
    <span className="block text-sm font-semibold mb-1.5">
      {label}
      {required ? <span className="text-[var(--color-danger)] ml-0.5">*</span> : null}
    </span>
    {children}
    {error ? (
      <span className="block text-xs text-[var(--color-danger)] mt-1">{error}</span>
    ) : null}
  </label>
);

const baseInput =
  'w-full px-4 py-3 border-2 rounded-xl bg-[var(--color-surface)] placeholder:text-[var(--color-text-mute)] text-[var(--color-text)] shadow-sm transition-all hover:border-stone-400 focus:outline-none focus:ring-4 focus:ring-[var(--color-brand-100)] disabled:opacity-60';

const inputCls = (hasError: boolean): string =>
  `${baseInput} ${
    hasError
      ? 'border-[var(--color-danger)] focus:border-[var(--color-danger)]'
      : 'border-stone-300 focus:border-[var(--color-brand-500)]'
  }`;

export default AdminOnboarding;
