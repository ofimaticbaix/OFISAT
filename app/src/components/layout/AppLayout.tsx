import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import MobileHeader from './MobileHeader';
import MobileBottomNav from './MobileBottomNav';

const AppLayout = () => {
  return (
    <div className="min-h-screen flex bg-[var(--color-cream)]">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <MobileHeader />
        <main className="flex-1 px-4 md:px-8 lg:px-10 py-6 md:py-8 pb-24 md:pb-8 overflow-x-hidden">
          <div className="max-w-7xl mx-auto fade-in">
            <Outlet />
          </div>
        </main>
        <MobileBottomNav />
      </div>
    </div>
  );
};

export default AppLayout;
