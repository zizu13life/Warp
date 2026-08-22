import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Sidebar from './components/Sidebar';
import LinksPage    from './pages/LinksPage';
import AnalyticsPage from './pages/AnalyticsPage';
import DomainsPage  from './pages/DomainsPage';
import SettingsPage from './pages/SettingsPage';

const qc = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <div style={{ display: 'flex', minHeight: '100dvh' }}>
          <Sidebar />
          <main
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '32px 40px',
              maxWidth: '960px',
            }}
          >
            <Routes>
              <Route path="/"          element={<LinksPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/domains"   element={<DomainsPage />} />
              <Route path="/settings"  element={<SettingsPage />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
