import { useMutation, useQuery } from '@tanstack/react-query';
import { getCurrentUser, signOut } from '../lib/api';
import { useDeployment } from '../lib/deployment';
import { useLocation } from 'react-router-dom';
import { Search, ChevronRight } from 'lucide-react';

const PAGE_NAMES = {
  '/':          'Links',
  '/analytics': 'Analytics',
  '/domains':   'Custom Domains',
  '/settings':  'Settings & API Explorer',
};

export default function TopHeader({ onOpenPalette }) {
  const location = useLocation();
  const deployment = useDeployment();
  const { data: user } = useQuery({
    queryKey: ['current-user'], queryFn: getCurrentUser, enabled: deployment?.sign_in === true,
  });
  const logout = useMutation({
    mutationFn: signOut,
    onSuccess: () => window.location.assign('/auth/signed-out'),
  });
  const currentTitle = PAGE_NAMES[location.pathname] || 'Dashboard';
  const isMac = typeof window !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.userAgent);

  return (
    <header className="top-header">
      {/* Breadcrumb Path */}
      <div className="flex items-center gap-2 text-xs">
        <span className="font-medium" style={{ color: 'var(--color-foreground-muted)' }}>
          FFASTLINK
        </span>
        <ChevronRight style={{ width: 12, height: 12, strokeWidth: 2, color: 'var(--color-foreground-faint)' }} />
        <span className="font-semibold" style={{ color: 'var(--color-foreground)' }}>
          {currentTitle}
        </span>
      </div>

      {/* Quick Search & Actions */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenPalette}
          className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
          style={{
            background: 'var(--color-surface-raised)',
            border: '1px solid var(--color-border)',
            color: 'var(--color-foreground-muted)',
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.03)',
          }}
        >
          <Search style={{ width: 13, height: 13, strokeWidth: 1.75 }} />
          <span className="hidden sm:inline">Search commands...</span>
          <span className="kbd ml-1">{isMac ? '⌘K' : 'Ctrl K'}</span>
        </button>

        {user && (
          <div className="flex items-center gap-2 text-xs">
            <span>{user.name || user.email || user.subject}</span>
            <button type="button" className="btn btn-ghost btn-sm"
              disabled={logout.isPending} onClick={() => logout.mutate()}>Sign out</button>
            {logout.isError && <span role="alert">Could not sign out.</span>}
          </div>
        )}

        {/* Environment status indicator */}
        {!deployment?.sign_in && <div
          className="hidden md:flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-md"
          style={{
            background: 'rgba(45, 212, 191, 0.07)',
            border: '1px solid rgba(45, 212, 191, 0.16)',
            color: 'var(--color-foreground-muted)',
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--color-primary)' }} />
          <span>Local Engine</span>
        </div>}
      </div>
    </header>
  );
}
