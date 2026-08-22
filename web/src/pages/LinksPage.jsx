import { useQuery } from '@tanstack/react-query';
import { listLinks, listDomains } from '../lib/api';
import CreateLinkForm from '../components/CreateLinkForm';
import LinksTable from '../components/LinksTable';
import { formatNumber } from '../lib/utils';
import { Link2, CheckCircle2, MousePointerClick, Globe } from 'lucide-react';

function StatCard({ icon: Icon, label, value, sub, color = '#6366f1', isEmpty, isLoading }) {
  if (isLoading) {
    return <div className="stat-card h-[76px] skeleton-shimmer" />;
  }

  return (
    <div
      className="stat-card card-hover flex items-center gap-3.5"
      style={{ opacity: isEmpty ? 0.55 : 1, transition: 'opacity 200ms ease' }}
    >
      <div
        className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
        style={{ background: `${color}18`, color }}
      >
        <Icon style={{ width: 18, height: 18, strokeWidth: 1.75 }} />
      </div>
      <div className="min-w-0">
        <div
          className="text-xl font-bold tabular-nums"
          style={{ color: 'var(--color-foreground)', lineHeight: 1.15 }}
        >
          {value}
        </div>
        <div className="text-xs mt-0.5" style={{ color: 'var(--color-foreground-muted)' }}>
          {label}
        </div>
        {sub && (
          <div className="text-[10px] mt-0.5" style={{ color: 'var(--color-foreground-faint)' }}>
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

  const allEmpty = !isLoading && links.length === 0 && verifiedDoms === 0;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--color-foreground)' }}>Links</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--color-foreground-muted)' }}>
          Manage your short URLs, view real-time click volume, and generate QR codes.
        </p>
      </div>

      {/* Stats with Loading Shimmer */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 stagger animate-fadeIn">
        <StatCard icon={Link2}              label="Total Links"     value={links.length}              color="#6366f1" isEmpty={allEmpty} isLoading={isLoading} />
        <StatCard icon={CheckCircle2}       label="Active"          value={activeLinks}                color="#10b981" isEmpty={allEmpty} isLoading={isLoading} sub={!allEmpty && links.length > 0 ? `${links.length - activeLinks} paused` : undefined} />
        <StatCard icon={MousePointerClick}  label="Total Clicks"    value={formatNumber(totalClicks)} color="#8b5cf6" isEmpty={allEmpty} isLoading={isLoading} />
        <StatCard icon={Globe}              label="Custom Domains"  value={verifiedDoms}              color="#f59e0b" isEmpty={allEmpty} isLoading={isLoading} sub={!allEmpty ? 'verified' : undefined} />
      </div>

      {/* First-Run Hint */}
      {allEmpty && (
        <div
          className="rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-xs animate-fadeIn"
          style={{
            background: 'var(--color-primary-subtle)',
            border: '1px solid rgba(99, 102, 241, 0.18)',
            color: 'var(--color-foreground-muted)',
          }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ background: 'var(--color-primary)' }}
          />
          <span>Create your first short link below to start recording click attribution.</span>
        </div>
      )}

      {/* Quick Shorten Form */}
      <CreateLinkForm domains={domains} />

      {/* Links List */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--color-foreground)' }}>
            All Links
            {!isLoading && (
              <span className="ml-2 badge badge-muted" style={{ verticalAlign: 'middle' }}>
                {linksData?.total ?? links.length}
              </span>
            )}
          </h2>
        </div>
        <LinksTable links={links} isLoading={isLoading} />
      </div>
    </div>
  );
}
