import { useDeployment } from '../lib/deployment';
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link2, BarChart3, Globe, Settings, Plus, Search, ExternalLink, Activity, ArrowRight } from 'lucide-react';

export default function CommandPalette({ isOpen, onClose }) {
  const deployment = useDeployment();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);

  const actions = [
    {
      id: 'links',
      label: 'Go to Links',
      description: 'Manage short links and view click metrics',
      icon: Link2,
      shortcut: 'L',
      perform: () => { navigate('/'); onClose(); },
    },
    {
      id: 'analytics',
      label: 'Go to Analytics',
      description: 'Inspect timeseries, geo, and device attribution',
      icon: BarChart3,
      shortcut: 'A',
      perform: () => { navigate('/analytics'); onClose(); },
    },
    ...(deployment?.custom_domains ? [{
      id: 'domains',
      label: 'Go to Custom Domains',
      description: 'Register & verify custom branded domains',
      icon: Globe,
      shortcut: 'D',
      perform: () => { navigate('/domains'); onClose(); },
    }] : []),
    {
      id: 'settings',
      label: 'Go to Settings & API Explorer',
      description: 'View system config and interactive API endpoints',
      icon: Settings,
      shortcut: 'S',
      perform: () => { navigate('/settings'); onClose(); },
    },
    {
      id: 'new-link',
      label: 'Create new short link',
      description: 'Jump to the link creator form',
      icon: Plus,
      shortcut: 'N',
      perform: () => {
        navigate('/');
        onClose();
        setTimeout(() => {
          const input = document.querySelector('input[type="url"]');
          if (input) input.focus();
        }, 100);
      },
    },
    {
      id: 'health',
      label: 'Check API health endpoint',
      description: 'Open backend /healthz in new tab',
      icon: Activity,
      perform: () => {
        window.open('http://localhost:8080/healthz', '_blank');
        onClose();
      },
    },
  ];

  const filteredActions = actions.filter(a =>
    a.label.toLowerCase().includes(query.toLowerCase()) ||
    a.description.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % (filteredActions.length || 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + filteredActions.length) % (filteredActions.length || 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredActions[selectedIndex]) {
          filteredActions[selectedIndex].perform();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedIndex, filteredActions, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] px-4"
      style={{ background: 'rgba(4, 5, 8, 0.75)', backdropFilter: 'blur(8px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl overflow-hidden animate-scaleIn"
        style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border-strong)',
          boxShadow: '0 24px 64px -12px rgba(0, 0, 0, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div
          className="flex items-center gap-3 px-4 py-3 border-b"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <Search style={{ width: 16, height: 16, strokeWidth: 1.75, color: 'var(--color-foreground-muted)' }} />
          <input
            ref={inputRef}
            type="text"
            placeholder="Type a command or jump to page..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            className="w-full bg-transparent border-none outline-none text-sm font-medium"
            style={{ color: 'var(--color-foreground)' }}
          />
          <span className="kbd">ESC</span>
        </div>

        {/* Action List */}
        <div className="max-h-[300px] overflow-y-auto p-2 space-y-1">
          {filteredActions.length === 0 ? (
            <div className="py-8 text-center text-xs" style={{ color: 'var(--color-foreground-muted)' }}>
              No commands found for "{query}"
            </div>
          ) : (
            filteredActions.map((action, idx) => {
              const Icon = action.icon;
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={action.id}
                  onClick={action.perform}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className="flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer transition-colors"
                  style={{
                    background: isSelected ? 'var(--color-surface-raised)' : 'transparent',
                    border: isSelected ? '1px solid var(--color-border)' : '1px solid transparent',
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
                      style={{
                        background: isSelected ? 'var(--color-primary-muted)' : 'var(--color-surface-raised)',
                        color: isSelected ? 'var(--color-primary)' : 'var(--color-foreground-muted)',
                      }}
                    >
                      <Icon style={{ width: 15, height: 15, strokeWidth: 1.75 }} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold" style={{ color: 'var(--color-foreground)' }}>
                        {action.label}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--color-foreground-muted)' }}>
                        {action.description}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 ml-2">
                    {action.shortcut && <span className="kbd">{action.shortcut}</span>}
                    {isSelected && (
                      <ArrowRight style={{ width: 12, height: 12, strokeWidth: 2, color: 'var(--color-primary)' }} />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Navigation Hints */}
        <div
          className="flex items-center justify-between px-4 py-2 text-[11px] border-t"
          style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface-raised)', color: 'var(--color-foreground-faint)' }}
        >
          <div className="flex items-center gap-2">
            <span>Navigate</span>
            <span className="kbd">↑</span>
            <span className="kbd">↓</span>
            <span className="ml-1">Select</span>
            <span className="kbd">↵</span>
          </div>
          <span>FFASTLINK Command Engine</span>
        </div>
      </div>
    </div>
  );
}
