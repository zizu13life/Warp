import { useState } from 'react';
import { Server, Database, Cpu, Clock, Copy, Check } from 'lucide-react';

// Fix 5: Copy-to-clipboard on each path row
function CopyPath({ path }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(path);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={handleCopy}
      className="copy-on-hover ml-2 inline-flex items-center justify-center w-5 h-5 rounded"
      style={{ color: copied ? 'var(--color-success)' : 'var(--color-foreground-muted)', background: 'var(--color-surface-3)' }}
      title="Copy path"
    >
      {copied
        ? <Check style={{ width: 10, height: 10, strokeWidth: 2.5 }} />
        : <Copy style={{ width: 10, height: 10, strokeWidth: 2 }} />
      }
    </button>
  );
}

// Fix 5: METHOD badges — stronger visual distinction using filled backgrounds
// Dub/Vercel pattern: solid coloured pill, monospace, tight padding
const METHOD_STYLES = {
  GET:    { color: '#3b82f6', bg: 'rgba(59,130,246,0.14)',  border: 'rgba(59,130,246,0.25)'  },
  POST:   { color: '#10b981', bg: 'rgba(16,185,129,0.14)',  border: 'rgba(16,185,129,0.25)'  },
  PATCH:  { color: '#f59e0b', bg: 'rgba(245,158,11,0.14)',  border: 'rgba(245,158,11,0.25)'  },
  DELETE: { color: '#ef4444', bg: 'rgba(239,68,68,0.14)',   border: 'rgba(239,68,68,0.25)'   },
};

function MethodBadge({ method }) {
  const s = METHOD_STYLES[method] ?? METHOD_STYLES.GET;
  return (
    <span
      style={{
        display: 'inline-block',
        fontFamily: 'var(--font-mono)',
        fontSize: '0.6875rem',
        fontWeight: 700,
        letterSpacing: '0.04em',
        padding: '2px 7px',
        borderRadius: '5px',
        background: s.bg,
        color: s.color,
        border: `1px solid ${s.border}`,
        minWidth: '52px',
        textAlign: 'center',
      }}
    >
      {method}
    </span>
  );
}

export default function SettingsPage() {
  const config = [
    { label: 'Backend',      value: 'Go (net/http + Chi router)',                              icon: Server   },
    { label: 'Cache',        value: 'Redis — sliding-window rate limiting + redirect cache',    icon: Database },
    { label: 'Database',     value: 'PostgreSQL — pgx v5 driver, batch analytics inserts',     icon: Database },
    { label: 'ID Strategy',  value: 'Snowflake (time-ordered, distributed-safe)',              icon: Cpu      },
    { label: 'Short Codes',  value: 'Base62, 7 chars, collision-retried up to 3 times',       icon: Clock    },
  ];

  const endpoints = [
    { method: 'POST',   path: '/api/v1/links',               desc: 'Create a short link' },
    { method: 'GET',    path: '/api/v1/links',               desc: 'List all links (paginated)' },
    { method: 'GET',    path: '/api/v1/links/:id',           desc: 'Get a link by ID' },
    { method: 'PATCH',  path: '/api/v1/links/:id',           desc: 'Update link (URL, title, active, expiry)' },
    { method: 'DELETE', path: '/api/v1/links/:id',           desc: 'Delete a link (invalidates cache)' },
    { method: 'GET',    path: '/api/v1/links/:id/analytics', desc: 'Full analytics (?period=7)' },
    { method: 'GET',    path: '/api/v1/links/:id/qr',        desc: 'QR code PNG (?size=256)' },
    { method: 'POST',   path: '/api/v1/domains',             desc: 'Register a custom domain' },
    { method: 'GET',    path: '/api/v1/domains',             desc: 'List all domains' },
    { method: 'POST',   path: '/api/v1/domains/:id/verify',  desc: 'Trigger DNS TXT verification' },
    { method: 'DELETE', path: '/api/v1/domains/:id',         desc: 'Remove a domain' },
    { method: 'GET',    path: '/:code',                      desc: 'Redirect — cache-first hot path' },
    { method: 'GET',    path: '/healthz',                    desc: 'Health check endpoint' },
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--color-foreground)' }}>Settings & API Reference</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--color-foreground-muted)' }}>
          System configuration overview and full API endpoint reference.
        </p>
      </div>

      {/* Fix 5: Tech stack card is intentionally secondary — smaller heading, compact layout */}
      <div className="card p-5">
        <h2
          className="text-xs font-semibold uppercase tracking-widest mb-4"
          style={{ color: 'var(--color-foreground-muted)', letterSpacing: '0.08em' }}
        >
          Technology Stack
        </h2>
        <div className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
          {config.map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
              <Icon
                style={{ width: 14, height: 14, color: 'var(--color-foreground-muted)', strokeWidth: 1.75, flexShrink: 0 }}
              />
              <span className="text-xs font-medium w-24 shrink-0" style={{ color: 'var(--color-foreground)' }}>
                {label}
              </span>
              <span className="text-xs" style={{ color: 'var(--color-foreground-muted)' }}>{value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Fix 5: API Endpoints table is primary — larger heading, base URL prominent, copy-on-path */}
      <div className="card overflow-hidden">
        <div
          className="px-5 py-4 border-b flex items-start justify-between"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <div>
            <h2 className="text-base font-semibold" style={{ color: 'var(--color-foreground)' }}>
              API Endpoints
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--color-foreground-muted)' }}>
              Base URL:{' '}
              <span
                className="font-mono"
                style={{ color: 'var(--color-foreground)', background: 'var(--color-surface-3)', padding: '1px 5px', borderRadius: 4, border: '1px solid var(--color-border-strong)' }}
              >
                http://localhost:8080
              </span>
              {' '}— hover any row to copy the path.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs shrink-0 mt-0.5">
            <span className="badge badge-success">Live</span>
          </div>
        </div>

        <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
          <table>
            <thead>
              <tr>
                <th style={{ width: 70 }}>Method</th>
                <th>Path</th>
                <th className="hidden sm:table-cell">Description</th>
              </tr>
            </thead>
            <tbody>
              {endpoints.map(({ method, path, desc }) => (
                <tr key={`${method}${path}`} className="group/row">
                  <td style={{ verticalAlign: 'middle' }}>
                    <MethodBadge method={method} />
                  </td>
                  <td style={{ verticalAlign: 'middle' }}>
                    <span className="flex items-center">
                      <span
                        className="font-mono text-xs"
                        style={{ color: 'var(--color-foreground)' }}
                      >
                        {path}
                      </span>
                      <CopyPath path={path} />
                    </span>
                  </td>
                  <td className="hidden sm:table-cell" style={{ color: 'var(--color-foreground-muted)', verticalAlign: 'middle' }}>
                    {desc}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
