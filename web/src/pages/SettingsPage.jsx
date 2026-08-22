import { Server, Database, Cpu, Clock } from 'lucide-react';

export default function SettingsPage() {
  const config = [
    { label: 'Backend', value: 'Go (net/http + Chi router)', icon: Server },
    { label: 'Cache', value: 'Redis — sliding window rate limiting + redirect cache', icon: Database },
    { label: 'Database', value: 'PostgreSQL — pgx v5 driver, batch analytics inserts', icon: Database },
    { label: 'ID Strategy', value: 'Snowflake (time-ordered, distributed-safe)', icon: Cpu },
    { label: 'Short Codes', value: 'Base62, 7 chars, collision-retried', icon: Clock },
  ];

  const endpoints = [
    { method: 'POST',   path: '/api/v1/links',              desc: 'Create a short link' },
    { method: 'GET',    path: '/api/v1/links',              desc: 'List all links (paginated)' },
    { method: 'GET',    path: '/api/v1/links/:id',          desc: 'Get a link by ID' },
    { method: 'PATCH',  path: '/api/v1/links/:id',          desc: 'Update link (URL, title, active state, expiry)' },
    { method: 'DELETE', path: '/api/v1/links/:id',          desc: 'Delete a link (invalidates cache)' },
    { method: 'GET',    path: '/api/v1/links/:id/analytics',desc: 'Full analytics for a link (?period=7)' },
    { method: 'GET',    path: '/api/v1/links/:id/qr',       desc: 'QR code PNG (?size=256)' },
    { method: 'POST',   path: '/api/v1/domains',            desc: 'Register custom domain' },
    { method: 'GET',    path: '/api/v1/domains',            desc: 'List domains' },
    { method: 'POST',   path: '/api/v1/domains/:id/verify', desc: 'Trigger DNS TXT verification' },
    { method: 'DELETE', path: '/api/v1/domains/:id',        desc: 'Remove domain' },
    { method: 'GET',    path: '/:code',                     desc: 'Redirect (cache-first hot path)' },
    { method: 'GET',    path: '/healthz',                   desc: 'Health check endpoint' },
  ];

  const METHOD_COLORS = {
    GET:    { color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' },
    POST:   { color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
    PATCH:  { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
    DELETE: { color: '#ef4444', bg: 'rgba(239,68,68,0.1)'  },
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--color-foreground)' }}>Settings & API Reference</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--color-foreground-muted)' }}>
          System configuration overview and full API endpoint reference.
        </p>
      </div>

      {/* Stack */}
      <div className="card p-5 space-y-4">
        <h2 className="text-sm font-semibold" style={{ color: 'var(--color-foreground)' }}>Technology Stack</h2>
        <div className="space-y-3">
          {config.map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                style={{ background: 'var(--color-primary-muted)', color: 'var(--color-primary)' }}>
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-medium" style={{ color: 'var(--color-foreground)' }}>{label}</div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--color-foreground-muted)' }}>{value}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* API Reference */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--color-border)' }}>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--color-foreground)' }}>API Endpoints</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-foreground-muted)' }}>
            Base URL: <span className="font-mono">http://localhost:8080</span>
          </p>
        </div>
        <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Method</th>
                <th>Path</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {endpoints.map(({ method, path, desc }) => {
                const { color, bg } = METHOD_COLORS[method] ?? METHOD_COLORS.GET;
                return (
                  <tr key={`${method}${path}`}>
                    <td>
                      <span className="badge" style={{ background: bg, color, border: `1px solid ${color}30` }}>
                        {method}
                      </span>
                    </td>
                    <td>
                      <span className="font-mono text-xs" style={{ color: 'var(--color-foreground)' }}>{path}</span>
                    </td>
                    <td style={{ color: 'var(--color-foreground-muted)' }}>{desc}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
