import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { deleteLink, updateLink, getQRCodeUrl } from '../lib/api';
import { BarChart3, Copy, Trash2, ToggleLeft, ToggleRight, QrCode, ExternalLink, Check, ChevronRight, Link2 } from 'lucide-react';
import { cn, formatNumber, relativeTime, truncate } from '../lib/utils';
import { useNavigate } from 'react-router-dom';

function LinkRow({ link, onDelete }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  const toggleMutation = useMutation({
    mutationFn: () => updateLink(link.id, { is_active: !link.is_active }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['links'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteLink(link.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['links'] });
      onDelete?.();
    },
  });

  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(link.short_url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <tr>
      <td>
        <div className="space-y-0.5">
          {link.title && (
            <div className="font-medium text-sm" style={{ color: 'var(--color-foreground)' }}>
              {link.title}
            </div>
          )}
          <a
            href={link.short_url}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-xs flex items-center gap-1 hover:underline"
            style={{ color: 'var(--color-primary)' }}
            onClick={e => e.stopPropagation()}
          >
            {link.short_url}
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
          <div className="text-xs truncate max-w-xs" style={{ color: 'var(--color-foreground-muted)' }}>
            {truncate(link.original_url, 50)}
          </div>
        </div>
      </td>

      <td>
        <span className={cn('badge', link.is_active ? 'badge-success' : 'badge-muted')}>
          <span className={cn('w-1.5 h-1.5 rounded-full', link.is_active ? 'bg-emerald-500' : 'bg-gray-500')} />
          {link.is_active ? 'Active' : 'Paused'}
        </span>
      </td>

      <td>
        <div className="font-semibold text-sm" style={{ color: 'var(--color-foreground)' }}>
          {formatNumber(link.clicks_count)}
        </div>
        <div className="text-xs" style={{ color: 'var(--color-foreground-muted)' }}>clicks</div>
      </td>

      <td>
        <div className="text-xs" style={{ color: 'var(--color-foreground-muted)' }}>
          {relativeTime(link.created_at)}
        </div>
      </td>

      <td>
        <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
          {/* Copy */}
          <button
            className="btn btn-ghost btn-sm"
            style={{ padding: '0 8px' }}
            onClick={handleCopy}
            data-tooltip="Copy short link"
          >
            {copied ? <Check className="w-3.5 h-3.5" style={{ color: 'var(--color-success)' }} /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          {/* QR */}
          <a
            href={getQRCodeUrl(link.id)}
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost btn-sm"
            style={{ padding: '0 8px' }}
            data-tooltip="Download QR"
          >
            <QrCode className="w-3.5 h-3.5" />
          </a>

          {/* Analytics */}
          <button
            className="btn btn-ghost btn-sm"
            style={{ padding: '0 8px' }}
            onClick={() => navigate(`/analytics?id=${link.id}`)}
            data-tooltip="View analytics"
          >
            <BarChart3 className="w-3.5 h-3.5" />
          </button>

          {/* Toggle active */}
          <button
            className="btn btn-ghost btn-sm"
            style={{ padding: '0 8px' }}
            onClick={() => toggleMutation.mutate()}
            data-tooltip={link.is_active ? 'Pause link' : 'Activate link'}
          >
            {link.is_active
              ? <ToggleRight className="w-3.5 h-3.5" style={{ color: 'var(--color-success)' }} />
              : <ToggleLeft className="w-3.5 h-3.5" />
            }
          </button>

          {/* Delete */}
          <button
            className="btn btn-ghost btn-sm"
            style={{ padding: '0 8px', color: 'var(--color-danger)' }}
            onClick={() => {
              if (confirm('Delete this link? This cannot be undone.')) deleteMutation.mutate();
            }}
            data-tooltip="Delete link"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <ChevronRight className="w-3.5 h-3.5 ml-1" style={{ color: 'var(--color-foreground-faint)' }} />
        </div>
      </td>
    </tr>
  );
}

export default function LinksTable({ links = [], isLoading }) {
  if (isLoading) {
    return (
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Link</th>
              <th>Status</th>
              <th>Clicks</th>
              <th>Created</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 5 }).map((_, i) => (
              <tr key={i}>
                <td colSpan={5}>
                  <div className="h-10 rounded animate-pulse-slow" style={{ background: 'var(--color-surface-3)' }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (!links.length) {
    return (
      <div
      className="rounded-2xl flex flex-col items-center justify-center py-20 text-center"
      style={{ border: '1px dashed var(--color-border)' }}
    >
      <div
        className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
        style={{ background: 'var(--color-primary-muted)', color: 'var(--color-primary)' }}
      >
        <Link2 style={{ width: 20, height: 20, strokeWidth: 1.75 }} />
      </div>
      <div className="font-semibold mb-1" style={{ color: 'var(--color-foreground)' }}>No links yet</div>
      <div className="text-sm max-w-xs" style={{ color: 'var(--color-foreground-muted)' }}>
        Create your first short link using the form above.
      </div>
    </div>
    );
  }

  return (
    <div className="table-wrapper animate-fadeIn">
      <table>
        <thead>
          <tr>
            <th>Link</th>
            <th>Status</th>
            <th>Clicks</th>
            <th>Created</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {links.map(link => <LinkRow key={link.id} link={link} />)}
        </tbody>
      </table>
    </div>
  );
}
