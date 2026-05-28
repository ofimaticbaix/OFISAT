import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import RequireAuth from './components/RequireAuth';
import RequireRole from './components/RequireRole';
import HomeRedirect from './components/HomeRedirect';
import AppLayout from './components/layout/AppLayout';

// Roles utilizados por gates de rutas
const OFFICE_PLUS = ['admin', 'supervisor', 'oficina'] as const;
const SUPERVISOR_PLUS = ['admin', 'supervisor'] as const;
const ADMIN_ONLY = ['admin'] as const;
const TECNICO_ONLY = ['tecnico'] as const;

const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const MiAgenda = lazy(() => import('./pages/MiAgenda'));
const Clientes = lazy(() => import('./pages/Clientes'));
const ClienteDetalle = lazy(() => import('./pages/ClienteDetalle'));
const Maquinas = lazy(() => import('./pages/Maquinas'));
const MaquinaDetalle = lazy(() => import('./pages/MaquinaDetalle'));
const Tecnicos = lazy(() => import('./pages/Tecnicos'));
const Avisos = lazy(() => import('./pages/Avisos'));
const AvisoDetalle = lazy(() => import('./pages/AvisoDetalle'));
const Dispatch = lazy(() => import('./pages/Dispatch'));
const Facturas = lazy(() => import('./pages/Facturas'));
const FacturaDetalle = lazy(() => import('./pages/FacturaDetalle'));
const Configuracion = lazy(() => import('./pages/Configuracion'));
const Perfil = lazy(() => import('./pages/Perfil'));
const AdminOnboarding = lazy(() => import('./pages/AdminOnboarding'));

const App = () => {
  return (
    <BrowserRouter>
      <Suspense
        fallback={
          <div className="min-h-screen grid place-items-center text-[var(--color-text-mute)]">
            Cargando…
          </div>
        }
      >
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<HomeRedirect />} />

              {/* Dashboard: oficina+ (técnicos van a /mi-agenda) */}
              <Route element={<RequireRole roles={OFFICE_PLUS} fallback="redirect" />}>
                <Route path="/dashboard" element={<Dashboard />} />
              </Route>

              {/* Agenda: solo técnicos */}
              <Route element={<RequireRole roles={TECNICO_ONLY} fallback="redirect" />}>
                <Route path="/mi-agenda" element={<MiAgenda />} />
              </Route>

              {/* Clientes y Máquinas: oficina+ */}
              <Route element={<RequireRole roles={OFFICE_PLUS} />}>
                <Route path="/clientes" element={<Clientes />} />
                <Route path="/clientes/:id" element={<ClienteDetalle />} />
                <Route path="/maquinas" element={<Maquinas />} />
                <Route path="/maquinas/:id" element={<MaquinaDetalle />} />
              </Route>

              {/* Equipo: solo supervisores+ */}
              <Route element={<RequireRole roles={SUPERVISOR_PLUS} />}>
                <Route path="/tecnicos" element={<Tecnicos />} />
                <Route path="/dispatch" element={<Dispatch />} />
              </Route>

              {/* Avisos: visibles a todos (RLS scopea por usuario al técnico) */}
              <Route path="/avisos" element={<Avisos />} />
              <Route path="/avisos/:id" element={<AvisoDetalle />} />

              {/* Facturación: oficina+ */}
              <Route element={<RequireRole roles={OFFICE_PLUS} />}>
                <Route path="/facturas" element={<Facturas />} />
                <Route path="/facturas/:id" element={<FacturaDetalle />} />
              </Route>

              {/* Configuración: solo admin */}
              <Route element={<RequireRole roles={ADMIN_ONLY} />}>
                <Route path="/configuracion" element={<Configuracion />} />
              </Route>

              {/* Perfil: todos */}
              <Route path="/perfil" element={<Perfil />} />

              {/* Onboarding interno (superadmins de OFISAT). El gating
                  lo hace la propia página vía useAuthStore().isSuperadmin
                  — más simple que un RequireRole porque no es role-based. */}
              <Route path="/admin/onboarding" element={<AdminOnboarding />} />
            </Route>
          </Route>

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};

export default App;
