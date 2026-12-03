import React from 'react';

interface PolarLogoProps {
  size?: number;
  className?: string;
  variant?: 'emblem' | 'minimal';
}

export const PolarLogo: React.FC<PolarLogoProps> = ({
  size = 44,
  className = '',
  variant = 'emblem',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="POLAR OS Polar Bear Emblem"
    >
      <defs>
        <linearGradient id="polarSilverShell" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <linearGradient id="polarIceFacet" x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="50%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#BAE6FD" />
        </linearGradient>
        <linearGradient id="polarInnerShade" x1="32" y1="16" x2="32" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
      </defs>

      {variant === 'emblem' && (
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="16"
          fill="url(#polarSilverShell)"
          stroke="#CBD5E1"
          strokeWidth="1.2"
        />
      )}

      {/* Left & Right Rounded Polar Bear Ears */}
      <circle cx="19.5" cy="19.5" r="6.2" fill="url(#polarInnerShade)" stroke="#94A3B8" strokeWidth="1.2" />
      <circle cx="19.5" cy="19.5" r="2.8" fill="#BAE6FD" />
      <circle cx="44.5" cy="19.5" r="6.2" fill="url(#polarInnerShade)" stroke="#94A3B8" strokeWidth="1.2" />
      <circle cx="44.5" cy="19.5" r="2.8" fill="#BAE6FD" />

      {/* Geometric Faceted Polar Bear Head */}
      <path
        d="M32 14C21.5 14 14.5 21.8 14.5 32.5C14.5 42.6 21.6 49.5 32 49.5C42.4 49.5 49.5 42.6 49.5 32.5C49.5 21.8 42.5 14 32 14Z"
        fill="url(#polarIceFacet)"
        stroke="#94A3B8"
        strokeWidth="1.3"
      />

      {/* Forehead Geometric Ice Facet */}
      <path
        d="M32 14.8L23.5 26.5L32 29.5L40.5 26.5L32 14.8Z"
        fill="#FFFFFF"
        fillOpacity="0.82"
      />

      {/* Eyes */}
      <circle cx="24.5" cy="30.5" r="2" fill="#0F172A" />
      <circle cx="25.1" cy="29.9" r="0.6" fill="#FFFFFF" />
      <circle cx="39.5" cy="30.5" r="2" fill="#0F172A" />
      <circle cx="40.1" cy="29.9" r="0.6" fill="#FFFFFF" />

      {/* Snout Bridge & Muzzle */}
      <ellipse cx="32" cy="39.2" rx="8.2" ry="6.2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />

      {/* Sculpted Bear Nose */}
      <path
        d="M28.3 36.6C28.3 35.4 29.9 34.8 32 34.8C34.1 34.8 35.7 35.4 35.7 36.6C35.7 37.9 33.6 39.7 32 39.7C30.4 39.7 28.3 37.9 28.3 36.6Z"
        fill="#1E293B"
      />
      <path d="M32 39.7V41.8M29.8 42.3C30.8 43.1 33.2 43.1 34.2 42.3" stroke="#475569" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
};

export const GoogleSignInButton: React.FC<{
  onClick: () => void;
  loading?: boolean;
  label?: string;
}> = ({ onClick, loading = false, label = 'Sign in with Google' }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="gsi-material-button disabled:opacity-60"
    >
      <div className="gsi-material-button-content-wrapper">
        <div className="gsi-material-button-icon">
          <svg
            version="1.1"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 48 48"
            style={{ display: 'block' }}
          >
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
          </svg>
        </div>
        <span className="gsi-material-button-contents">
          {loading ? 'Connecting...' : label}
        </span>
      </div>
    </button>
  );
};
