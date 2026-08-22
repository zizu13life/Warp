import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { bulkCreateLinks } from '../lib/api';
import { Layers, X, Loader2, Check, Copy, AlertCircle, ExternalLink } from 'lucide-react';

export default function BulkCreateModal({ isOpen, onClose }) {
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [createdLinks, setCreatedLinks] = useState([]);
  const [copiedAll, setCopiedAll] = useState(false);
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: bulkCreateLinks,
    onSuccess: (data) => {
      setCreatedLinks(data.links || []);
      setError('');
      qc.invalidateQueries({ queryKey: ['links'] });
    },
    onError: (err) => {
      setError(err.response?.data?.error || 'Failed to process bulk link creation');
    },
  });

  if (!isOpen) return null;

  const handleBulkSubmit = (e) => {
    e.preventDefault();
    setError('');
    setCreatedLinks([]);

    const lines = text
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setError('Please paste at least one valid destination URL.');
      return;
    }

    if (lines.length > 100) {
      setError('Bulk creation limit is 100 links per batch.');
      return;
    }

    const tags = tagsInput
      .split(',')
      .map(t => t.trim())
      .filter(Boolean);

    const requests = lines.map(line => {
      // Support comma-separated URL and vanity slug (e.g. "https://example.com, custom-slug")
      const parts = line.split(/[,\t]/).map(p => p.trim());
      return {
        original_url: parts[0],
        custom_slug: parts[1] || undefined,
        tags: tags.length > 0 ? tags : undefined,
      };
    });

    mutation.mutate(requests);
  };

  const handleCopyAll = () => {
    if (!createdLinks.length) return;
    const allUrls = createdLinks.map(l => l.short_url).join('\n');
    navigator.clipboard.writeText(allUrls);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  return (
    <div className="modal-backdrop animate-fadeIn">
      <div
        className="modal-box max-w-xl w-full p-6 space-y-4"
        style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border-strong)',
          boxShadow: '0 24px 64px -12px rgba(0,0,0,0.6)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ background: 'rgba(99, 102, 241, 0.12)', color: 'var(--color-primary)' }}
            >
              <Layers style={{ width: 16, height: 16, strokeWidth: 1.75 }} />
            </div>
            <div>
              <h3 className="text-sm font-bold" style={{ color: 'var(--color-foreground)' }}>
                Bulk Link Shortener
              </h3>
              <p className="text-xs" style={{ color: 'var(--color-foreground-muted)' }}>
                Paste up to 100 URLs to shorten in a single atomic batch
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md transition-colors"
            style={{ color: 'var(--color-foreground-muted)' }}
          >
            <X style={{ width: 16, height: 16, strokeWidth: 2 }} />
          </button>
        </div>

        {!createdLinks.length ? (
          <form onSubmit={handleBulkSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-foreground-muted)' }}>
                Destination URLs (one per line, optional comma for slug)
              </label>
              <textarea
                className="input font-mono text-xs w-full py-2.5 leading-relaxed"
                rows={7}
                required
                placeholder="https://example.com/page-1&#10;https://example.com/page-2, custom-slug&#10;https://docs.site.com/reference"
                value={text}
                onChange={e => setText(e.target.value)}
                style={{ height: 'auto', resize: 'vertical' }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-foreground-muted)' }}>
                Apply Tags to Batch (comma separated, optional)
              </label>
              <input
                className="input text-xs"
                placeholder="marketing, launch-2026, partners"
                value={tagsInput}
                onChange={e => setTagsInput(e.target.value)}
              />
            </div>

            {error && (
              <div
                className="rounded-lg p-3 text-xs flex items-center gap-2"
                style={{
                  background: 'rgba(239,68,68,0.08)',
                  border: '1px solid rgba(239,68,68,0.22)',
                  color: 'var(--color-danger)',
                }}
              >
                <AlertCircle style={{ width: 14, height: 14, strokeWidth: 2, shrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="btn btn-ghost btn-sm">
                Cancel
              </button>
              <button
                type="submit"
                disabled={mutation.isPending}
                className="btn btn-primary btn-sm flex items-center gap-1.5"
              >
                {mutation.isPending ? (
                  <Loader2 style={{ width: 14, height: 14 }} className="animate-spin" />
                ) : (
                  <span>Shorten Batch</span>
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: 'var(--color-success)' }}>
                ✓ Generated {createdLinks.length} short links successfully
              </span>
              <button
                onClick={handleCopyAll}
                className="btn btn-primary btn-sm flex items-center gap-1.5"
              >
                {copiedAll ? (
                  <Check style={{ width: 13, height: 13, strokeWidth: 2.5 }} />
                ) : (
                  <Copy style={{ width: 13, height: 13, strokeWidth: 1.75 }} />
                )}
                <span>{copiedAll ? 'Copied All' : 'Copy All URLs'}</span>
              </button>
            </div>

            {/* Results Table */}
            <div
              className="rounded-lg border overflow-hidden max-h-64 overflow-y-auto"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <table className="table w-full text-xs">
                <thead>
                  <tr style={{ background: 'var(--color-surface-raised)' }}>
                    <th className="py-2 px-3">Short URL</th>
                    <th className="py-2 px-3">Destination</th>
                  </tr>
                </thead>
                <tbody>
                  {createdLinks.map((l) => (
                    <tr key={l.id} className="border-t" style={{ borderColor: 'var(--color-border)' }}>
                      <td className="py-2 px-3 font-mono font-medium" style={{ color: 'var(--color-primary)' }}>
                        <a href={l.short_url} target="_blank" rel="noreferrer" className="hover:underline flex items-center gap-1">
                          {l.short_url}
                          <ExternalLink style={{ width: 10, height: 10 }} />
                        </a>
                      </td>
                      <td className="py-2 px-3 truncate max-w-xs" style={{ color: 'var(--color-foreground-muted)' }}>
                        {l.original_url}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-2">
              <button onClick={onClose} className="btn btn-ghost btn-sm">
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
