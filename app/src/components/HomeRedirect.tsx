import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

const HomeRedirect = () => {
  const role = useAuthStore((s) => s.profile?.role);
  if (role === 'tecnico') return <Navigate to="/mi-agenda" replace />;
  return <Navigate to="/dashboard" replace />;
};

export default HomeRedirect;
