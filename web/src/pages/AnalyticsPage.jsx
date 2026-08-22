import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listLinks } from '../lib/api';
import AnalyticsPanel from '../components/AnalyticsPanel';
import CustomSelectDropdown from '../components/CustomSelectDropdown';
import { useSearchParams } from 'react-router-dom';

const PERIOD_OPTIONS = [
  { label: '7 days', value: 7 },
  { label: '14 days', value: 14 },
  { label: '30 days', value: 30 },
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

  const handleLinkSelect = (id) => {
    if (id) {
      setSearchParams({ id: String(id) });
    } else {
      setSearchParams({});
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--color-foreground)' }}>Analytics</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--color-foreground-muted)' }}>
          Click performance curves, geography breakdown, devices, and referrer attribution by link.
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Custom Select Dropdown */}
        <CustomSelectDropdown
          options={links}
          value={selectedId}
          onChange={handleLinkSelect}
          placeholder="Select a link to inspect"
        />

        {/* Period Selector Tabs */}
        <div
          className="flex items-center gap-1 rounded-lg p-0.5"
          style={{ background: 'var(--color-surface-raised)', border: '1px solid var(--color-border)', height: '38px' }}
        >
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              className="px-3 py-1 rounded-md text-xs font-medium transition-all h-full"
              style={
                period === opt.value
                  ? { background: 'var(--color-primary)', color: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.3)' }
                  : { color: 'var(--color-foreground-muted)' }
              }
              onClick={() => setPeriod(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Analytics Panel */}
      <AnalyticsPanel linkId={selectedId} period={period} />
    </div>
  );
}
