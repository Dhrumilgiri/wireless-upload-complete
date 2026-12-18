import { useEffect, useState } from 'react';
import { Toaster } from 'react-hot-toast';
import OTACodeUploader from './views/OTACodeUploader';
import AdminDashboard from './views/AdminDashboard';
import ThemeToggle from './components/ThemeToggle';
import { applyTheme, getInitialTheme, saveTheme } from './theme';

const TOAST_STYLES = {
  light: {
    background: 'rgba(255, 255, 255, 0.85)',
    color: '#334155',
    border: '1px solid rgba(255, 255, 255, 0.7)',
    boxShadow: '0 8px 32px rgba(0,0,0,0.08)',
  },
  dark: {
    background: 'rgba(15, 23, 42, 0.9)',
    color: '#e2e8f0',
    border: '1px solid rgba(148, 163, 184, 0.2)',
    boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
  },
};

function App() {
  const [isAdmin, setIsAdmin] = useState(() => window.location.hash === '#/admin');
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    saveTheme(next);
    setTheme(next);
  };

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
            ...TOAST_STYLES[theme],
            backdropFilter: 'blur(20px)',
            borderRadius: '12px',
            fontSize: '14px',
            fontFamily: "'Inter', system-ui, sans-serif",
            padding: '12px 16px',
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
          <div className="mx-auto mb-3 flex max-w-[1500px] items-center justify-end gap-2">
            {!isAdmin && <a href="#/admin" className="btn-ghost text-xs">Creator admin</a>}
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
          </div>
          {isAdmin ? <AdminDashboard /> : <OTACodeUploader />}
        </main>
      </div>
    </>
  );
}

export default App;
