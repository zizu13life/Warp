import { useState } from 'react';
import { Globe, MessageSquare } from 'lucide-react';

export default function SocialPreviewCard({ title, description, image, url }) {
  const [platform, setPlatform] = useState('twitter');

  const displayTitle = title || 'Your Page Title';
  const displayDesc = description || 'A concise description of the webpage content being shared via FFASTLINK short link.';
  const displayUrl = url ? url.replace(/^https?:\/\//, '').split('/')[0] : 'go.ffast.one';

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--color-foreground)' }}>
          <Globe style={{ width: 13, height: 13, strokeWidth: 1.75, color: 'var(--color-primary)' }} />
          <span>Social Media Card Preview</span>
        </div>
        <div className="flex items-center gap-1 p-0.5 rounded-lg" style={{ background: 'var(--color-surface-raised)' }}>
          <button
            type="button"
            onClick={() => setPlatform('twitter')}
            className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded font-medium transition-all"
            style={{
              background: platform === 'twitter' ? 'var(--color-surface-overlay)' : 'transparent',
              color: platform === 'twitter' ? 'var(--color-foreground)' : 'var(--color-foreground-muted)',
            }}
          >
            <svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
            X / Twitter
          </button>
          <button
            type="button"
            onClick={() => setPlatform('slack')}
            className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded font-medium transition-all"
            style={{
              background: platform === 'slack' ? 'var(--color-surface-overlay)' : 'transparent',
              color: platform === 'slack' ? 'var(--color-foreground)' : 'var(--color-foreground-muted)',
            }}
          >
            <MessageSquare style={{ width: 10, height: 10, strokeWidth: 2 }} />
            Slack / Discord
          </button>
        </div>
      </div>

      {platform === 'twitter' ? (
        /* Twitter / X Large Summary Card */
        <div
          className="rounded-xl overflow-hidden text-left"
          style={{
            background: '#000000',
            border: '1px solid var(--color-border-strong)',
            maxWidth: '100%',
          }}
        >
          {image ? (
            <div className="w-full h-36 bg-cover bg-center overflow-hidden" style={{ backgroundImage: `url(${image})` }} />
          ) : (
            <div
              className="w-full h-24 flex items-center justify-center text-xs font-mono"
              style={{ background: 'linear-gradient(135deg, rgba(45,212,191,0.12) 0%, rgba(139,92,246,0.06) 100%)', color: 'var(--color-foreground-muted)' }}
            >
              No preview image specified
            </div>
          )}
          <div className="p-3 space-y-1">
            <div className="text-[11px] font-mono" style={{ color: 'var(--color-foreground-faint)' }}>
              {displayUrl}
            </div>
            <div className="text-xs font-bold truncate" style={{ color: 'var(--color-foreground)' }}>
              {displayTitle}
            </div>
            <div className="text-[11px] line-clamp-2 leading-relaxed" style={{ color: 'var(--color-foreground-muted)' }}>
              {displayDesc}
            </div>
          </div>
        </div>
      ) : (
        /* Slack / Discord Embed Card */
        <div
          className="rounded-lg p-3 text-left border-l-4"
          style={{
            background: 'var(--color-surface-raised)',
            borderLeftColor: 'var(--color-primary)',
            borderTop: '1px solid var(--color-border)',
            borderRight: '1px solid var(--color-border)',
            borderBottom: '1px solid var(--color-border)',
          }}
        >
          <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-foreground-faint)' }}>
            {displayUrl}
          </div>
          <div className="text-xs font-bold mt-0.5" style={{ color: 'var(--color-primary)' }}>
            {displayTitle}
          </div>
          <div className="text-[11px] mt-1 line-clamp-2" style={{ color: 'var(--color-foreground-muted)' }}>
            {displayDesc}
          </div>
          {image && (
            <div
              className="mt-2 w-full h-28 rounded bg-cover bg-center"
              style={{ backgroundImage: `url(${image})` }}
            />
          )}
        </div>
      )}
    </div>
  );
}
