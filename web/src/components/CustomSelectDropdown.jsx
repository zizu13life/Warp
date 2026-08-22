import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Link2, Search } from 'lucide-react';
import { truncate } from '../lib/utils';

export default function CustomSelectDropdown({
  options = [],
  value,
  onChange,
  placeholder = 'Select a link to inspect',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef(null);

  const selectedOption = options.find((opt) => String(opt.id) === String(value));

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter options if search query typed
  const filteredOptions = options.filter((opt) => {
    const title = (opt.title || opt.short_code || '').toLowerCase();
    const url = (opt.original_url || '').toLowerCase();
    return title.includes(search.toLowerCase()) || url.includes(search.toLowerCase());
  });

  return (
    <div className="relative" ref={dropdownRef} style={{ width: '320px' }}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          setSearch('');
        }}
        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-all text-left"
        style={{
          height: '38px',
          background: 'var(--color-surface-raised)',
          border: '1px solid',
          borderColor: isOpen ? 'var(--color-primary)' : 'var(--color-border)',
          color: selectedOption ? 'var(--color-foreground)' : 'var(--color-foreground-muted)',
          boxShadow: isOpen ? '0 0 0 3px rgba(99, 102, 241, 0.18)' : 'inset 0 1px 0 rgba(255, 255, 255, 0.04)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0 pr-2">
          <Link2 style={{ width: 13, height: 13, strokeWidth: 1.75, color: 'var(--color-primary)', flexShrink: 0 }} />
          <span className="truncate font-medium">
            {selectedOption
              ? `${selectedOption.title || selectedOption.short_code} · ${truncate(selectedOption.original_url, 26)}`
              : placeholder}
          </span>
        </div>
        <ChevronDown
          style={{
            width: 13,
            height: 13,
            strokeWidth: 1.75,
            color: 'var(--color-foreground-muted)',
            flexShrink: 0,
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 150ms ease',
          }}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          className="absolute left-0 top-[calc(100%+6px)] w-full rounded-xl overflow-hidden z-40 animate-scaleIn"
          style={{
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border-strong)',
            boxShadow: '0 16px 36px -8px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
          }}
        >
          {/* Search bar inside dropdown if > 4 options */}
          {options.length > 4 && (
            <div
              className="p-2 border-b flex items-center gap-2"
              style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface-raised)' }}
            >
              <Search style={{ width: 12, height: 12, strokeWidth: 1.75, color: 'var(--color-foreground-muted)' }} />
              <input
                type="text"
                placeholder="Filter links..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent border-none outline-none text-xs"
                style={{ color: 'var(--color-foreground)' }}
                autoFocus
              />
            </div>
          )}

          {/* Option list */}
          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {filteredOptions.length === 0 ? (
              <div className="py-4 text-center text-xs" style={{ color: 'var(--color-foreground-muted)' }}>
                No links found
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = String(opt.id) === String(value);
                return (
                  <div
                    key={opt.id}
                    onClick={() => {
                      onChange(opt.id);
                      setIsOpen(false);
                    }}
                    className="flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer text-xs transition-colors"
                    style={{
                      background: isSelected ? 'var(--color-primary-muted)' : 'transparent',
                      color: isSelected ? 'var(--color-primary)' : 'var(--color-foreground)',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) e.currentTarget.style.background = 'var(--color-surface-raised)';
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold truncate">
                        {opt.title || opt.short_code}
                      </div>
                      <div className="text-[11px] truncate opacity-70">
                        {opt.original_url}
                      </div>
                    </div>
                    {isSelected && (
                      <Check style={{ width: 13, height: 13, strokeWidth: 2.5, color: 'var(--color-primary)', flexShrink: 0 }} />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
