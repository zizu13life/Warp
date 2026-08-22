import { useQuery } from '@tanstack/react-query';
import { getLinkAnalytics } from '../lib/api';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { formatNumber } from '../lib/utils';
import { Users, MousePointerClick, Globe, Monitor, TrendingUp, Target, Sparkles } from 'lucide-react';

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
  const maxVal = Math.max(...data.map(d => d[valueKey] || 0), 1);
  return (
    <div className="card p-5 space-y-4">
      <h3 className="text-sm font-semibold" style={{ color: 'var(--color-foreground)' }}>{title}</h3>
      {data.length === 0 ? (
        <div className="text-xs text-center py-6" style={{ color: 'var(--color-foreground-muted)' }}>No data yet</div>
      ) : (
        <div className="space-y-2.5">
          {data.slice(0, 8).map((item, i) => {
            const count = item[valueKey] || 0;
            const pct = total ? Math.round((count / total) * 100) : 0;
            return (
              <div key={i} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--color-foreground)' }}>{item[labelKey] || 'Unknown'}</span>
                  <span style={{ color: 'var(--color-foreground-muted)' }}>{formatNumber(count)} ({pct}%)</span>
                </div>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${(count / maxVal) * 100}%`, background: COLORS[i % COLORS.length] }} />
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

function DonutSkeleton() {
  return (
    <div className="relative w-full h-24 flex items-center justify-center rounded-lg bg-[var(--color-surface-raised)] border border-[var(--color-border-subtle)] overflow-hidden">
      <svg className="w-20 h-20 -rotate-90" viewBox="0 0 36 36">
        <circle cx="18" cy="18" r="14" fill="none" stroke="rgba(255, 255, 255, 0.06)" strokeWidth="4" />
        <circle
          cx="18" cy="18" r="14" fill="none"
          stroke="rgba(99, 102, 241, 0.35)" strokeWidth="4"
          strokeDasharray="60 100" strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function TimeseriesSkeleton() {
  return (
    <div className="relative w-full h-24 flex items-end rounded-lg bg-[var(--color-surface-raised)] border border-[var(--color-border-subtle)] p-2 overflow-hidden">
      <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 40">
        <path
          d="M0 35 Q 20 20, 40 28 T 70 12 T 100 18 L 100 40 L 0 40 Z"
          fill="rgba(99, 102, 241, 0.12)"
        />
        <path
          d="M0 35 Q 20 20, 40 28 T 70 12 T 100 18"
          fill="none"
          stroke="rgba(99, 102, 241, 0.45)"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
}

export default function AnalyticsPanel({ linkId, period = 7 }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['analytics', linkId, period],
    queryFn: () => getLinkAnalytics(linkId, period),
    enabled: !!linkId,
  });

  if (!linkId) {
    return (
      <div
        className="rounded-2xl p-10 flex flex-col items-center justify-center text-center card max-w-4xl w-full"
        style={{
          background: 'radial-gradient(ellipse at top, rgba(99, 102, 241, 0.04) 0%, var(--color-surface) 70%)',
          minHeight: '440px',
        }}
      >
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center mb-5"
          style={{
            background: 'var(--color-surface-raised)',
            border: '1px solid var(--color-border-strong)',
            boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
          }}
        >
          <TrendingUp style={{ width: 22, height: 22, strokeWidth: 1.75, color: 'var(--color-primary)' }} />
        </div>

        <h3 className="text-base font-bold tracking-tight mb-1" style={{ color: 'var(--color-foreground)' }}>
          Select a link to view live analytics
        </h3>
        <p className="text-xs max-w-sm mb-8" style={{ color: 'var(--color-foreground-muted)' }}>
          Detailed sub-second geographic distribution, UTM campaign attribution, referrers, and device telemetry.
        </p>

        {/* Linear-style SVG Skeleton Chart Silhouettes */}
        <div className="w-full max-w-2xl grid grid-cols-1 sm:grid-cols-3 gap-3.5 opacity-80 pointer-events-none">
          <div className="space-y-1.5 text-left">
            <div className="text-[11px] font-medium" style={{ color: 'var(--color-foreground-faint)' }}>Timeseries Spline</div>
            <TimeseriesSkeleton />
          </div>
          <div className="space-y-1.5 text-left">
            <div className="text-[11px] font-medium" style={{ color: 'var(--color-foreground-faint)' }}>Traffic Sources</div>
            <BarChartSkeleton />
          </div>
          <div className="space-y-1.5 text-left">
            <div className="text-[11px] font-medium" style={{ color: 'var(--color-foreground-faint)' }}>Device Breakdown</div>
            <DonutSkeleton />
          </div>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="stat-card h-20 animate-pulse bg-[var(--color-surface-raised)]" />
          ))}
        </div>
        <div className="card p-5 h-64 animate-pulse bg-[var(--color-surface-raised)]" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="card p-8 text-center text-xs" style={{ color: 'var(--color-danger)' }}>
        Failed to load analytics data for link #{linkId}
      </div>
    );
  }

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

      {/* UTM Campaigns Section */}
      <div className="space-y-3">
        <div className="flex items-center gap-1.5">
          <Target style={{ width: 14, height: 14, strokeWidth: 1.75, color: 'var(--color-primary)' }} />
          <h3 className="text-sm font-semibold" style={{ color: 'var(--color-foreground)' }}>
            Campaign Attribution (UTM Parameters)
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <BreakdownList title="Top Campaigns (utm_campaign)" data={data.campaigns || []} labelKey="name" total={data.total_clicks} />
          <BreakdownList title="Top Sources (utm_source)" data={data.sources || []} labelKey="name" total={data.total_clicks} />
          <BreakdownList title="Top Mediums (utm_medium)" data={data.mediums || []} labelKey="name" total={data.total_clicks} />
        </div>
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
