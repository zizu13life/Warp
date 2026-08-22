import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createLink } from '../lib/api';
import { ArrowRight, Link2, ChevronDown, ChevronUp, Loader2, QrCode, Copy, Check, ExternalLink } from 'lucide-react';
import { cn } from '../lib/utils';

export default function CreateLinkForm({ domains = [] }) {
  const qc = useQueryClient();
  const [url, setUrl]               = useState('');
  const [slug, setSlug]             = useState('');
  const [domainId, setDomainId]     = useState('');
  const [expiresAt, setExpiresAt]   = useState('');
  const [title, setTitle]           = useState('');
  const [showAdvanced, setShow]     = useState(false);
  const [result, setResult]         = useState(null);
  const [copied, setCopied]         = useState(false);
  const [error, setError]           = useState('');

  const mutation = useMutation({
    mutationFn: createLink,
    onSuccess: (data) => {
      setResult(data);
      setError('');
      qc.invalidateQueries({ queryKey: ['links'] });
    },
    onError: (err) => {
      setError(err.response?.data?.error || 'Failed to shorten link');
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setResult(null);
    const payload = { original_url: url };
    if (slug)    payload.custom_slug = slug;
    if (domainId) payload.domain_id = parseInt(domainId);
    if (expiresAt) payload.expires_at = new Date(expiresAt).toISOString();
    if (title)   payload.title = title;
    mutation.mutate(payload);
  };

  const handleCopy = () => {
    if (!result) return;
    navigator.clipboard.writeText(result.short_url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="rounded-2xl p-6 sm:p-8 relative overflow-hidden"
      style={{
        background: 'linear-gradient(145deg, var(--color-surface-2) 0%, var(--color-surface) 100%)',
        border: '1px solid var(--color-border)',
        boxShadow: '0 0 60px -20px rgba(99,102,241,0.15)',
      }}
    >
      {/* Background glow orb */}
      <div
        className="absolute -top-20 -right-20 w-60 h-60 rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)' }}
      />

      <div className="relative">
        <div className="mb-5">
          <h2 className="text-xl font-bold" style={{ color: 'var(--color-foreground)' }}>
            Shorten a Link
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--color-foreground-muted)' }}>
            Cache-first redirects, geolocation analytics, and QR codes — all in one.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Main URL row */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Link2
                className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
                style={{ color: 'var(--color-foreground-faint)' }}
              />
              <input
                type="url"
                required
                className="input pl-9"
                style={{ height: '46px' }}
                placeholder="https://your-long-url.com/goes/here"
                value={url}
                onChange={e => setUrl(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ height: '46px', paddingLeft: '20px', paddingRight: '20px' }}
              disabled={mutation.isPending}
            >
              {mutation.isPending
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <><span>Shorten</span><ArrowRight className="w-4 h-4" /></>
              }
            </button>
          </div>

          {/* Advanced options toggle — Fix 6: proper disclosure affordance */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShow(v => !v)}
              className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-md transition-all"
              style={{
                color: showAdvanced ? 'var(--color-foreground)' : 'var(--color-foreground-muted)',
                background: showAdvanced ? 'var(--color-surface-3)' : 'transparent',
                border: '1px solid',
                borderColor: showAdvanced ? 'var(--color-border-strong)' : 'var(--color-border)',
              }}
            >
              {showAdvanced ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              Advanced options
            </button>
            {/* Fix 7: Standardized StatusPill — matches sidebar's API healthy pill */}
            <div
              className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md"
              style={{
                background: 'rgba(16,185,129,0.07)',
                border: '1px solid rgba(16,185,129,0.15)',
                color: 'var(--color-foreground-muted)',
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: 'var(--color-success)' }} />
              <span>URL protection active</span>
            </div>
          </div>

          {/* Advanced fields */}
          {showAdvanced && (
            <div className="pt-3 border-t grid grid-cols-1 sm:grid-cols-2 gap-3 animate-fadeIn"
              style={{ borderColor: 'var(--color-border)' }}>
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-foreground-muted)' }}>
                  Custom Slug
                </label>
                <input className="input" placeholder="my-awesome-link" value={slug} onChange={e => setSlug(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-foreground-muted)' }}>
                  Custom Domain
                </label>
                <select
                  className="input"
                  value={domainId}
                  onChange={e => setDomainId(e.target.value)}
                  style={{ cursor: 'pointer' }}
                >
                  <option value="">Default (localhost)</option>
                  {domains.filter(d => d.is_verified).map(d => (
                    <option key={d.id} value={d.id}>{d.domain}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-foreground-muted)' }}>
                  Title (optional)
                </label>
                <input className="input" placeholder="Summer campaign link" value={title} onChange={e => setTitle(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-foreground-muted)' }}>
                  Expires At (optional)
                </label>
                <input
                  type="datetime-local"
                  className="input"
                  value={expiresAt}
                  onChange={e => setExpiresAt(e.target.value)}
                  style={{ colorScheme: 'dark' }}
                />
              </div>
            </div>
          )}

          {/* Error state */}
          {error && (
            <div className="rounded-lg px-4 py-3 text-sm animate-fadeIn"
              style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', color: 'var(--color-danger)' }}>
              {error}
            </div>
          )}

          {/* Success result */}
          {result && (
            <div className="rounded-xl p-4 animate-slideUp"
              style={{ background: 'var(--color-primary-subtle)', border: '1px solid rgba(99,102,241,0.2)' }}>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-medium" style={{ color: 'var(--color-foreground-muted)' }}>Your short link is ready</div>
                  <div className="font-mono font-semibold flex items-center gap-2" style={{ color: 'var(--color-primary)', fontSize: '0.9375rem' }}>
                    <span className="truncate">{result.short_url}</span>
                    <a href={result.short_url} target="_blank" rel="noreferrer" style={{ color: 'var(--color-foreground-muted)', flexShrink: 0 }}>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                  <div className="text-xs truncate max-w-sm" style={{ color: 'var(--color-foreground-muted)' }}>
                    → {result.original_url}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={`/api/v1/links/${result.id}/qr?size=256`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-ghost btn-sm"
                    data-tooltip="Download QR"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    QR
                  </a>
                  <button onClick={handleCopy} className={cn('btn btn-sm', copied ? 'btn-ghost' : 'btn-ghost')}>
                    {copied ? <Check className="w-3.5 h-3.5" style={{ color: 'var(--color-success)' }} /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
