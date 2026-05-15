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
            Servicio técnico moderno
          </span>
          <h1 className="text-4xl font-bold text-[var(--color-text)] leading-tight mb-4">
            Tu servicio técnico,<br />
            sin formularios de los 90.
          </h1>
          <p className="text-[var(--color-text-soft)] text-lg">
            Avisos, técnicos, dispatch y facturación en un solo sitio. Cálido como una
            charla en la oficina, potente como un ERP.
          </p>
        </div>

        <div className="relative z-10 text-sm text-[var(--color-text-soft)]">
          © 2026 OFISAT · Hecho con cariño en España 🇪🇸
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

          <h2 className="text-2xl font-bold mb-1">¡Hola de nuevo!</h2>
          <p className="text-sm text-[var(--color-text-soft)] mb-8">
            Accede a tu cuenta de OFISAT.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold mb-1.5">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 border border-[var(--color-border)] rounded-xl focus-ring bg-[var(--color-surface)] placeholder:text-[var(--color-text-mute)]"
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
                className="w-full px-4 py-2.5 border border-[var(--color-border)] rounded-xl focus-ring bg-[var(--color-surface)]"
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

          <p className="text-xs text-[var(--color-text-mute)] mt-6 text-center">
            ¿Aún no tienes cuenta?{' '}
            <a className="text-[var(--color-brand-700)] font-semibold hover:underline" href="#">
              Habla con tu administrador
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
