import { useState } from 'react';
import { Server, Database, Cpu, Clock, Copy, Check, ChevronDown, ChevronUp, Terminal, Code2 } from 'lucide-react';

function CopyButton({ text, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={handleCopy}
      className="btn btn-ghost btn-sm text-[11px] gap-1 px-2 h-6"
      style={{ background: 'var(--color-surface-overlay)', borderColor: 'var(--color-border)' }}
      title={label}
    >
      {copied ? (
        <Check style={{ width: 11, height: 11, strokeWidth: 2.5, color: 'var(--color-success)' }} />
      ) : (
        <Copy style={{ width: 11, height: 11, strokeWidth: 1.75 }} />
      )}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  );
}

const METHOD_STYLES = {
  GET:    { color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.12)',  border: 'rgba(59, 130, 246, 0.28)'  },
  POST:   { color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)',  border: 'rgba(16, 185, 129, 0.28)'  },
  PATCH:  { color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)',  border: 'rgba(245, 158, 11, 0.28)'  },
  DELETE: { color: '#ef4444', bg: 'rgba(239, 68, 68, 0.12)',   border: 'rgba(239, 68, 68, 0.28)'   },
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
        minWidth: '54px',
        textAlign: 'center',
      }}
    >
      {method}
    </span>
  );
}

function ApiEndpointRow({ endpoint }) {
  const [expanded, setExpanded] = useState(false);
  const curlExample = endpoint.method === 'POST' || endpoint.method === 'PATCH'
    ? `curl -X ${endpoint.method} http://localhost:8080${endpoint.path} \\\n  -H "Content-Type: application/json" \\\n  -d '${endpoint.reqBody || "{}"}'`
    : `curl -X ${endpoint.method} http://localhost:8080${endpoint.path}`;

  return (
    <>
      <tr
        onClick={() => setExpanded(!expanded)}
        className="cursor-pointer transition-colors"
        style={{ background: expanded ? 'var(--color-surface-raised)' : undefined }}
      >
        <td style={{ verticalAlign: 'middle', width: 80 }}>
          <MethodBadge method={endpoint.method} />
        </td>
        <td style={{ verticalAlign: 'middle' }}>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-medium" style={{ color: 'var(--color-foreground)' }}>
              {endpoint.path}
            </span>
            <div className="copy-on-hover inline-flex">
              <CopyButton text={endpoint.path} label="Path" />
            </div>
          </div>
        </td>
        <td className="hidden md:table-cell" style={{ color: 'var(--color-foreground-muted)', verticalAlign: 'middle' }}>
          {endpoint.desc}
        </td>
        <td style={{ textAlign: 'right', verticalAlign: 'middle', width: 40 }}>
          {expanded ? (
            <ChevronUp style={{ width: 14, height: 14, strokeWidth: 1.75, color: 'var(--color-foreground-muted)' }} />
          ) : (
            <ChevronDown style={{ width: 14, height: 14, strokeWidth: 1.75, color: 'var(--color-foreground-faint)' }} />
          )}
        </td>
      </tr>

      {/* Inline Interactive Request / Response Explorer */}
      {expanded && (
        <tr style={{ background: 'var(--color-surface-raised)' }}>
          <td colSpan={4} className="p-4 pt-1 pb-4">
            <div
              className="rounded-xl p-4 space-y-3 animate-fadeIn"
              style={{
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.04)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--color-foreground)' }}>
                  <Terminal style={{ width: 13, height: 13, strokeWidth: 2, color: 'var(--color-primary)' }} />
                  cURL Example
                </span>
                <CopyButton text={curlExample} label="Copy cURL" />
              </div>

              <pre
                className="font-mono text-[11px] p-3 rounded-lg overflow-x-auto"
                style={{
                  background: 'var(--color-background)',
                  border: '1px solid var(--color-border-strong)',
                  color: 'var(--color-foreground-muted)',
                }}
              >
                {curlExample}
              </pre>

              {endpoint.responseExample && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--color-foreground)' }}>
                    <Code2 style={{ width: 13, height: 13, strokeWidth: 2, color: 'var(--color-success)' }} />
                    200 OK Response Schema
                  </div>
                  <pre
                    className="font-mono text-[11px] p-3 rounded-lg overflow-x-auto"
                    style={{
                      background: 'var(--color-background)',
                      border: '1px solid var(--color-border-strong)',
                      color: 'var(--color-foreground)',
                    }}
                  >
                    {endpoint.responseExample}
                  </pre>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default function SettingsPage() {
  const config = [
    { label: 'Backend Runtime', value: 'Go 1.22+ (net/http + Chi Router)',                               icon: Server   },
    { label: 'Redis Cache',     value: 'Sliding-Window Rate Limiter & Cache-Aside Redirect Layer',       icon: Database },
    { label: 'PostgreSQL DB',   value: 'pgx v5 driver with connection pooling & batch click inserts',     icon: Database },
    { label: 'Distributed IDs', value: 'Snowflake 64-bit distributed ID generation (pkg/snowflake)',      icon: Cpu      },
    { label: 'Short Code Space', value: 'Base62 7-character tokens (62^7 = 3.52T collision-safe keys)',  icon: Clock    },
  ];

  const endpoints = [
    {
      method: 'POST',
      path: '/api/v1/links',
      desc: 'Create short link with collision retry & validation',
      reqBody: '{\n  "original_url": "https://github.com/google",\n  "custom_slug": "github-team"\n}',
      responseExample: '{\n  "id": "184920491823",\n  "short_code": "github-team",\n  "short_url": "http://localhost:8080/github-team",\n  "original_url": "https://github.com/google",\n  "clicks_count": 0,\n  "is_active": true\n}',
    },
    {
      method: 'GET',
      path: '/api/v1/links',
      desc: 'List paginated links with metrics (?page=1&limit=20)',
      responseExample: '{\n  "data": [...],\n  "total": 42,\n  "page": 1,\n  "limit": 20\n}',
    },
    {
      method: 'GET',
      path: '/api/v1/links/:id',
      desc: 'Retrieve full link details by ID',
    },
    {
      method: 'PATCH',
      path: '/api/v1/links/:id',
      desc: 'Update target destination URL, title, or active state',
      reqBody: '{\n  "title": "Updated Title",\n  "is_active": false\n}',
    },
    {
      method: 'DELETE',
      path: '/api/v1/links/:id',
      desc: 'Delete link and purge Redis cache immediately',
    },
    {
      method: 'GET',
      path: '/api/v1/links/:id/analytics',
      desc: 'Fetch full attribution breakdown & timeseries (?period=7)',
      responseExample: '{\n  "total_clicks": 1420,\n  "unique_visitors": 1180,\n  "timeseries": [...],\n  "top_referrers": [...],\n  "countries": [...],\n  "devices": [...]\n}',
    },
    {
      method: 'GET',
      path: '/api/v1/links/:id/qr',
      desc: 'High-speed PNG QR code generation with 24h cache headers (?size=256)',
    },
    {
      method: 'POST',
      path: '/api/v1/domains',
      desc: 'Register custom domain for branded links',
      reqBody: '{\n  "domain": "links.mycompany.com"\n}',
    },
    {
      method: 'GET',
      path: '/api/v1/domains',
      desc: 'List registered domains & DNS verification tokens',
    },
    {
      method: 'POST',
      path: '/api/v1/domains/:id/verify',
      desc: 'Trigger DNS TXT record challenge verification',
    },
    {
      method: 'DELETE',
      path: '/api/v1/domains/:id',
      desc: 'Remove custom domain and delete associated routing rules',
    },
    {
      method: 'GET',
      path: '/:code',
      desc: 'Hot-path public redirect (<5ms cache-first resolution)',
    },
    {
      method: 'GET',
      path: '/healthz',
      desc: 'Health check probe (Postgres DB + Redis ping)',
      responseExample: '{\n  "status": "healthy",\n  "postgres": "ok",\n  "redis": "ok"\n}',
    },
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--color-foreground)' }}>
          Settings & API Explorer
        </h1>
        <p className="text-xs mt-1" style={{ color: 'var(--color-foreground-muted)' }}>
          System architecture parameters and interactive REST API endpoint documentation.
        </p>
      </div>

      {/* Technology Stack — Compact Secondary Card */}
      <div className="card p-4">
        <h2
          className="text-[11px] font-semibold uppercase tracking-widest mb-3"
          style={{ color: 'var(--color-foreground-muted)', letterSpacing: '0.08em' }}
        >
          Infrastructure & Engine Stack
        </h2>
        <div className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
          {config.map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
              <Icon style={{ width: 14, height: 14, strokeWidth: 1.75, color: 'var(--color-foreground-muted)', flexShrink: 0 }} />
              <span className="text-xs font-semibold w-36 shrink-0" style={{ color: 'var(--color-foreground)' }}>
                {label}
              </span>
              <span className="text-xs" style={{ color: 'var(--color-foreground-muted)' }}>{value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* API Endpoints Explorer — Prominent Primary Reference Table */}
      <div className="card overflow-hidden">
        <div
          className="px-4 py-3 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface-raised)' }}
        >
          <div>
            <h2 className="text-sm font-bold" style={{ color: 'var(--color-foreground)' }}>
              Interactive API Reference
            </h2>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--color-foreground-muted)' }}>
              Base URL: <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--color-surface)] border border-[var(--color-border-strong)] text-[var(--color-foreground)]">http://localhost:8080</span> — Click any endpoint to view cURL & schemas.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="badge badge-success">Live Engine</span>
          </div>
        </div>

        <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
          <table>
            <thead>
              <tr>
                <th style={{ width: 80 }}>Method</th>
                <th>Endpoint Path</th>
                <th className="hidden md:table-cell">Description</th>
                <th style={{ width: 40 }}></th>
              </tr>
            </thead>
            <tbody>
              {endpoints.map((endpoint) => (
                <ApiEndpointRow key={`${endpoint.method}${endpoint.path}`} endpoint={endpoint} />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
