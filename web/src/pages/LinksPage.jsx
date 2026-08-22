import { useQuery } from '@tanstack/react-query';
import { listLinks, listDomains } from '../lib/api';
import CreateLinkForm from '../components/CreateLinkForm';
import LinksTable from '../components/LinksTable';
import { formatNumber } from '../lib/utils';
import { MousePointerClick, Link2, Globe, TrendingUp } from 'lucide-react';

function StatCard({ icon: Icon, label, value, sub, color = '#6366f1' }) {
  return (
    <div className="stat-card card-hover flex items-center gap-4">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: `${color}18`, color }}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <div className="text-2xl font-bold" style={{ color: 'var(--color-foreground)' }}>{value}</div>
        <div className="text-xs" style={{ color: 'var(--color-foreground-muted)' }}>{label}</div>
        {sub && <div className="text-xs mt-0.5" style={{ color: 'var(--color-foreground-faint)' }}>{sub}</div>}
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

  const links  = linksData?.data  ?? [];
  const domains = domainsData?.data ?? [];

  const totalClicks = links.reduce((acc, l) => acc + (l.clicks_count || 0), 0);
  const activeLinks = links.filter(l => l.is_active).length;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--color-foreground)' }}>Links</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--color-foreground-muted)' }}>
          Manage your short links, track performance, and generate QR codes.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 stagger animate-fadeIn">
        <StatCard icon={Link2} label="Total Links" value={links.length} color="#6366f1" />
        <StatCard icon={TrendingUp} label="Active" value={activeLinks} sub={`${links.length - activeLinks} paused`} color="#10b981" />
        <StatCard icon={MousePointerClick} label="Total Clicks" value={formatNumber(totalClicks)} color="#8b5cf6" />
        <StatCard icon={Globe} label="Custom Domains" value={domains.filter(d => d.is_verified).length} sub="verified" color="#f59e0b" />
      </div>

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
