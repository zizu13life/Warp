import { useQuery } from '@tanstack/react-query';
import { listLinks, listDomains } from '../lib/api';
import CreateLinkForm from '../components/CreateLinkForm';
import LinksTable from '../components/LinksTable';
import { formatNumber } from '../lib/utils';
import { Link2, CheckCircle2, MousePointerClick, Globe } from 'lucide-react';

// Fix 1: All stat card icons now share identical chip geometry (w-9 h-9 rounded-lg)
// and identical icon size (w-[18px] h-[18px]) — matching Dub.co's 32px chip + 16px icon pattern.
// Fix 2: Zero-state visual treatment — reduced opacity value + "Get started" hint when all zeros.
function StatCard({ icon: Icon, label, value, sub, color = '#6366f1', isEmpty }) {
  return (
    <div
      className="stat-card card-hover flex items-center gap-3.5"
      style={{ opacity: isEmpty ? 0.55 : 1, transition: 'opacity 200ms' }}
    >
      <div
        className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
        style={{ background: `${color}18`, color }}
      >
        <Icon style={{ width: 18, height: 18, strokeWidth: 1.75 }} />
      </div>
      <div className="min-w-0">
        <div
          className="text-2xl font-bold tabular-nums"
          style={{ color: 'var(--color-foreground)', lineHeight: 1.15 }}
        >
          {value}
        </div>
        <div className="text-xs mt-0.5" style={{ color: 'var(--color-foreground-muted)' }}>
          {label}
        </div>
        {sub && (
          <div className="text-xs mt-0.5" style={{ color: 'var(--color-foreground-faint)' }}>
            {sub}
          </div>
        )}
      </div>
    </div>
  );
}

export default function LinksPage() {
  const { data: linksData, isLoading } = useQuery({
    queryKey: ['links'],
    queryFn: () => listLinks(1),
    staleTime: 10_000,
  });

  const { data: domainsData } = useQuery({
    queryKey: ['domains'],
    queryFn: listDomains,
    staleTime: 60_000,
  });

  const links   = linksData?.data  ?? [];
  const domains = domainsData?.data ?? [];

  const totalClicks  = links.reduce((acc, l) => acc + (l.clicks_count || 0), 0);
  const activeLinks  = links.filter(l => l.is_active).length;
  const verifiedDoms = domains.filter(d => d.is_verified).length;

  // All stats are zero — show empty-state visual treatment
  const allEmpty = !isLoading && links.length === 0 && verifiedDoms === 0;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--color-foreground)' }}>Links</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--color-foreground-muted)' }}>
          Manage your short links, track performance, and generate QR codes.
        </p>
      </div>

      {/* Stats — Fix 1 + 2 applied */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 stagger animate-fadeIn">
        <StatCard icon={Link2}              label="Total Links"     value={links.length}              color="#6366f1" isEmpty={allEmpty} />
        <StatCard icon={CheckCircle2}       label="Active"          value={activeLinks}                color="#10b981" isEmpty={allEmpty} sub={!allEmpty && links.length > 0 ? `${links.length - activeLinks} paused` : undefined} />
        <StatCard icon={MousePointerClick}  label="Total Clicks"    value={formatNumber(totalClicks)} color="#8b5cf6" isEmpty={allEmpty} />
        <StatCard icon={Globe}              label="Custom Domains"  value={verifiedDoms}              color="#f59e0b" isEmpty={allEmpty} sub={!allEmpty ? 'verified' : undefined} />
      </div>

      {/* Fix 2: First-run hint below empty stat cards */}
      {allEmpty && (
        <div
          className="rounded-xl px-4 py-3 flex items-center gap-2.5 text-sm animate-fadeIn"
          style={{
            background: 'var(--color-primary-subtle)',
            border: '1px solid rgba(99,102,241,0.15)',
            color: 'var(--color-foreground-muted)',
          }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ background: 'var(--color-primary)' }}
          />
          Create your first short link below to populate these stats.
        </div>
      )}

      {/* Create form */}
      <CreateLinkForm domains={domains} />

      {/* Links list */}
      <div>
        <h2 className="text-base font-semibold mb-3" style={{ color: 'var(--color-foreground)' }}>
          All Links
          {!isLoading && (
            <span className="ml-2 badge badge-muted" style={{ verticalAlign: 'middle' }}>
              {linksData?.total ?? links.length}
            </span>
          )}
        </h2>
        <LinksTable links={links} isLoading={isLoading} />
      </div>
    </div>
  );
}
