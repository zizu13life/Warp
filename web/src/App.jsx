import { useDeployment } from './lib/deployment';
import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Sidebar from './components/Sidebar';
import TopHeader from './components/TopHeader';
import CommandPalette from './components/CommandPalette';
import LinksPage    from './pages/LinksPage';
import AnalyticsPage from './pages/AnalyticsPage';
import DomainsPage  from './pages/DomainsPage';
import SettingsPage from './pages/SettingsPage';
import UnlockPage   from './pages/UnlockPage';

const qc = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function MainLayout() {
  const deployment = useDeployment();
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div style={{ display: 'flex', minHeight: '100dvh', backgroundColor: 'var(--color-background)' }}>
      <Sidebar />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <TopHeader onOpenPalette={() => setIsPaletteOpen(true)} />
        <main
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '24px 32px',
            width: '100%',
            minWidth: 0,
          }}
        >
          <Routes>
            <Route path="/"          element={<LinksPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            {deployment?.custom_domains && <Route path="/domains" element={<DomainsPage />} />}
            <Route path="/settings"  element={<SettingsPage />} />
          </Routes>
        </main>
      </div>

      <CommandPalette
        isOpen={isPaletteOpen}
        onClose={() => setIsPaletteOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Routes>
          {/* Standalone unlock page — no sidebar/header */}
          <Route path="/unlock/:code" element={<UnlockPage />} />
          {/* Main dashboard layout */}
          <Route path="/*" element={<MainLayout />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
