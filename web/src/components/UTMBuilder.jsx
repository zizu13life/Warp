import { useState, useEffect } from 'react';
import { Target, Sparkles, Copy, Check } from 'lucide-react';

const PRESETS = [
  { label: 'Google Search', source: 'google', medium: 'cpc', campaign: 'brand_search' },
  { label: 'X / Twitter', source: 'twitter', medium: 'social', campaign: 'launch' },
  { label: 'Newsletter', source: 'newsletter', medium: 'email', campaign: 'weekly_digest' },
  { label: 'ProductHunt', source: 'producthunt', medium: 'referral', campaign: 'launch_day' },
  { label: 'LinkedIn', source: 'linkedin', medium: 'social', campaign: 'thought_leadership' },
];

export default function UTMBuilder({ baseUrl, onUrlChange }) {
  const [source, setSource]     = useState('');
  const [medium, setMedium]     = useState('');
  const [campaign, setCampaign] = useState('');
  const [term, setTerm]         = useState('');
  const [content, setContent]   = useState('');
  const [copied, setCopied]     = useState(false);

  // Apply preset values
  const applyPreset = (p) => {
    setSource(p.source);
    setMedium(p.medium);
    setCampaign(p.campaign);
  };

  // Build full parameterized destination URL
  useEffect(() => {
    if (!baseUrl || !baseUrl.trim()) return;

    try {
      // Parse base without throwing on relative URLs
      const url = new URL(baseUrl.startsWith('http') ? baseUrl : `https://${baseUrl}`);
      if (source.trim())   url.searchParams.set('utm_source', source.trim());
      else url.searchParams.delete('utm_source');

      if (medium.trim())   url.searchParams.set('utm_medium', medium.trim());
      else url.searchParams.delete('utm_medium');

      if (campaign.trim()) url.searchParams.set('utm_campaign', campaign.trim());
      else url.searchParams.delete('utm_campaign');

      if (term.trim())     url.searchParams.set('utm_term', term.trim());
      else url.searchParams.delete('utm_term');

      if (content.trim())  url.searchParams.set('utm_content', content.trim());
      else url.searchParams.delete('utm_content');

      onUrlChange?.(url.toString());
    } catch {
      // Ignore invalid URL parsing while typing
    }
  }, [baseUrl, source, medium, campaign, term, content]);

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--color-foreground)' }}>
          <Target style={{ width: 13, height: 13, strokeWidth: 1.75, color: 'var(--color-primary)' }} />
          <span>UTM Campaign Attribution Builder</span>
        </div>
      </div>

      {/* Preset Quick-Buttons */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-medium" style={{ color: 'var(--color-foreground-faint)' }}>
          Quick Campaign Templates:
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p)}
              className="text-[11px] px-2 py-1 rounded-md font-medium flex items-center gap-1 transition-all"
              style={{
                background: 'var(--color-surface-raised)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-foreground-muted)',
              }}
            >
              <Sparkles style={{ width: 10, height: 10, strokeWidth: 1.75, color: 'var(--color-primary)' }} />
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* UTM Parameter Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--color-foreground-muted)' }}>
            Campaign Source <span style={{ color: 'var(--color-danger)' }}>*</span>
          </label>
          <input
            className="input font-mono text-xs"
            placeholder="google, twitter, newsletter"
            value={source}
            onChange={e => setSource(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--color-foreground-muted)' }}>
            Campaign Medium
          </label>
          <input
            className="input font-mono text-xs"
            placeholder="cpc, social, email"
            value={medium}
            onChange={e => setMedium(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--color-foreground-muted)' }}>
            Campaign Name
          </label>
          <input
            className="input font-mono text-xs"
            placeholder="summer_sale, launch_2026"
            value={campaign}
            onChange={e => setCampaign(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--color-foreground-muted)' }}>
            Campaign Term (optional)
          </label>
          <input
            className="input font-mono text-xs"
            placeholder="keywords, targeting audience"
            value={term}
            onChange={e => setTerm(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--color-foreground-muted)' }}>
            Campaign Content (optional)
          </label>
          <input
            className="input font-mono text-xs"
            placeholder="logolink, banner_sidebar"
            value={content}
            onChange={e => setContent(e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
