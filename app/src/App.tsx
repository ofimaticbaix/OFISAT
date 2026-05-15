import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import RequireAuth from './components/RequireAuth';
import AppLayout from './components/layout/AppLayout';
import Placeholder from './pages/Placeholder';

const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));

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
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route
                path="/avisos"
                element={<Placeholder title="Avisos" description="Órdenes de trabajo" semana="semanas 4-5" />}
              />
              <Route
                path="/dispatch"
                element={<Placeholder title="Dispatch" description="Asignación drag-drop" semana="semana 6" />}
              />
              <Route
                path="/clientes"
                element={<Placeholder title="Clientes" description="Gestión de clientes" semana="semana 2" />}
              />
              <Route
                path="/tecnicos"
                element={<Placeholder title="Técnicos" description="Equipo y usuarios" semana="semana 3" />}
              />
              <Route
                path="/facturas"
                element={<Placeholder title="Facturas" description="Facturación básica" semana="semana 8" />}
              />
              <Route
                path="/configuracion"
                element={<Placeholder title="Configuración" description="Series, IVA, datos org" semana="post-MVP" />}
              />
              <Route path="/perfil" element={<Placeholder title="Mi perfil" />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};

export default App;
