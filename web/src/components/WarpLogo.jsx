import React from 'react';

export function WarpIcon({ size = 28, className = '' }) {
  return (
    <div
      className={`relative flex items-center justify-center shrink-0 group ${className}`}
      style={{
        width: size,
        height: size,
      }}
    >
      {/* Outer ambient glow */}
      <div
        className="absolute inset-0 rounded-lg blur-md transition-all duration-300 opacity-60 group-hover:opacity-100 group-hover:blur-lg"
        style={{
          background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.6) 0%, rgba(168, 85, 247, 0.4) 50%, rgba(56, 189, 248, 0.5) 100%)',
        }}
      />

      {/* Main squircle badge */}
      <div
        className="relative w-full h-full rounded-lg flex items-center justify-center overflow-hidden transition-all duration-300 group-hover:scale-105"
        style={{
          background: 'linear-gradient(145deg, #181926 0%, #0d0e15 100%)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow: 'inset 0 1px 1px 0 rgba(255, 255, 255, 0.25), 0 4px 12px rgba(0, 0, 0, 0.5)',
        }}
      >
        {/* Subtle grid mesh background */}
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle at 50% 0%, rgba(99, 102, 241, 0.8) 0%, transparent 70%)',
          }}
        />

        {/* Custom Geometric Warp 'W' Vector Glyph */}
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ width: '68%', height: '68%' }}
        >
          <defs>
            {/* Warp primary gradient */}
            <linearGradient id="warpGrad1" x1="2" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="45%" stopColor="#818cf8" />
              <stop offset="100%" stopColor="#c084fc" />
            </linearGradient>

            {/* High-speed second trail */}
            <linearGradient id="warpGrad2" x1="10" y1="6" x2="26" y2="26" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
              <stop offset="50%" stopColor="#a5b4fc" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#818cf8" stopOpacity="0.2" />
            </linearGradient>
          </defs>

          {/* Left Wing & Center Plunge */}
          <path
            d="M 5 8 L 10 24 L 14.5 13.5 L 18 20.5 L 21 8"
            stroke="url(#warpGrad1)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Forward Warp Speed Chevron Accent */}
          <path
            d="M 17 8 L 22.5 19 L 27 8"
            stroke="url(#warpGrad2)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Core Velocity Particle */}
          <circle cx="16" cy="10" r="1.4" fill="#ffffff" />
        </svg>
      </div>
    </div>
  );
}

export default function WarpLogo({ size = 28, showBadge = true, className = '' }) {
  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`}>
      <WarpIcon size={size} />
      <div className="flex items-center gap-1.5 min-w-0">
        <span
          className="font-bold tracking-tight text-[15px] leading-none"
          style={{
            fontFamily: 'var(--font-sans)',
            background: 'linear-gradient(180deg, #FFFFFF 0%, #E2E8F0 50%, #A5B4FC 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            letterSpacing: '-0.025em',
            textShadow: '0 2px 10px rgba(99, 102, 241, 0.25)',
          }}
        >
          Warp
        </span>

        {showBadge && (
          <span
            className="text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded tracking-wide leading-none uppercase"
            style={{
              background: 'rgba(99, 102, 241, 0.12)',
              color: '#818cf8',
              border: '1px solid rgba(99, 102, 241, 0.25)',
            }}
          >
            v2.4
          </span>
        )}
      </div>
    </div>
  );
}
