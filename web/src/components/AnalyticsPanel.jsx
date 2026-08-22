import { useQuery } from '@tanstack/react-query';
import { getLinkAnalytics } from '../lib/api';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { formatNumber } from '../lib/utils';
import { Users, MousePointerClick, Globe, Monitor } from 'lucide-react';

const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#ef4444', '#14b8a6'];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg p-3 text-xs" style={{
      background: 'var(--color-surface-3)',
      border: '1px solid var(--color-border-strong)',
      boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
    }}>
      <div className="font-medium mb-1" style={{ color: 'var(--color-foreground)' }}>{label}</div>
      {payload.map(p => (
        <div key={p.name} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span style={{ color: 'var(--color-foreground-muted)' }}>{p.name}:</span>
          <span className="font-medium" style={{ color: 'var(--color-foreground)' }}>{formatNumber(p.value)}</span>
        </div>
      ))}
    </div>
  );
};

function StatPill({ icon: Icon, label, value, color = 'var(--color-primary)' }) {
  return (
    <div className="stat-card flex items-center gap-4">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: `${color}18`, color }}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <div className="text-2xl font-bold" style={{ color: 'var(--color-foreground)' }}>{formatNumber(value)}</div>
        <div className="text-xs" style={{ color: 'var(--color-foreground-muted)' }}>{label}</div>
      </div>
    </div>
  );
}

function BreakdownList({ title, data = [], labelKey, valueKey = 'clicks', total }) {
  const maxVal = Math.max(...data.map(d => d[valueKey]), 1);
  return (
    <div className="card p-5 space-y-4">
      <h3 className="text-sm font-semibold" style={{ color: 'var(--color-foreground)' }}>{title}</h3>
      {data.length === 0 && (
        <div className="text-sm text-center py-6" style={{ color: 'var(--color-foreground-muted)' }}>No data yet</div>
      )}
      <div className="space-y-2.5">
        {data.slice(0, 8).map((item, i) => {
          const pct = total ? Math.round((item[valueKey] / total) * 100) : 0;
          return (
            <div key={i} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: 'var(--color-foreground)' }}>{item[labelKey] || 'Unknown'}</span>
                <span style={{ color: 'var(--color-foreground-muted)' }}>{formatNumber(item[valueKey])} ({pct}%)</span>
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${(item[valueKey] / maxVal) * 100}%`, background: COLORS[i % COLORS.length] }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function AnalyticsPanel({ linkId, period = 7 }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['analytics', linkId, period],
    queryFn: () => getLinkAnalytics(linkId, period),
    enabled: !!linkId,
    staleTime: 30_000,
  });

  if (!linkId) {
    return (
      <div
        className="rounded-2xl p-10 flex flex-col items-center text-center animate-fadeIn"
        style={{ border: '1px dashed var(--color-border)' }}
      >
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
          style={{ background: 'var(--color-primary-muted)', color: 'var(--color-primary)' }}
        >
          <MousePointerClick style={{ width: 20, height: 20, strokeWidth: 1.75 }} />
        </div>
        <div className="font-semibold text-base mb-1.5" style={{ color: 'var(--color-foreground)' }}>
          Select a link to view analytics
        </div>
        <p className="text-sm mb-6 max-w-sm" style={{ color: 'var(--color-foreground-muted)', lineHeight: 1.6 }}>
          Once your link has traffic, you'll see a full breakdown across time, geography, devices, and referrers.
        </p>
        {/* Preview bullets — teach what's coming */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-lg">
          {[
            { icon: Globe, label: 'Traffic sources', sub: 'Referrers & direct vs social' },
            { icon: Monitor, label: 'Device breakdown', sub: 'Mobile, desktop, browser, OS' },
            { icon: MousePointerClick, label: 'Click timeseries', sub: 'Clicks & unique visitors over time' },
          ].map(({ icon: Icon, label, sub }) => (
            <div
              key={label}
              className="flex flex-col items-center gap-2 rounded-xl p-4"
              style={{ background: 'var(--color-surface-2)', border: '1px solid var(--color-border)' }}
            >
              <Icon style={{ width: 16, height: 16, strokeWidth: 1.75, color: 'var(--color-primary)', opacity: 0.8 }} />
              <div className="text-xs font-medium" style={{ color: 'var(--color-foreground)' }}>{label}</div>
              <div className="text-xs text-center" style={{ color: 'var(--color-foreground-muted)' }}>{sub}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (isLoading) return (
    <div className="grid grid-cols-2 gap-4 animate-pulse-slow">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-32 rounded-xl" style={{ background: 'var(--color-surface-2)' }} />
      ))}
    </div>
  );

  if (isError) return (
    <div className="rounded-xl p-6 text-sm text-center" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', color: 'var(--color-danger)' }}>
      Failed to load analytics for this link.
    </div>
  );

  const deviceData = (data.devices || []).map(d => ({ name: d.device || 'Unknown', value: d.clicks }));

  return (
    <div className="space-y-6 animate-slideUp">
      {/* Stat Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatPill icon={MousePointerClick} label="Total Clicks" value={data.total_clicks} color="#6366f1" />
        <StatPill icon={Users} label="Unique Visitors" value={data.unique_visitors} color="#8b5cf6" />
        <StatPill icon={Globe} label="Countries" value={(data.countries || []).length} color="#10b981" />
        <StatPill icon={Monitor} label="Browsers" value={(data.browsers || []).length} color="#f59e0b" />
      </div>

      {/* Timeseries Chart */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--color-foreground)' }}>
          Clicks over time — last {period} days
        </h3>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={data.timeseries || []}>
            <defs>
              <linearGradient id="clicksGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="uniqueGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#8b5cf6" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="date" tick={{ fill: 'var(--color-foreground-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: 'var(--color-foreground-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: '12px', color: 'var(--color-foreground-muted)' }} />
            <Area type="monotone" dataKey="clicks" name="Clicks" stroke="#6366f1" fill="url(#clicksGrad)" strokeWidth={2} dot={false} />
            <Area type="monotone" dataKey="unique" name="Unique" stroke="#8b5cf6" fill="url(#uniqueGrad)" strokeWidth={2} dot={false} strokeDasharray="4 2" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Breakdowns Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <BreakdownList title="Top Referrers" data={data.top_referrers || []} labelKey="referrer" total={data.total_clicks} />
        <BreakdownList title="Top Countries" data={data.countries || []} labelKey="country" total={data.total_clicks} />
      </div>

      {/* Device + Browser Pie */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Devices */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--color-foreground)' }}>Devices</h3>
          {deviceData.length === 0
            ? <div className="text-sm text-center py-6" style={{ color: 'var(--color-foreground-muted)' }}>No data</div>
            : (
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={deviceData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={72} paddingAngle={3}>
                    {deviceData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '12px', color: 'var(--color-foreground-muted)' }} />
                </PieChart>
              </ResponsiveContainer>
            )
          }
        </div>

        {/* Browsers bar chart */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--color-foreground)' }}>Browsers</h3>
          {!(data.browsers || []).length
            ? <div className="text-sm text-center py-6" style={{ color: 'var(--color-foreground-muted)' }}>No data</div>
            : (
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={(data.browsers || []).slice(0, 6)} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
                  <XAxis type="number" tick={{ fill: 'var(--color-foreground-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis dataKey="browser" type="category" tick={{ fill: 'var(--color-foreground-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={60} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="clicks" name="Clicks" radius={[0, 4, 4, 0]}>
                    {(data.browsers || []).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )
          }
        </div>
      </div>
    </div>
  );
}
