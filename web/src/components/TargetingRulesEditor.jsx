import { useState } from 'react';
import { Globe2, Smartphone, Monitor, Trash2, Plus } from 'lucide-react';

const COUNTRY_OPTIONS = [
  { code: 'US', label: '🇺🇸 United States' },
  { code: 'GB', label: '🇬🇧 United Kingdom' },
  { code: 'CA', label: '🇨🇦 Canada' },
  { code: 'AU', label: '🇦🇺 Australia' },
  { code: 'PH', label: '🇵🇭 Philippines' },
  { code: 'SG', label: '🇸🇬 Singapore' },
  { code: 'JP', label: '🇯🇵 Japan' },
  { code: 'IN', label: '🇮🇳 India' },
  { code: 'DE', label: '🇩🇪 Germany' },
  { code: 'FR', label: '🇫🇷 France' },
  { code: 'BR', label: '🇧🇷 Brazil' },
  { code: 'MX', label: '🇲🇽 Mexico' },
  { code: 'NL', label: '🇳🇱 Netherlands' },
  { code: 'KR', label: '🇰🇷 South Korea' },
  { code: 'ID', label: '🇮🇩 Indonesia' },
];

const DEVICE_OPTIONS = [
  { value: 'mobile',  label: 'Mobile',  icon: Smartphone },
  { value: 'tablet',  label: 'Tablet',  icon: Smartphone },
  { value: 'desktop', label: 'Desktop', icon: Monitor },
];

export default function TargetingRulesEditor({ rules = [], onChange }) {
  const [type, setType] = useState('country');

  const addRule = () => {
    const newRule =
      type === 'country'
        ? { country: 'US', url: '' }
        : { device: 'mobile', url: '' };
    onChange([...rules, newRule]);
  };

  const removeRule = (i) => {
    onChange(rules.filter((_, idx) => idx !== i));
  };

  const updateRule = (i, patch) => {
    onChange(rules.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  };

  return (
    <div className="space-y-3">
      {/* Legend */}
      <div className="flex items-center justify-between">
        <h4
          className="text-xs font-semibold flex items-center gap-1.5"
          style={{ color: 'var(--color-foreground)' }}
        >
          <Globe2 style={{ width: 13, height: 13, strokeWidth: 1.75 }} />
          Smart Routing Rules
        </h4>
        <span className="text-[11px]" style={{ color: 'var(--color-foreground-muted)' }}>
          {rules.length} rule{rules.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Existing rules */}
      {rules.length > 0 && (
        <div className="space-y-2">
          {rules.map((rule, i) => (
            <div
              key={i}
              className="flex items-center gap-2 rounded-lg p-2.5"
              style={{
                background: 'var(--color-surface-raised)',
                border: '1px solid var(--color-border)',
              }}
            >
              {/* Rule type + value */}
              <div className="flex items-center gap-2 flex-1 min-w-0">
                {rule.country !== undefined ? (
                  <>
                    <Globe2
                      style={{ width: 13, height: 13, strokeWidth: 1.75, color: 'var(--color-primary)', flexShrink: 0 }}
                    />
                    <select
                      className="input text-xs"
                      style={{ height: '32px', padding: '0 8px', flex: '0 0 auto', width: '170px' }}
                      value={rule.country}
                      onChange={e => updateRule(i, { country: e.target.value })}
                    >
                      {COUNTRY_OPTIONS.map(c => (
                        <option key={c.code} value={c.code}>{c.label}</option>
                      ))}
                    </select>
                  </>
                ) : (
                  <>
                    <Smartphone
                      style={{ width: 13, height: 13, strokeWidth: 1.75, color: 'var(--color-primary)', flexShrink: 0 }}
                    />
                    <select
                      className="input text-xs"
                      style={{ height: '32px', padding: '0 8px', flex: '0 0 auto', width: '110px' }}
                      value={rule.device}
                      onChange={e => updateRule(i, { device: e.target.value })}
                    >
                      {DEVICE_OPTIONS.map(d => (
                        <option key={d.value} value={d.value}>{d.label}</option>
                      ))}
                    </select>
                  </>
                )}
                <span className="text-[11px]" style={{ color: 'var(--color-foreground-faint)' }}>→</span>
                <input
                  type="url"
                  className="input font-mono text-xs flex-1 min-w-0"
                  style={{ height: '32px', padding: '0 8px' }}
                  placeholder="https://destination.com"
                  value={rule.url}
                  onChange={e => updateRule(i, { url: e.target.value })}
                />
              </div>
              <button
                type="button"
                onClick={() => removeRule(i)}
                className="p-1.5 rounded-md transition-colors"
                style={{ color: 'var(--color-foreground-muted)' }}
                aria-label="Remove rule"
              >
                <Trash2 style={{ width: 13, height: 13, strokeWidth: 1.75 }} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add rule row */}
      <div className="flex items-center gap-2">
        <select
          className="input text-xs"
          style={{ height: '34px', padding: '0 8px', flex: '0 0 auto' }}
          value={type}
          onChange={e => setType(e.target.value)}
        >
          <option value="country">By Country</option>
          <option value="device">By Device</option>
        </select>
        <button
          type="button"
          onClick={addRule}
          className="btn btn-ghost btn-sm flex items-center gap-1.5"
          style={{ height: '34px', fontSize: '0.75rem' }}
        >
          <Plus style={{ width: 12, height: 12, strokeWidth: 2 }} />
          Add Rule
        </button>
      </div>

      {rules.length > 0 && (
        <p className="text-[11px]" style={{ color: 'var(--color-foreground-faint)' }}>
          Rules are evaluated in order. First matching rule wins.
        </p>
      )}
    </div>
  );
}
