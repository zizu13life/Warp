import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { listDomains, createDomain, verifyDomain, deleteDomain } from '../lib/api';
import { Globe, Plus, Check, Loader2, Copy, RefreshCw, Trash2, AlertCircle } from 'lucide-react';
import { relativeTime, cn } from '../lib/utils';

function DomainCard({ domain, onDelete }) {
  const qc = useQueryClient();
  const [copied, setCopied] = useState(false);

  const verifyMutation = useMutation({
    mutationFn: () => verifyDomain(domain.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['domains'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteDomain(domain.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['domains'] });
      onDelete?.();
    },
  });

  const copyToken = () => {
    navigator.clipboard.writeText(domain.verification_token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="card p-4 card-hover animate-fadeIn">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{
              background: domain.is_verified ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)',
              color: domain.is_verified ? 'var(--color-success)' : 'var(--color-warning)',
            }}
          >
            {domain.is_verified ? (
              <Check style={{ width: 15, height: 15, strokeWidth: 2.25 }} />
            ) : (
              <AlertCircle style={{ width: 15, height: 15, strokeWidth: 1.75 }} />
            )}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-xs font-mono" style={{ color: 'var(--color-foreground)' }}>
              {domain.domain}
            </div>
            <div className="text-[11px] mt-0.5" style={{ color: 'var(--color-foreground-muted)' }}>
              Added {relativeTime(domain.created_at)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={cn('badge', domain.is_verified ? 'badge-success' : 'badge-warning')}>
            {domain.is_verified ? 'Verified' : 'Pending Verification'}
          </span>
        </div>
      </div>

      {/* DNS Challenge Box for Unverified Domains */}
      {!domain.is_verified && (
        <div
          className="mt-3 rounded-xl p-3.5 space-y-2.5"
          style={{
            background: 'rgba(245, 158, 11, 0.04)',
            border: '1px solid rgba(245, 158, 11, 0.18)',
          }}
        >
          <div className="text-xs font-semibold" style={{ color: 'var(--color-warning)' }}>
            DNS TXT Record Challenge
          </div>
          <div className="text-xs space-y-1" style={{ color: 'var(--color-foreground-muted)' }}>
            <div>Add this TXT record at your DNS provider:</div>
            <div className="grid grid-cols-[55px_1fr] gap-x-2 gap-y-1.5 mt-2 font-mono text-[11px]">
              <span className="font-medium" style={{ color: 'var(--color-foreground)' }}>Type:</span>
              <span>TXT</span>
              <span className="font-medium" style={{ color: 'var(--color-foreground)' }}>Host:</span>
              <span className="break-all" style={{ color: 'var(--color-foreground)' }}>_shortpulse-verify.{domain.domain}</span>
              <span className="font-medium" style={{ color: 'var(--color-foreground)' }}>Value:</span>
              <div className="flex items-center gap-2 break-all">
                <span style={{ color: 'var(--color-primary)' }}>{domain.verification_token}</span>
                <button
                  className="btn btn-ghost btn-sm shrink-0"
                  onClick={copyToken}
                  style={{ padding: '0 6px', height: '22px' }}
                >
                  {copied ? (
                    <Check style={{ width: 11, height: 11, strokeWidth: 2.5, color: 'var(--color-success)' }} />
                  ) : (
                    <Copy style={{ width: 11, height: 11, strokeWidth: 1.75 }} />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-1">
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => verifyMutation.mutate()}
              disabled={verifyMutation.isPending}
            >
              {verifyMutation.isPending ? (
                <Loader2 style={{ width: 12, height: 12 }} className="animate-spin" />
              ) : (
                <RefreshCw style={{ width: 12, height: 12, strokeWidth: 1.75 }} />
              )}
              <span>Verify DNS Now</span>
            </button>
          </div>

          {verifyMutation.isError && (
            <div className="text-xs text-red-400">
              {verifyMutation.error?.response?.data?.error || 'DNS verification failed — record not detected yet.'}
            </div>
          )}
        </div>
      )}

      {/* Delete button */}
      <div className="mt-3 flex justify-end">
        <button
          className="btn btn-danger btn-sm"
          onClick={() => {
            if (confirm(`Remove domain "${domain.domain}"?`)) deleteMutation.mutate();
          }}
          disabled={deleteMutation.isPending}
        >
          {deleteMutation.isPending ? (
            <Loader2 style={{ width: 12, height: 12 }} className="animate-spin" />
          ) : (
            <Trash2 style={{ width: 12, height: 12, strokeWidth: 1.75 }} />
          )}
          <span>Remove</span>
        </button>
      </div>
    </div>
  );
}

export default function DomainsPage() {
  const qc = useQueryClient();
  const [domainInput, setDomainInput] = useState('');
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['domains'],
    queryFn: listDomains,
    staleTime: 30_000,
  });
  const domains = data?.data ?? [];

  const addMutation = useMutation({
    mutationFn: createDomain,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['domains'] });
      setDomainInput('');
      setError('');
    },
    onError: (err) => {
      setError(err.response?.data?.error || 'Failed to register domain');
    },
  });

  const handleAdd = (e) => {
    e.preventDefault();
    if (!domainInput.trim()) return;
    addMutation.mutate({ domain: domainInput.trim() });
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--color-foreground)' }}>Custom Domains</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--color-foreground-muted)' }}>
          Branded link namespaces with automated DNS TXT verification challenges.
        </p>
      </div>

      {/* Add domain form */}
      <div className="card p-4">
        <h2 className="text-xs font-semibold mb-2" style={{ color: 'var(--color-foreground)' }}>
          Register Branded Domain
        </h2>
        <form onSubmit={handleAdd} className="flex gap-2">
          <div className="relative flex-1">
            <Globe
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                width: 14,
                height: 14,
                strokeWidth: 1.75,
                color: 'var(--color-foreground-faint)',
                pointerEvents: 'none',
              }}
            />
            <input
              className="input font-mono text-xs"
              style={{ paddingLeft: '38px' }}
              placeholder="links.yourbrand.com"
              value={domainInput}
              onChange={e => setDomainInput(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={addMutation.isPending}>
            {addMutation.isPending ? (
              <Loader2 style={{ width: 13, height: 13 }} className="animate-spin" />
            ) : (
              <>
                <Plus style={{ width: 13, height: 13, strokeWidth: 2 }} />
                <span>Add Domain</span>
              </>
            )}
          </button>
        </form>
        {error && (
          <div className="mt-2 text-xs text-red-400">{error}</div>
        )}
      </div>

      {/* Domain list */}
      {isLoading ? (
        Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="h-28 rounded-xl skeleton-shimmer" />
        ))
      ) : domains.length === 0 ? (
        <div
          className="rounded-2xl flex flex-col items-center justify-center py-16 text-center card"
          style={{ border: '1px dashed var(--color-border)' }}
        >
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center mb-3"
            style={{ background: 'var(--color-primary-muted)', color: 'var(--color-primary)' }}
          >
            <Globe style={{ width: 18, height: 18, strokeWidth: 1.75 }} />
          </div>
          <div className="font-semibold text-sm mb-0.5" style={{ color: 'var(--color-foreground)' }}>
            No custom domains registered
          </div>
          <div className="text-xs max-w-xs" style={{ color: 'var(--color-foreground-muted)' }}>
            Add your domain above to start creating branded short links.
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {domains.map(d => <DomainCard key={d.id} domain={d} />)}
        </div>
      )}
    </div>
  );
}
