import { useDeployment } from '../lib/deployment';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listLinks, listDomains, getExportCSVUrl } from '../lib/api';
import CreateLinkForm from '../components/CreateLinkForm';
import LinksTable from '../components/LinksTable';
import BulkCreateModal from '../components/BulkCreateModal';
import { formatNumber } from '../lib/utils';
import { Link2, CheckCircle2, MousePointerClick, Globe, Download, Layers, Search, Tag, X } from 'lucide-react';

function StatCard({ icon: Icon, label, value, sub, color = '#0f766e', isEmpty, isLoading }) {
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
  const deployment = useDeployment();
  const [tagFilter, setTagFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isBulkOpen, setIsBulkOpen] = useState(false);

  const { data: linksData, isLoading } = useQuery({
    queryKey: ['links', tagFilter, searchQuery],
    queryFn: () => listLinks(1, tagFilter, searchQuery),
    staleTime: 10_000,
  });

  const { data: domainsData } = useQuery({
    queryKey: ['domains'],
    queryFn: listDomains,
    enabled: deployment?.custom_domains === true,
    staleTime: 60_000,
  });

  const links   = linksData?.data  ?? [];
  const domains = domainsData?.data ?? [];

  const totalClicks  = links.reduce((acc, l) => acc + (l.clicks_count || 0), 0);
  const activeLinks  = links.filter(l => l.is_active).length;
  const verifiedDoms = domains.filter(d => d.is_verified).length;

  const allEmpty = !isLoading && links.length === 0 && verifiedDoms === 0 && !tagFilter && !searchQuery;

  // Aggregate all unique tags for filter pills
  const allTags = Array.from(new Set(links.flatMap(l => l.tags || [])));

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--color-foreground)' }}>Links</h1>
          <p className="text-xs mt-1" style={{ color: 'var(--color-foreground-muted)' }}>
            Manage your short URLs, view real-time click volume, and generate QR codes.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setIsBulkOpen(true)}
            className="btn btn-ghost btn-sm flex items-center gap-1.5"
            style={{ border: '1px solid var(--color-border)' }}
          >
            <Layers style={{ width: 13, height: 13, strokeWidth: 1.75 }} />
            <span>Bulk Shorten</span>
          </button>
          <a
            href={getExportCSVUrl(tagFilter, searchQuery)}
            download="ffastlink-links-export.csv"
            className="btn btn-ghost btn-sm flex items-center gap-1.5"
            style={{ border: '1px solid var(--color-border)' }}
          >
            <Download style={{ width: 13, height: 13, strokeWidth: 1.75 }} />
            <span>Export CSV</span>
          </a>
        </div>
      </div>

      {/* Stats with Loading Shimmer */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 stagger animate-fadeIn">
        <StatCard icon={Link2}              label="Total Links"     value={links.length}              color="#0f766e" isEmpty={allEmpty} isLoading={isLoading} />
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
            border: '1px solid rgba(45, 212, 191, 0.18)',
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

      {/* Filter and Search Bar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--color-foreground)' }}>
              All Links
              {!isLoading && (
                <span className="ml-2 badge badge-muted" style={{ verticalAlign: 'middle' }}>
                  {linksData?.total ?? links.length}
                </span>
              )}
            </h2>
          </div>

          {/* Search input */}
          <div className="relative w-full sm:w-64">
            <Search
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                width: 13,
                height: 13,
                color: 'var(--color-foreground-faint)',
              }}
            />
            <input
              type="text"
              className="input font-mono text-xs w-full"
              style={{ height: '34px', paddingLeft: '32px' }}
              placeholder="Search code, title, url..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Tag Filter Pills */}
        {allTags.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="flex items-center gap-1 text-[11px]" style={{ color: 'var(--color-foreground-faint)' }}>
              <Tag style={{ width: 11, height: 11 }} />
              <span>Tags:</span>
            </div>
            {allTags.map(t => (
              <button
                key={t}
                type="button"
                onClick={() => setTagFilter(curr => curr === t ? '' : t)}
                className="text-[11px] px-2 py-0.5 rounded-md font-mono transition-all flex items-center gap-1"
                style={{
                  background: tagFilter === t ? 'var(--color-primary)' : 'var(--color-surface-raised)',
                  color: tagFilter === t ? '#fff' : 'var(--color-foreground-muted)',
                  border: '1px solid',
                  borderColor: tagFilter === t ? 'var(--color-primary)' : 'var(--color-border)',
                }}
              >
                <span>#{t}</span>
                {tagFilter === t && <X style={{ width: 10, height: 10 }} />}
              </button>
            ))}
          </div>
        )}

        <LinksTable links={links} isLoading={isLoading} />
      </div>

      {/* Bulk Creation Modal */}
      <BulkCreateModal isOpen={isBulkOpen} onClose={() => setIsBulkOpen(false)} />
    </div>
  );
}
