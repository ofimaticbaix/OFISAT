import { useState } from 'react';
import { useAuthStore } from '../store/authStore';
import ProfileHeader from '../modules/perfil/ProfileHeader';
import PersonalDataCard from '../modules/perfil/PersonalDataCard';
import PasswordCard from '../modules/perfil/PasswordCard';
import SessionCard from '../modules/perfil/SessionCard';
import Toast, { type ToastState } from '../modules/perfil/Toast';

const Perfil = () => {
  const profile = useAuthStore((s) => s.profile);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (state: Omit<ToastState, 'id'>) => {
    setToast({ id: Date.now(), ...state });
  };

  if (!profile) {
    return <div className="p-8 text-[var(--color-text-mute)]">Cargando perfil…</div>;
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-8">
      <ProfileHeader profile={profile} />

      <PersonalDataCard
        profile={profile}
        onSuccess={(message) => showToast({ tone: 'success', message })}
        onError={(message) => showToast({ tone: 'error', message })}
      />

      <PasswordCard
        onSuccess={(message) => showToast({ tone: 'success', message })}
        onError={(message) => showToast({ tone: 'error', message })}
      />

      <SessionCard
        profile={profile}
        onError={(message) => showToast({ tone: 'error', message })}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default Perfil;
