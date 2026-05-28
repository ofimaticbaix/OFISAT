import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import Logo from '../components/Logo';

const Login = () => {
  const navigate = useNavigate();
  const signIn = useAuthStore((s) => s.signInWithPassword);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error: signInError } = await signIn(email, password);
    setLoading(false);
    if (signInError) {
      setError(signInError);
      return;
    }
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[var(--color-cream)]">
      {/* Left: hero cálido */}
      <div className="hidden lg:flex flex-col justify-between p-12 warm-gradient relative overflow-hidden">
        <div className="relative z-10">
          <Logo size={36} />
        </div>

        <div className="relative z-10 max-w-md">
          <span className="inline-block text-xs font-bold uppercase tracking-widest text-[var(--color-brand-700)] mb-4 bg-[var(--color-brand-100)] px-3 py-1 rounded-full">
            Plataforma de gestión
          </span>
          <h1 className="text-4xl font-bold text-[var(--color-text)] leading-tight mb-4">
            Gestión profesional<br />
            de servicios técnicos.
          </h1>
          <p className="text-[var(--color-text-soft)] text-lg">
            Avisos, técnicos, planificación y facturación en una única plataforma
            diseñada para empresas de servicios técnicos.
          </p>
        </div>

        <div className="relative z-10 text-sm text-[var(--color-text-soft)]">
          © 2026 OFISAT — Plataforma de gestión para empresas de servicios técnicos.
        </div>

        {/* Blobs decorativos */}
        <div
          className="absolute -right-20 top-1/3 w-96 h-96 rounded-full opacity-40 blur-3xl"
          style={{ background: 'radial-gradient(circle, #fdba74 0%, transparent 70%)' }}
          aria-hidden
        />
        <div
          className="absolute -left-32 -bottom-32 w-80 h-80 rounded-full opacity-30 blur-3xl"
          style={{ background: 'radial-gradient(circle, #fcd34d 0%, transparent 70%)' }}
          aria-hidden
        />
      </div>

      {/* Right: form */}
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="lg:hidden mb-8">
            <Logo size={32} />
          </div>

          <h2 className="text-2xl font-bold mb-1">Iniciar sesión</h2>
          <p className="text-sm text-[var(--color-text-soft)] mb-8">
            Introduce tus credenciales para acceder a la plataforma.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold mb-1.5">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 border-2 border-stone-300 rounded-xl bg-[var(--color-surface)] placeholder:text-[var(--color-text-mute)] text-[var(--color-text)] shadow-sm transition-all hover:border-stone-400 focus:border-[var(--color-brand-500)] focus:outline-none focus:ring-4 focus:ring-[var(--color-brand-100)]"
                placeholder="tu@empresa.com"
                autoComplete="email"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-semibold">Contraseña</label>
                <button
                  type="button"
                  className="text-xs text-[var(--color-brand-700)] font-semibold hover:underline"
                >
                  ¿La has olvidado?
                </button>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 border-2 border-stone-300 rounded-xl bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm transition-all hover:border-stone-400 focus:border-[var(--color-brand-500)] focus:outline-none focus:ring-4 focus:ring-[var(--color-brand-100)]"
                autoComplete="current-password"
              />
            </div>

            {error && (
              <div className="text-sm text-[var(--color-danger)] bg-[var(--color-danger-soft)] border border-red-100 rounded-xl px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 brand-gradient text-white font-semibold py-3 rounded-xl shadow-sm hover:opacity-95 disabled:opacity-50 transition-opacity focus-ring"
            >
              {loading ? 'Entrando…' : (
                <>
                  Entrar
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="text-sm text-[var(--color-text-soft)] mt-6 text-center">
            ¿Necesitas acceso? Contacta con el administrador de tu organización.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
