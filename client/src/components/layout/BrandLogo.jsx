import React from 'react';

const BrandLogo = ({ subtitle, size = 'medium', dark = false, showTag = true }) => {
  const iconSizes = {
    small: 32,
    medium: 40,
    large: 48,
    xlarge: 56
  };

  const currentSize = iconSizes[size] || 40;

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.85rem', userSelect: 'none' }}>
      {/* 3D AI Proctoring Shield & Eye Camera Badge Mark */}
      <div style={{
        width: currentSize,
        height: currentSize,
        borderRadius: currentSize * 0.28,
        background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #2563eb 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: dark
          ? '0 8px 20px rgba(124, 58, 237, 0.4), inset 0 1px 1px rgba(255, 255, 255, 0.3)'
          : '0 8px 20px rgba(79, 70, 229, 0.35), inset 0 1px 1px rgba(255, 255, 255, 0.4)',
        position: 'relative',
        flexShrink: 0,
        transition: 'transform 0.2s ease, boxShadow 0.2s ease'
      }}>
        {/* Futuristic SVG: AI Shield + Camera Lens Aperture + Proctoring Crosshairs */}
        <svg
          width={currentSize * 0.65}
          height={currentSize * 0.65}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Outer Security Shield */}
          <path
            d="M12 2L4 5.5V11.5C4 16.5 7.4 20.8 12 22C16.6 20.8 20 16.5 20 11.5V5.5L12 2Z"
            fill="url(#shieldGrad)"
            stroke="rgba(255, 255, 255, 0.95)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Inner AI Proctoring Camera Iris Eye */}
          <circle cx="12" cy="11.5" r="4" fill="#ffffff" fillOpacity="0.25" stroke="#ffffff" strokeWidth="1.4" />
          <circle cx="12" cy="11.5" r="2.2" fill="#ffffff" />
          {/* AI Scanner Corner Crosshairs */}
          <path d="M12 7.5V6.2M12 16.8V15.5M8 11.5H6.7M17.3 11.5H16" stroke="#38bdf8" strokeWidth="1.5" strokeLinecap="round" />
          <defs>
            <linearGradient id="shieldGrad" x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
              <stop stopColor="#6366f1" />
              <stop offset="0.5" stopColor="#8b5cf6" />
              <stop offset="1" stopColor="#3b82f6" />
            </linearGradient>
          </defs>
        </svg>

        {/* Live Active Pulse Dot */}
        <span style={{
          position: 'absolute',
          top: -2,
          right: -2,
          width: 10,
          height: 10,
          borderRadius: '50%',
          background: '#10b981',
          border: '2px solid #ffffff',
          boxShadow: '0 0 8px #10b981'
        }} />
      </div>

      {/* Brand Text & AI Proctoring Subtitle */}
      <div>
        <div style={{
          fontSize: size === 'large' || size === 'xlarge' ? '1.5rem' : size === 'small' ? '1.05rem' : '1.25rem',
          fontWeight: '900',
          letterSpacing: '-0.03em',
          color: dark ? '#ffffff' : '#0f172a',
          lineHeight: 1,
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem'
        }}>
          Invigilo
          {showTag && (
            <span style={{
              fontSize: '0.625rem',
              fontWeight: '800',
              background: dark ? 'rgba(99, 102, 241, 0.3)' : 'linear-gradient(135deg, #e0e7ff 0%, #ede9fe 100%)',
              color: dark ? '#a5b4fc' : '#4f46e5',
              padding: '0.15rem 0.45rem',
              borderRadius: '6px',
              border: dark ? '1px solid rgba(165, 180, 252, 0.3)' : '1px solid #c7d2fe',
              textTransform: 'uppercase',
              letterSpacing: '0.05em'
            }}>
              AI
            </span>
          )}
        </div>

        <div style={{
          fontSize: size === 'small' ? '0.575rem' : '0.65rem',
          fontWeight: '800',
          color: dark ? '#94a3b8' : '#6366f1',
          textTransform: 'uppercase',
          letterSpacing: '0.12em',
          marginTop: '0.25rem'
        }}>
          {subtitle || 'AI PROCTORED EXAMINATION'}
        </div>
      </div>
    </div>
  );
};

export default BrandLogo;
