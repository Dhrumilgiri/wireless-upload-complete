import { useEffect, useState } from 'react';
import { Toaster } from 'react-hot-toast';
import OTACodeUploader from './views/OTACodeUploader';
import AdminDashboard from './views/AdminDashboard';

function App() {
  const [isAdmin, setIsAdmin] = useState(() => window.location.hash === '#/admin');

  useEffect(() => {
    const handleHashChange = () => setIsAdmin(window.location.hash === '#/admin');
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: 'rgba(255, 255, 255, 0.85)',
            backdropFilter: 'blur(20px)',
            color: '#334155',
            border: '1px solid rgba(255, 255, 255, 0.7)',
            borderRadius: '12px',
            fontSize: '14px',
            fontFamily: "'Inter', system-ui, sans-serif",
            padding: '12px 16px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.08)',
          },
          success: {
            iconTheme: {
              primary: '#10b981',
              secondary: '#ffffff',
            },
          },
          error: {
            iconTheme: {
              primary: '#ef4444',
              secondary: '#ffffff',
            },
          },
        }}
      />

      <div className="min-h-screen">
        <main className="px-4 py-6 sm:px-8">
          {!isAdmin && (
            <div className="mx-auto mb-3 flex max-w-[1500px] justify-end">
              <a href="#/admin" className="btn-ghost text-xs">Creator admin</a>
            </div>
          )}
          {isAdmin ? <AdminDashboard /> : <OTACodeUploader />}
        </main>
      </div>
    </>
  );
}

export default App;
