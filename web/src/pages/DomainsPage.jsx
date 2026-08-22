import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { listDomains, createDomain, verifyDomain, deleteDomain } from '../lib/api';
import { Globe, Plus, Check, X, Loader2, Copy, RefreshCw, Trash2, AlertCircle } from 'lucide-react';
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
    <div className="card p-5 card-hover animate-fadeIn">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: domain.is_verified ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.12)', color: domain.is_verified ? 'var(--color-success)' : 'var(--color-warning)' }}>
            {domain.is_verified ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-sm" style={{ color: 'var(--color-foreground)' }}>
              {domain.domain}
            </div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--color-foreground-muted)' }}>
              Added {relativeTime(domain.created_at)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={cn('badge', domain.is_verified ? 'badge-success' : 'badge-warning')}>
            {domain.is_verified ? 'Verified' : 'Pending'}
          </span>
        </div>
      </div>

      {/* DNS instructions for unverified domains */}
      {!domain.is_verified && (
        <div className="mt-4 rounded-xl p-4 space-y-3"
          style={{ background: 'rgba(245,158,11,0.05)', border: '1px solid rgba(245,158,11,0.15)' }}>
          <div className="text-xs font-semibold" style={{ color: 'var(--color-warning)' }}>
            DNS Verification Required
          </div>
          <div className="text-xs space-y-1" style={{ color: 'var(--color-foreground-muted)' }}>
            <div>Add a TXT record to your DNS provider:</div>
            <div className="grid grid-cols-[60px_1fr] gap-x-3 gap-y-1 mt-2">
              <span className="font-medium" style={{ color: 'var(--color-foreground)' }}>Type:</span>
              <span className="font-mono">TXT</span>
              <span className="font-medium" style={{ color: 'var(--color-foreground)' }}>Name:</span>
              <span className="font-mono break-all">_shortpulse-verify.{domain.domain}</span>
              <span className="font-medium" style={{ color: 'var(--color-foreground)' }}>Value:</span>
              <div className="flex items-center gap-2 font-mono break-all">
                <span>{domain.verification_token}</span>
                <button className="btn btn-ghost btn-sm shrink-0" onClick={copyToken} style={{ padding: '0 6px', height: '22px' }}>
                  {copied ? <Check className="w-3 h-3" style={{ color: 'var(--color-success)' }} /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
            </div>
          </div>

          <button
            className="btn btn-ghost btn-sm"
            onClick={() => verifyMutation.mutate()}
            disabled={verifyMutation.isPending}
          >
            {verifyMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Check DNS Now
          </button>

          {verifyMutation.isError && (
            <div className="text-xs" style={{ color: 'var(--color-danger)' }}>
              {verifyMutation.error?.response?.data?.error || 'DNS verification failed — check your record.'}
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
          {deleteMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
          Remove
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
        <p className="text-sm mt-1" style={{ color: 'var(--color-foreground-muted)' }}>
          Use your own domain for branded short links. Verified with a DNS TXT record.
        </p>
      </div>

      {/* Add domain form */}
      <div className="card p-5">
        <h2 className="text-sm font-semibold mb-3" style={{ color: 'var(--color-foreground)' }}>Register a Domain</h2>
        <form onSubmit={handleAdd} className="flex gap-2">
          <div className="relative flex-1">
            <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
              style={{ color: 'var(--color-foreground-faint)' }} />
            <input
              className="input pl-9"
              placeholder="links.yourdomain.com"
              value={domainInput}
              onChange={e => setDomainInput(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={addMutation.isPending}>
            {addMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Plus className="w-4 h-4" /> Add Domain</>}
          </button>
        </form>
        {error && (
          <div className="mt-2 text-xs" style={{ color: 'var(--color-danger)' }}>{error}</div>
        )}
      </div>

      {/* Domain list */}
      {isLoading
        ? Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-32 rounded-xl animate-pulse-slow" style={{ background: 'var(--color-surface-2)' }} />
          ))
        : domains.length === 0
          ? (
            <div
              className="rounded-2xl flex flex-col items-center justify-center py-20 text-center"
              style={{ border: '1px dashed var(--color-border)' }}
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
                style={{ background: 'var(--color-primary-muted)', color: 'var(--color-primary)' }}
              >
                <Globe style={{ width: 20, height: 20, strokeWidth: 1.75 }} />
              </div>
              <div className="font-semibold mb-1" style={{ color: 'var(--color-foreground)' }}>No custom domains</div>
              <div className="text-sm max-w-xs" style={{ color: 'var(--color-foreground-muted)' }}>
                Add a domain above to start using branded short links.
              </div>
            </div>
          )
          : (
            <div className="space-y-3">
              {domains.map(d => <DomainCard key={d.id} domain={d} />)}
            </div>
          )
      }
    </div>
  );
}
