import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listLinks } from '../lib/api';
import AnalyticsPanel from '../components/AnalyticsPanel';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { truncate } from '../lib/utils';

const PERIOD_OPTIONS = [
  { label: 'Last 7 days', value: 7 },
  { label: 'Last 14 days', value: 14 },
  { label: 'Last 30 days', value: 30 },
];

export default function AnalyticsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('id') ? parseInt(searchParams.get('id')) : null;
  const [period, setPeriod] = useState(7);

  const { data: linksData } = useQuery({
    queryKey: ['links'],
    queryFn: () => listLinks(1),
    staleTime: 10_000,
  });

  const links = linksData?.data ?? [];

  return (
    <div className="space-y-6 animate-fadeIn">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--color-foreground)' }}>Analytics</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--color-foreground-muted)' }}>
          Click performance, geography, devices, and referrer breakdown by link.
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Link selector */}
        <div className="relative">
          <select
            className="input pr-8 appearance-none"
            style={{ width: '260px', height: '38px', cursor: 'pointer' }}
            value={selectedId ?? ''}
            onChange={e => {
              const val = e.target.value;
              if (val) setSearchParams({ id: val });
              else setSearchParams({});
            }}
          >
            <option value="">— Select a link —</option>
            {links.map(l => (
              <option key={l.id} value={l.id}>
                {l.title || l.short_code} · {truncate(l.original_url, 30)}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
            style={{ color: 'var(--color-foreground-muted)' }} />
        </div>

        {/* Period selector */}
        <div className="flex items-center gap-1 rounded-lg p-0.5" style={{ background: 'var(--color-surface-2)', border: '1px solid var(--color-border)' }}>
          {PERIOD_OPTIONS.map(opt => (
            <button
              key={opt.value}
              className="px-3 py-1.5 rounded-md text-xs font-medium transition-all"
              style={period === opt.value
                ? { background: 'var(--color-primary)', color: '#fff' }
                : { color: 'var(--color-foreground-muted)' }
              }
              onClick={() => setPeriod(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Panel */}
      <AnalyticsPanel linkId={selectedId} period={period} />
    </div>
  );
}
