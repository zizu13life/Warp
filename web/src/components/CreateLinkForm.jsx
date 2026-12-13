import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createLink } from '../lib/api';
import { ArrowRight, Link2, ChevronDown, ChevronUp, Loader2, QrCode, Copy, Check, ExternalLink, Lock, Globe2, Share2, Target } from 'lucide-react';
import TargetingRulesEditor from './TargetingRulesEditor';
import SocialPreviewCard from './SocialPreviewCard';
import UTMBuilder from './UTMBuilder';
import { cn } from '../lib/utils';

export default function CreateLinkForm({ domains = [] }) {
  const qc = useQueryClient();
  const [url, setUrl]                     = useState('');
  const [slug, setSlug]                   = useState('');
  const [domainId, setDomainId]           = useState('');
  const [password, setPassword]           = useState('');
  const [expiredUrl, setExpiredUrl]       = useState('');
  const [expiresAt, setExpiresAt]         = useState('');
  const [title, setTitle]                 = useState('');
  const [targetingRules, setTargetingRules] = useState([]);
  const [ogTitle, setOgTitle]             = useState('');
  const [ogDesc, setOgDesc]               = useState('');
  const [ogImage, setOgImage]             = useState('');
  const [activeTab, setActiveTab]         = useState('general');
  const [showAdvanced, setShow]           = useState(false);
  const [result, setResult]               = useState(null);
  const [copied, setCopied]               = useState(false);
  const [error, setError]                 = useState('');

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
    if (!url.trim()) return;
    setResult(null);
    const payload = { original_url: url.trim() };
    if (slug)             payload.custom_slug = slug.trim();
    if (domainId)         payload.domain_id = parseInt(domainId);
    if (password)         payload.password = password;
    if (expiredUrl)       payload.expired_url = expiredUrl.trim();
    if (expiresAt)        payload.expires_at = new Date(expiresAt).toISOString();
    if (title)            payload.title = title.trim();
    if (targetingRules.length > 0) payload.targeting_rules = targetingRules.filter(r => r.url && r.url.trim() !== '');
    if (ogTitle)          payload.og_title = ogTitle.trim();
    if (ogDesc)           payload.og_description = ogDesc.trim();
    if (ogImage)          payload.og_image = ogImage.trim();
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
      className="rounded-2xl p-5 sm:p-7 relative overflow-hidden card"
      style={{
        background: 'linear-gradient(145deg, var(--color-surface) 0%, var(--color-surface-raised) 100%)',
        boxShadow: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.06), 0 8px 32px -8px rgba(0, 0, 0, 0.5)',
      }}
    >
      {/* Background glow accent */}
      <div
        className="absolute -top-24 -right-24 w-72 h-72 rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(45, 212, 191, 0.1) 0%, transparent 70%)' }}
      />

      <div className="relative">
        <div className="mb-4">
          <h2 className="text-lg font-bold" style={{ color: 'var(--color-foreground)' }}>
            Shorten a Link
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-foreground-muted)' }}>
            Sub-5ms edge redirects, geo/device smart routing, UTM attribution, OpenGraph previews, and password protection.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Main URL row */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Link2
                style={{
                  position: 'absolute',
                  left: 13,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: 15,
                  height: 15,
                  strokeWidth: 1.75,
                  color: 'var(--color-foreground-faint)',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="url"
                required
                className="input font-mono text-xs"
                style={{ height: '44px', paddingLeft: '38px' }}
                placeholder="https://your-long-url.com/destination/page"
                value={url}
                onChange={e => setUrl(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary btn-lg flex items-center gap-1.5"
              style={{
                height: '44px',
                transition: 'background-color 150ms ease',
                boxShadow: 'none',
              }}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? (
                <Loader2 style={{ width: 15, height: 15 }} className="animate-spin" />
              ) : (
                <>
                  <span>Shorten</span>
                  <ArrowRight style={{ width: 14, height: 14, strokeWidth: 2 }} />
                </>
              )}
            </button>
          </div>

          {/* Advanced options toggle + status pill */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setShow(v => !v)}
              className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md transition-all"
              style={{
                color: showAdvanced ? 'var(--color-foreground)' : 'var(--color-foreground-muted)',
                background: showAdvanced ? 'var(--color-surface-overlay)' : 'transparent',
                border: '1px solid',
                borderColor: showAdvanced ? 'var(--color-border-strong)' : 'var(--color-border)',
              }}
            >
              {showAdvanced ? (
                <ChevronUp style={{ width: 12, height: 12, strokeWidth: 2 }} />
              ) : (
                <ChevronDown style={{ width: 12, height: 12, strokeWidth: 2 }} />
              )}
              <span>Advanced options</span>
              {(targetingRules.length > 0 || password || ogTitle) && (
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--color-primary)' }} />
              )}
            </button>

            {/* Standardized StatusPill */}
            <div
              className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md"
              style={{
                background: 'rgba(16, 185, 129, 0.07)',
                border: '1px solid rgba(16, 185, 129, 0.16)',
                color: 'var(--color-foreground-muted)',
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: 'var(--color-success)' }} />
              <span>SSRF & URL protection active</span>
            </div>
          </div>

          {/* Advanced drawer with Tab selection */}
          {showAdvanced && (
            <div
              className="pt-3 border-t space-y-4 animate-fadeIn"
              style={{ borderColor: 'var(--color-border)' }}
            >
              {/* Tab Navigation */}
              <div className="flex items-center gap-1 p-1 rounded-lg" style={{ background: 'var(--color-surface-raised)' }}>
                <button
                  type="button"
                  onClick={() => setActiveTab('general')}
                  className="text-xs px-3 py-1.5 rounded-md font-medium transition-all"
                  style={{
                    background: activeTab === 'general' ? 'var(--color-surface-overlay)' : 'transparent',
                    color: activeTab === 'general' ? 'var(--color-foreground)' : 'var(--color-foreground-muted)',
                  }}
                >
                  General & Security
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('utm')}
                  className="text-xs px-3 py-1.5 rounded-md font-medium flex items-center gap-1 transition-all"
                  style={{
                    background: activeTab === 'utm' ? 'var(--color-surface-overlay)' : 'transparent',
                    color: activeTab === 'utm' ? 'var(--color-foreground)' : 'var(--color-foreground-muted)',
                  }}
                >
                  <Target style={{ width: 12, height: 12, strokeWidth: 1.75 }} />
                  UTM Builder
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('targeting')}
                  className="text-xs px-3 py-1.5 rounded-md font-medium flex items-center gap-1 transition-all"
                  style={{
                    background: activeTab === 'targeting' ? 'var(--color-surface-overlay)' : 'transparent',
                    color: activeTab === 'targeting' ? 'var(--color-foreground)' : 'var(--color-foreground-muted)',
                  }}
                >
                  <Globe2 style={{ width: 12, height: 12, strokeWidth: 1.75 }} />
                  Smart Targeting {targetingRules.length > 0 && `(${targetingRules.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('opengraph')}
                  className="text-xs px-3 py-1.5 rounded-md font-medium flex items-center gap-1 transition-all"
                  style={{
                    background: activeTab === 'opengraph' ? 'var(--color-surface-overlay)' : 'transparent',
                    color: activeTab === 'opengraph' ? 'var(--color-foreground)' : 'var(--color-foreground-muted)',
                  }}
                >
                  <Share2 style={{ width: 12, height: 12, strokeWidth: 1.75 }} />
                  Social Preview (OG)
                </button>
              </div>

              {/* Tab 1: General & Security */}
              {activeTab === 'general' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-fadeIn">
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--color-foreground-muted)' }}>
                      Custom Vanity Slug
                    </label>
                    <input
                      className="input font-mono text-xs"
                      placeholder="launch-2026"
                      value={slug}
                      onChange={e => setSlug(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--color-foreground-muted)' }}>
                      Branded Custom Domain
                    </label>
                    <select
                      className="input text-xs"
                      value={domainId}
                      onChange={e => setDomainId(e.target.value)}
                      style={{ cursor: 'pointer' }}
                    >
                      <option value="">Default (localhost:8080)</option>
                      {domains.filter(d => d.is_verified).map(d => (
                        <option key={d.id} value={d.id}>{d.domain}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1 flex items-center gap-1" style={{ color: 'var(--color-foreground-muted)' }}>
                      <Lock style={{ width: 11, height: 11, strokeWidth: 1.75 }} />
                      <span>Password Protection (optional)</span>
                    </label>
                    <input
                      type="password"
                      className="input text-xs"
                      placeholder="Secret access passcode"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--color-foreground-muted)' }}>
                      Custom Expired Fallback URL (optional)
                    </label>
                    <input
                      type="url"
                      className="input font-mono text-xs"
                      placeholder="https://mysite.com/offer-ended"
                      value={expiredUrl}
                      onChange={e => setExpiredUrl(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--color-foreground-muted)' }}>
                      Title / Reference Tag
                    </label>
                    <input
                      className="input text-xs"
                      placeholder="Marketing Campaign Link"
                      value={title}
                      onChange={e => setTitle(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--color-foreground-muted)' }}>
                      Expiration Date (optional)
                    </label>
                    <input
                      type="datetime-local"
                      className="input text-xs"
                      value={expiresAt}
                      onChange={e => setExpiresAt(e.target.value)}
                      style={{ colorScheme: 'dark' }}
                    />
                  </div>
                </div>
              )}

              {/* Tab 2: UTM Campaign Builder */}
              {activeTab === 'utm' && (
                <div className="animate-fadeIn">
                  <UTMBuilder baseUrl={url} onUrlChange={setUrl} />
                </div>
              )}

              {/* Tab 3: Smart Targeting */}
              {activeTab === 'targeting' && (
                <div className="animate-fadeIn">
                  <TargetingRulesEditor rules={targetingRules} onChange={setTargetingRules} />
                </div>
              )}

              {/* Tab 4: OpenGraph Social Previews */}
              {activeTab === 'opengraph' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-fadeIn">
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: 'var(--color-foreground-muted)' }}>
                        Social Card Title (og:title)
                      </label>
                      <input
                        className="input text-xs"
                        placeholder="e.g. Introducing FFASTLINK 2.0"
                        value={ogTitle}
                        onChange={e => setOgTitle(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: 'var(--color-foreground-muted)' }}>
                        Social Card Description (og:description)
                      </label>
                      <textarea
                        className="input text-xs w-full py-2"
                        rows={2}
                        placeholder="Custom preview snippet shown in social shares"
                        value={ogDesc}
                        onChange={e => setOgDesc(e.target.value)}
                        style={{ height: 'auto', resize: 'vertical' }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: 'var(--color-foreground-muted)' }}>
                        Social Card Image URL (og:image)
                      </label>
                      <input
                        type="url"
                        className="input font-mono text-xs"
                        placeholder="https://mysite.com/og-banner.png"
                        value={ogImage}
                        onChange={e => setOgImage(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <SocialPreviewCard
                      title={ogTitle || title}
                      description={ogDesc}
                      image={ogImage}
                      url={url}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Error feedback */}
          {error && (
            <div
              className="rounded-lg px-3.5 py-2.5 text-xs animate-fadeIn"
              style={{
                background: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.22)',
                color: 'var(--color-danger)',
              }}
            >
              {error}
            </div>
          )}

          {/* Success result */}
          {result && (
            <div
              className="rounded-xl p-3.5 animate-fadeIn"
              style={{
                background: 'var(--color-primary-subtle)',
                border: '1px solid rgba(45, 212, 191, 0.25)',
                boxShadow: '0 4px 16px -2px rgba(45, 212, 191, 0.12)',
              }}
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-[11px] font-medium" style={{ color: 'var(--color-foreground-muted)' }}>
                    Short link generated {result.is_password_protected && '🔒 (Password Protected)'}
                  </div>
                  <div
                    className="font-mono font-semibold flex items-center gap-2"
                    style={{ color: 'var(--color-primary)', fontSize: '0.875rem' }}
                  >
                    <span className="truncate">{result.short_url}</span>
                    <a
                      href={result.short_url}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: 'var(--color-foreground-muted)', flexShrink: 0 }}
                    >
                      <ExternalLink style={{ width: 13, height: 13, strokeWidth: 1.75 }} />
                    </a>
                  </div>
                  <div className="text-[11px] truncate max-w-sm" style={{ color: 'var(--color-foreground-muted)' }}>
                    → {result.original_url}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={`/api/v1/links/${result.id}/qr?size=256`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-ghost btn-sm"
                  >
                    <QrCode style={{ width: 13, height: 13, strokeWidth: 1.75 }} />
                    QR
                  </a>
                  <button onClick={handleCopy} className={cn('btn btn-sm', copied ? 'btn-ghost' : 'btn-primary')}>
                    {copied ? (
                      <Check style={{ width: 13, height: 13, strokeWidth: 2.5, color: 'var(--color-success)' }} />
                    ) : (
                      <Copy style={{ width: 13, height: 13, strokeWidth: 1.75 }} />
                    )}
                    {copied ? 'Copied' : 'Copy'}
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
