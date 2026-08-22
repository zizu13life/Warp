import { Link2, BarChart3, Globe, Settings, Zap, ExternalLink } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { cn } from '../lib/utils';

const navItems = [
  { to: '/',          label: 'Links',     icon: Link2,     shortcut: 'L' },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, shortcut: 'A' },
  { to: '/domains',   label: 'Domains',   icon: Globe,     shortcut: 'D' },
  { to: '/settings',  label: 'Settings',  icon: Settings,  shortcut: 'S' },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      {/* Brand Header */}
      <div
        className="px-4 py-3.5 flex items-center gap-2.5 border-b"
        style={{ borderColor: 'var(--color-border)', height: '48px' }}
      >
        <div
          className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
          style={{
            background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
            boxShadow: '0 0 12px rgba(99, 102, 241, 0.45)',
          }}
        >
          <Zap style={{ width: 13, height: 13, color: '#fff', strokeWidth: 2.25 }} />
        </div>
        <div className="min-w-0">
          <div className="font-bold text-xs tracking-tight" style={{ color: 'var(--color-foreground)' }}>
            Warp Shortener
          </div>
        </div>
      </div>

      {/* Nav Items with Keyboard Hint Tags */}
      <nav className="flex-1 p-2 space-y-0.5">
        {navItems.map(({ to, label, icon: Icon, shortcut }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all group',
                isActive
                  ? 'bg-[var(--color-primary-muted)] text-[var(--color-primary)] font-semibold'
                  : 'text-[var(--color-foreground-muted)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-raised)]'
              )
            }
          >
            <div className="flex items-center gap-2.5">
              <Icon style={{ width: 14, height: 14, strokeWidth: 1.75 }} className="shrink-0" />
              <span>{label}</span>
            </div>
            <span
              className="kbd opacity-0 group-hover:opacity-100 transition-opacity text-[10px] h-4 min-w-4 px-1"
              style={{ fontSize: '10px' }}
            >
              {shortcut}
            </span>
          </NavLink>
        ))}
      </nav>

      {/* Footer Health Pill */}
      <div className="p-2.5 border-t" style={{ borderColor: 'var(--color-border)' }}>
        <a
          href="http://localhost:8080/healthz"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 text-[11px] px-2 py-1.5 rounded-md transition-colors w-full"
          style={{
            background: 'rgba(16, 185, 129, 0.06)',
            border: '1px solid rgba(16, 185, 129, 0.16)',
            color: 'var(--color-foreground-muted)',
            textDecoration: 'none',
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full shrink-0 animate-pulse" style={{ background: '#10b981' }} />
          <span>Engine Online</span>
          <ExternalLink style={{ width: 10, height: 10, strokeWidth: 1.75, marginLeft: 'auto', opacity: 0.5 }} />
        </a>
      </div>
    </aside>
  );
}
