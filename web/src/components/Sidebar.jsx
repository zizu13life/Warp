import { Link2, BarChart3, Globe, Settings, Zap, ExternalLink } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { cn } from '../lib/utils';

const navItems = [
  { to: '/',         label: 'Links',     icon: Link2 },
  { to: '/analytics',label: 'Analytics', icon: BarChart3 },
  { to: '/domains',  label: 'Domains',   icon: Globe },
  { to: '/settings', label: 'Settings',  icon: Settings },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      {/* Logo */}
      <div className="px-5 py-5 flex items-center gap-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', boxShadow: '0 0 14px rgba(99,102,241,0.4)' }}
        >
          <Zap className="w-4 h-4 text-white" />
        </div>
        <div>
          <div className="font-bold text-sm tracking-tight" style={{ color: 'var(--color-foreground)' }}>
            ShortPulse
          </div>
          <div className="text-xs" style={{ color: 'var(--color-foreground-muted)' }}>
            v1.0 · Self-hosted
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-0.5">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all',
                isActive
                  ? 'bg-[var(--color-primary-muted)] text-[var(--color-primary)]'
                  : 'text-[var(--color-foreground-muted)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-2)]'
              )
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t" style={{ borderColor: 'var(--color-border)' }}>
        <a
          href="http://localhost:8080/healthz"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md transition-colors w-full"
          style={{
            background: 'rgba(16,185,129,0.07)',
            border: '1px solid rgba(16,185,129,0.15)',
            color: 'var(--color-foreground-muted)',
            textDecoration: 'none',
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: '#10b981' }} />
          <span>API healthy</span>
          <ExternalLink className="w-3 h-3 ml-auto opacity-50" />
        </a>
      </div>
    </aside>
  );
}
