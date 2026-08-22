import { useQuery } from '@tanstack/react-query';
import { getLinkAnalytics } from '../lib/api';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { formatNumber } from '../lib/utils';
import { Users, MousePointerClick, Globe, Monitor, TrendingUp } from 'lucide-react';

const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#ef4444', '#14b8a6'];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div
      className="rounded-lg p-3 text-xs"
      style={{
        background: 'var(--color-surface-overlay)',
        border: '1px solid var(--color-border-strong)',
        boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
      }}
    >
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

function StatPill({ icon: Icon, label, value, color = '#6366f1' }) {
  return (
    <div className="stat-card flex items-center gap-3.5">
      <div
        className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
        style={{ background: `${color}18`, color }}
      >
        <Icon style={{ width: 18, height: 18, strokeWidth: 1.75 }} />
      </div>
      <div>
        <div className="text-xl font-bold tabular-nums" style={{ color: 'var(--color-foreground)' }}>
          {formatNumber(value)}
        </div>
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
      {data.length === 0 ? (
        <div className="text-xs text-center py-6" style={{ color: 'var(--color-foreground-muted)' }}>No data yet</div>
      ) : (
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
      )}
    </div>
  );
}

/* Linear-style Realistic Chart Skeletons for Empty State */
function BarChartSkeleton() {
  return (
    <div className="relative w-full h-24 flex items-end justify-between gap-1.5 px-2 pt-4 pb-2 rounded-lg bg-[var(--color-surface-raised)] border border-[var(--color-border-subtle)] overflow-hidden">
      {[40, 75, 55, 90, 65, 80, 45, 95].map((h, i) => (
        <div key={i} className="w-full flex flex-col items-center gap-1">
          <div
            className="w-full rounded-t-sm"
            style={{
              height: `${h}%`,
              background: i === 3 || i === 7 ? 'rgba(99, 102, 241, 0.4)' : 'rgba(255, 255, 255, 0.08)',
            }}
          />
        </div>
      ))}
    </div>
  );
}

function AreaChartSkeleton() {
  return (
    <div className="relative w-full h-24 rounded-lg bg-[var(--color-surface-raised)] border border-[var(--color-border-subtle)] overflow-hidden p-2 flex items-center justify-center">
      <svg className="w-full h-full" viewBox="0 0 100 40" preserveAspectRatio="none">
        <defs>
          <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0,35 Q15,20 30,28 T60,15 T85,18 L100,8 L100,40 L0,40 Z" fill="url(#areaGrad)" />
        <path d="M0,35 Q15,20 30,28 T60,15 T85,18 L100,8" fill="none" stroke="#6366f1" strokeWidth="1.75" strokeOpacity="0.8" />
        <circle cx="60" cy="15" r="2.5" fill="#6366f1" />
        <circle cx="100" cy="8" r="2.5" fill="#818cf8" />
      </svg>
    </div>
  );
}

function DonutChartSkeleton() {
  return (
    <div className="relative w-full h-24 rounded-lg bg-[var(--color-surface-raised)] border border-[var(--color-border-subtle)] overflow-hidden flex items-center justify-center p-2">
      <svg className="w-16 h-16" viewBox="0 0 36 36">
        <circle cx="18" cy="18" r="14" fill="none" stroke="rgba(255, 255, 255, 0.08)" strokeWidth="4" />
        <circle cx="18" cy="18" r="14" fill="none" stroke="#6366f1" strokeWidth="4" strokeDasharray="55 45" strokeDashoffset="25" />
        <circle cx="18" cy="18" r="14" fill="none" stroke="#8b5cf6" strokeWidth="4" strokeDasharray="25 75" strokeDashoffset="70" />
        <circle cx="18" cy="18" r="14" fill="none" stroke="#10b981" strokeWidth="4" strokeDasharray="15 85" strokeDashoffset="95" />
      </svg>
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
        className="rounded-2xl p-8 sm:p-10 flex flex-col items-center text-center animate-fadeIn"
        style={{
          background: 'var(--color-surface)',
          border: '1px dashed var(--color-border-strong)',
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.04)',
        }}
      >
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center mb-3"
          style={{ background: 'var(--color-primary-muted)', color: 'var(--color-primary)' }}
        >
          <MousePointerClick style={{ width: 18, height: 18, strokeWidth: 1.75 }} />
        </div>
        <div className="font-semibold text-base mb-1" style={{ color: 'var(--color-foreground)' }}>
          Select a link to inspect analytics
        </div>
        <p className="text-xs mb-8 max-w-md" style={{ color: 'var(--color-foreground-muted)', lineHeight: 1.6 }}>
          Warp captures non-blocking click events with privacy-conscious geolocation, referrer origin classification, and device attribution.
        </p>

        {/* Linear-style Chart Skeletons */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-2xl text-left">
          {/* Timeseries Preview */}
          <div
            className="rounded-xl p-3.5 space-y-2.5 transition-all"
            style={{ background: 'var(--color-surface-raised)', border: '1px solid var(--color-border)' }}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium" style={{ color: 'var(--color-foreground)' }}>Click Timeseries</span>
              <TrendingUp style={{ width: 13, height: 13, strokeWidth: 1.75, color: 'var(--color-primary)' }} />
            </div>
            <AreaChartSkeleton />
            <div className="text-[11px]" style={{ color: 'var(--color-foreground-muted)' }}>
              Hourly & daily unique visitor curves
            </div>
          </div>

          {/* Traffic Sources Preview */}
          <div
            className="rounded-xl p-3.5 space-y-2.5 transition-all"
            style={{ background: 'var(--color-surface-raised)', border: '1px solid var(--color-border)' }}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium" style={{ color: 'var(--color-foreground)' }}>Traffic Sources</span>
              <Globe style={{ width: 13, height: 13, strokeWidth: 1.75, color: '#10b981' }} />
            </div>
            <BarChartSkeleton />
            <div className="text-[11px]" style={{ color: 'var(--color-foreground-muted)' }}>
              Top referrers, campaigns & platforms
            </div>
          </div>

          {/* Device Breakdown Preview */}
          <div
            className="rounded-xl p-3.5 space-y-2.5 transition-all"
            style={{ background: 'var(--color-surface-raised)', border: '1px solid var(--color-border)' }}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium" style={{ color: 'var(--color-foreground)' }}>Devices & Browsers</span>
              <Monitor style={{ width: 13, height: 13, strokeWidth: 1.75, color: '#f59e0b' }} />
            </div>
            <DonutChartSkeleton />
            <div className="text-[11px]" style={{ color: 'var(--color-foreground-muted)' }}>
              Mobile, desktop, OS & browser stats
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading) return (
    <div className="grid grid-cols-2 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-32 rounded-xl skeleton-shimmer" />
      ))}
    </div>
  );

  if (isError) return (
    <div
      className="rounded-xl p-6 text-sm text-center"
      style={{
        background: 'rgba(239, 68, 68, 0.08)',
        border: '1px solid rgba(239, 68, 68, 0.2)',
        color: 'var(--color-danger)',
      }}
    >
      Failed to load analytics for this link.
    </div>
  );

  const deviceData = (data.devices || []).map(d => ({ name: d.device || 'Unknown', value: d.clicks }));

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Stat Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
        <ResponsiveContainer width="100%" height={210}>
          <AreaChart data={data.timeseries || []}>
            <defs>
              <linearGradient id="clicksGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="uniqueGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#8b5cf6" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="date" tick={{ fill: 'var(--color-foreground-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: 'var(--color-foreground-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: '11px', color: 'var(--color-foreground-muted)' }} />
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
          {deviceData.length === 0 ? (
            <div className="text-xs text-center py-6" style={{ color: 'var(--color-foreground-muted)' }}>No data</div>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie data={deviceData} dataKey="value" nameKey="name" innerRadius={46} outerRadius={70} paddingAngle={3}>
                  {deviceData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: '11px', color: 'var(--color-foreground-muted)' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Browsers bar chart */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--color-foreground)' }}>Browsers</h3>
          {!(data.browsers || []).length ? (
            <div className="text-xs text-center py-6" style={{ color: 'var(--color-foreground-muted)' }}>No data</div>
          ) : (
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
          )}
        </div>
      </div>
    </div>
  );
}
