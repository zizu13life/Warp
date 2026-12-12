import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Lock, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { unlockLink } from '../lib/api';

export default function UnlockPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await unlockLink(code, password);
      setSuccess(true);
      setTimeout(() => {
        window.location.assign(data.short_path + window.location.search);
      }, 900);
    } catch (err) {
      setError(err.response?.data?.error || 'Incorrect password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: 'var(--color-background)' }}
    >
      {/* Ambient glow */}
      <div
        className="absolute inset-0 pointer-events-none overflow-hidden"
        aria-hidden="true"
      >
        <div
          style={{
            position: 'absolute',
            top: '20%',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '600px',
            height: '400px',
            borderRadius: '50%',
            background: 'radial-gradient(ellipse at center, rgba(45,212,191,0.12) 0%, transparent 70%)',
            filter: 'blur(40px)',
          }}
        />
      </div>

      <div
        className="relative w-full max-w-md rounded-2xl p-8 card"
        style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border-strong)',
          boxShadow: '0 24px 64px -12px rgba(0,0,0,0.6), inset 0 1px 0 0 rgba(255,255,255,0.06)',
        }}
      >
        {/* Lock icon header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4"
            style={{
              background: success
                ? 'rgba(16,185,129,0.12)'
                : 'rgba(45,212,191,0.12)',
              border: `1px solid ${success ? 'rgba(16,185,129,0.25)' : 'rgba(45,212,191,0.25)'}`,
              transition: 'all 0.4s ease',
            }}
          >
            {success ? (
              <ShieldCheck
                style={{ width: 26, height: 26, strokeWidth: 1.75, color: 'var(--color-success)' }}
              />
            ) : (
              <Lock
                style={{ width: 24, height: 24, strokeWidth: 1.75, color: 'var(--color-primary)' }}
              />
            )}
          </div>
          <h1
            className="text-xl font-bold tracking-tight"
            style={{ color: 'var(--color-foreground)' }}
          >
            {success ? 'Redirecting you…' : 'Password Required'}
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--color-foreground-muted)' }}>
            {success
              ? 'Access granted. Sending you to your destination.'
              : (
                <>
                  This link{' '}
                  <span className="font-mono text-xs px-1.5 py-0.5 rounded" style={{ background: 'var(--color-surface-raised)', color: 'var(--color-primary)' }}>
                    /{code}
                  </span>{' '}
                  is password protected.
                </>
              )
            }
          </p>
        </div>

        {!success && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Password field */}
            <div className="relative">
              <input
                id="unlock-password"
                type={show ? 'text' : 'password'}
                required
                autoFocus
                className="input w-full"
                style={{ paddingRight: '44px', height: '46px' }}
                placeholder="Enter access password"
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShow(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--color-foreground-faint)' }}
                tabIndex={-1}
                aria-label={show ? 'Hide password' : 'Show password'}
              >
                {show ? (
                  <EyeOff style={{ width: 16, height: 16, strokeWidth: 1.75 }} />
                ) : (
                  <Eye style={{ width: 16, height: 16, strokeWidth: 1.75 }} />
                )}
              </button>
            </div>

            {error && (
              <div
                className="rounded-lg px-3.5 py-2.5 text-sm"
                style={{
                  background: 'rgba(239,68,68,0.08)',
                  border: '1px solid rgba(239,68,68,0.22)',
                  color: 'var(--color-danger)',
                }}
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !password}
              className="btn btn-primary w-full"
              style={{ height: '46px', fontSize: '0.875rem', fontWeight: 600 }}
            >
              {loading ? (
                <Loader2 style={{ width: 16, height: 16 }} className="animate-spin" />
              ) : (
                'Unlock & Continue'
              )}
            </button>
          </form>
        )}

        {success && (
          <div className="flex justify-center">
            <div className="flex items-center gap-2" style={{ color: 'var(--color-foreground-muted)', fontSize: '0.8125rem' }}>
              <Loader2 style={{ width: 14, height: 14 }} className="animate-spin" />
              <span>Taking you there…</span>
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-xs" style={{ color: 'var(--color-foreground-faint)' }}>
          Powered by{' '}
          <span className="font-semibold" style={{ color: 'var(--color-primary)' }}>FFASTLINK</span>
        </p>
      </div>
    </div>
  );
}
