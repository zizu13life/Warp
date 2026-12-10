import { useDeployment } from '../lib/deployment';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { deleteLink, updateLink, getQRCodeUrl } from '../lib/api';
import { BarChart3, Copy, Trash2, ToggleLeft, ToggleRight, QrCode, ExternalLink, Check, Link2, Lock, Globe2 } from 'lucide-react';
import { cn, formatNumber, relativeTime, truncate } from '../lib/utils';
import { useNavigate } from 'react-router-dom';

function LinkRow({ link, onDelete }) {
  const deployment = useDeployment();
  const origins = deployment?.link_origins ?? {};
  const [selectedHost, setSelectedHost] = useState('');
  const origin = origins[selectedHost];
  const shareURL = origin ? `${origin}/${link.short_code}` : link.short_url;
  const [editing, setEditing] = useState(false);
  const [destination, setDestination] = useState(link.original_url);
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

  const editMutation = useMutation({
    mutationFn: () => updateLink(link.id, { original_url: destination.trim() }),
    onSuccess: () => {
      setEditing(false);
      qc.invalidateQueries({ queryKey: ['links'] });
    },
  });

  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(shareURL);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <tr className="group/row">
      <td>
        <div className="space-y-0.5">
          {link.title && (
            <div className="font-semibold text-xs" style={{ color: 'var(--color-foreground)' }}>
              {link.title}
            </div>
          )}
          <a
            href={shareURL}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-xs flex items-center gap-1 hover:underline"
            style={{ color: 'var(--color-primary)' }}
            onClick={e => e.stopPropagation()}
          >
            {shareURL}
            <ExternalLink style={{ width: 11, height: 11, strokeWidth: 1.75, opacity: 0.6 }} />
          </a>
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            <div className="text-[11px] truncate max-w-xs" style={{ color: 'var(--color-foreground-muted)' }}>
              {truncate(link.original_url, 40)}
            </div>
            {link.is_password_protected && (
              <span
                title="Password Protected"
                className="flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded"
                style={{ background: 'rgba(99,102,241,0.1)', color: 'var(--color-primary)', border: '1px solid rgba(99,102,241,0.2)' }}
              >
                <Lock style={{ width: 9, height: 9, strokeWidth: 2 }} />
                <span>Protected</span>
              </span>
            )}
            {link.targeting_rules && link.targeting_rules.length > 0 && (
              <span
                title={`${link.targeting_rules.length} routing rule${link.targeting_rules.length > 1 ? 's' : ''}`}
                className="flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded"
                style={{ background: 'rgba(16,185,129,0.08)', color: 'var(--color-success)', border: '1px solid rgba(16,185,129,0.18)' }}
              >
                <Globe2 style={{ width: 9, height: 9, strokeWidth: 2 }} />
                <span>{link.targeting_rules.length} rule{link.targeting_rules.length > 1 ? 's' : ''}</span>
              </span>
            )}
            {link.tags && link.tags.map(t => (
              <span
                key={t}
                className="text-[10px] px-1.5 py-0.2 rounded font-mono"
                style={{ background: 'var(--color-surface-raised)', color: 'var(--color-foreground-faint)', border: '1px solid var(--color-border)' }}
              >
                #{t}
              </span>
            ))}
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
        <div className="font-semibold text-xs tabular-nums" style={{ color: 'var(--color-foreground)' }}>
          {formatNumber(link.clicks_count)}
        </div>
        <div className="text-[10px]" style={{ color: 'var(--color-foreground-muted)' }}>clicks</div>
      </td>

      <td>
        <div className="text-xs" style={{ color: 'var(--color-foreground-muted)' }}>
          {relativeTime(link.created_at)}
        </div>
      </td>

      <td>
        <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
          {Object.keys(origins).length > 1 && (
            <select aria-label={`Share domain for ${link.short_code}`}
              value={selectedHost || new URL(deployment.default_origin).host}
              onChange={event => setSelectedHost(event.target.value)}>
              {Object.keys(origins).sort().map(host => <option key={host}>{host}</option>)}
            </select>
          )}
          <button className="btn btn-ghost btn-sm" onClick={() => {
            setDestination(link.original_url);
            editMutation.reset();
            setEditing(!editing);
          }}>Edit</button>
          {/* Copy */}
          <button
            className="btn btn-ghost btn-sm"
            style={{ padding: '0 7px' }}
            onClick={handleCopy}
            title="Copy short link"
          >
            {copied ? (
              <Check style={{ width: 13, height: 13, strokeWidth: 2.5, color: 'var(--color-success)' }} />
            ) : (
              <Copy style={{ width: 13, height: 13, strokeWidth: 1.75 }} />
            )}
          </button>

          {/* QR Code */}
          <a
            href={getQRCodeUrl(link.id, 256, selectedHost)}
            download={`qr-${link.short_code}.png`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost btn-sm"
            style={{ padding: '0 7px' }}
            title="Download QR code"
          >
            <QrCode style={{ width: 13, height: 13, strokeWidth: 1.75 }} />
          </a>

          {/* Analytics Navigation */}
          <button
            className="btn btn-ghost btn-sm"
            style={{ padding: '0 7px' }}
            onClick={() => navigate(`/analytics?id=${link.id}`)}
            title="View link analytics"
          >
            <BarChart3 style={{ width: 13, height: 13, strokeWidth: 1.75 }} />
          </button>

          {/* Toggle Active / Pause */}
          <button
            className="btn btn-ghost btn-sm"
            style={{ padding: '0 7px' }}
            onClick={() => toggleMutation.mutate()}
            title={link.is_active ? 'Pause link' : 'Activate link'}
          >
            {link.is_active ? (
              <ToggleRight style={{ width: 15, height: 15, strokeWidth: 1.75, color: 'var(--color-success)' }} />
            ) : (
              <ToggleLeft style={{ width: 15, height: 15, strokeWidth: 1.75 }} />
            )}
          </button>

          {/* Delete Link */}
          <button
            className="btn btn-ghost btn-sm"
            style={{ padding: '0 7px', color: 'var(--color-danger)' }}
            onClick={() => {
              if (confirm('Delete this link? This will immediately purge its Redis cache.')) deleteMutation.mutate();
            }}
            title="Delete link"
          >
            <Trash2 style={{ width: 13, height: 13, strokeWidth: 1.75 }} />
          </button>
        </div>
        {editing && (
          <form className="flex flex-wrap items-center gap-1" onSubmit={event => {
            event.preventDefault();
            editMutation.mutate();
          }}>
            <input aria-label="New destination URL" type="url" required
              value={destination} onChange={event => setDestination(event.target.value)} />
            <button className="btn btn-ghost btn-sm" disabled={editMutation.isPending}>Save</button>
            {editMutation.isError && <span role="alert">{editMutation.error.response?.data?.error || 'Could not update link.'}</span>}
          </form>
        )}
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
            {Array.from({ length: 4 }).map((_, i) => (
              <tr key={i}>
                <td colSpan={5} className="py-3 px-4">
                  <div className="h-9 rounded-md skeleton-shimmer" />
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
        className="rounded-2xl flex flex-col items-center justify-center py-16 text-center card"
        style={{ border: '1px dashed var(--color-border)' }}
      >
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center mb-3"
          style={{ background: 'var(--color-primary-muted)', color: 'var(--color-primary)' }}
        >
          <Link2 style={{ width: 18, height: 18, strokeWidth: 1.75 }} />
        </div>
        <div className="font-semibold text-sm mb-0.5" style={{ color: 'var(--color-foreground)' }}>
          No links shortened yet
        </div>
        <div className="text-xs max-w-xs" style={{ color: 'var(--color-foreground-muted)' }}>
          Create your first short link using the bar above.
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
