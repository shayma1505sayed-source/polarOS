import React, { useId } from 'react';
import { AppId } from '../types/os';

interface AppIconProps {
  appId: AppId;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: { box: 'w-7 h-7 rounded-lg', svg: 'w-4 h-4' },
  md: { box: 'w-11 h-11 rounded-xl', svg: 'w-7 h-7' },
  lg: { box: 'w-12 h-12 rounded-2xl', svg: 'w-8 h-8' },
  xl: { box: 'w-14 h-14 rounded-2xl', svg: 'w-9 h-9' },
};

const BG_MAP: Record<AppId, string> = {
  ai: 'from-white via-sky-100 to-sky-400',
  browser: 'from-white via-slate-100 to-sky-300',
  mail: 'from-white via-slate-100 to-blue-200',
  files: 'from-sky-50 via-slate-100 to-sky-300',
  notes: 'from-white via-slate-100 to-slate-300',
  calendar: 'from-white via-slate-100 to-sky-200',
  gallery: 'from-white via-sky-50 to-cyan-200',
  music: 'from-slate-50 via-sky-100 to-sky-300',
  weather: 'from-sky-100 via-sky-200 to-blue-400',
  calculator: 'from-slate-100 via-slate-200 to-slate-400',
  clock: 'from-slate-800 via-slate-900 to-sky-950',
  camera: 'from-slate-200 via-slate-300 to-slate-500',
  terminal: 'from-slate-800 via-slate-900 to-slate-950',
  store: 'from-white via-sky-100 to-sky-400',
  settings: 'from-slate-100 via-slate-300 to-slate-400',
  control: 'from-white via-slate-200 to-sky-200',
  worlds: 'from-slate-900 via-sky-900 to-cyan-700',
  maps: 'from-white via-sky-100 to-cyan-300',
};

export const AppIcon: React.FC<AppIconProps> = ({ appId, size = 'md', className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const s = SIZE_CLASSES[size];
  const bg = BG_MAP[appId] || BG_MAP.settings;
  const gIce = `${uid}-ice`;
  const gSilver = `${uid}-silver`;
  const gDeep = `${uid}-deep`;

  const renderGlyph = () => {
    switch (appId) {
      case 'ai':
        // Futuristic AI neural brain symbol
        return (
          <g>
            <path
              d="M15.5 7.5a4.5 4.5 0 0 0-8.2 1.8A3.8 3.8 0 0 0 6 16.5a3.7 3.7 0 0 0 2.2 6.6h6.3V7.5h1Z"
              fill={`url(#${gSilver})`}
              stroke="#0284c7"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M16.5 7.5a4.5 4.5 0 0 1 8.2 1.8 3.8 3.8 0 0 1 1.3 7.2 3.7 3.7 0 0 1-2.2 6.6h-6.3V7.5h-1Z"
              fill={`url(#${gIce})`}
              stroke="#0284c7"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <circle cx="11" cy="12" r="1.4" fill="#0369a1" />
            <circle cx="11.5" cy="17.5" r="1.3" fill="#0284c7" />
            <circle cx="21" cy="12" r="1.4" fill="#ffffff" />
            <circle cx="20.5" cy="17.5" r="1.3" fill="#ffffff" />
            <path d="M11 12l5 2.5 5-2.5M11.5 17.5L16 14.5l4.5 3" stroke="#0369a1" strokeWidth="1.1" fill="none" />
          </g>
        );

      case 'browser':
        // Silver and ice-blue meridian globe
        return (
          <g>
            <circle cx="16" cy="16" r="10.5" fill={`url(#${gIce})`} stroke={`url(#${gSilver})`} strokeWidth="1.6" />
            <ellipse cx="16" cy="16" rx="5" ry="10.2" fill="none" stroke="#ffffff" strokeWidth="1.3" opacity="0.9" />
            <path d="M6 16h20M7.5 11.5h17M7.5 20.5h17" stroke="#ffffff" strokeWidth="1.2" opacity="0.85" fill="none" />
            <path d="M5.5 20.5c5.5-5.5 15.5-10 21-8" stroke={`url(#${gSilver})`} strokeWidth="2.1" strokeLinecap="round" fill="none" />
          </g>
        );

      case 'mail':
        // White & silver envelope with ice-blue seal
        return (
          <g>
            <rect x="4.5" y="7.5" width="23" height="17" rx="3" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.4" />
            <path d="M5.5 9l10.5 8 10.5-8" fill="none" stroke="#0284c7" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M5.5 23l7-6.5M26.5 23l-7-6.5" stroke="#cbd5e1" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="16" cy="16.5" r="2.3" fill={`url(#${gIce})`} />
          </g>
        );

      case 'files':
        // Premium silver & ice-blue folder
        return (
          <g>
            <path
              d="M5 9.5a2.5 2.5 0 0 1 2.5-2.5h5.2l2.3 2.5h9.5A2.5 2.5 0 0 1 27 12v11.5a2.5 2.5 0 0 1-2.5 2.5h-17A2.5 2.5 0 0 1 5 23.5V9.5Z"
              fill={`url(#${gSilver})`}
              stroke="#64748b"
              strokeWidth="1"
            />
            <rect x="5" y="11.5" width="22" height="13.5" rx="2.4" fill={`url(#${gIce})`} stroke="#ffffff" strokeWidth="1.1" />
            <rect x="9" y="15" width="14" height="1.8" rx="0.9" fill="#ffffff" opacity="0.85" />
          </g>
        );

      case 'camera':
        // Precision multi-ring camera lens
        return (
          <g>
            <rect x="4.5" y="8" width="23" height="17" rx="4" fill="#ffffff" stroke="#64748b" strokeWidth="1.3" />
            <path d="M11 8l1.8-2.5h6.4L21 8" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.2" strokeLinejoin="round" />
            <circle cx="16" cy="16.5" r="5.8" fill={`url(#${gDeep})`} stroke="#94a3b8" strokeWidth="1.5" />
            <circle cx="16" cy="16.5" r="3.2" fill={`url(#${gIce})`} />
            <circle cx="14.3" cy="14.8" r="1.1" fill="#ffffff" opacity="0.9" />
          </g>
        );

      case 'gallery':
        // Mountain photograph inside framed polar card
        return (
          <g>
            <rect x="5" y="6.5" width="22" height="19" rx="3.2" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.3" />
            <rect x="7" y="8.5" width="18" height="15" rx="1.8" fill={`url(#${gIce})`} />
            <circle cx="21" cy="12" r="2.1" fill="#ffffff" />
            <path d="M7.2 22.5l5.5-7 3.6 4.1 2.8-3 5.7 5.9H7.2Z" fill={`url(#${gDeep})`} opacity="0.85" />
          </g>
        );

      case 'music':
        // Sculpted dual musical note
        return (
          <g>
            <path
              d="M12.5 21.5V10l11-2.5v11.5"
              fill="none"
              stroke={`url(#${gDeep})`}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M12.5 13l11-2.5" stroke="#38bdf8" strokeWidth="2" />
            <ellipse cx="10.2" cy="22" rx="3.1" ry="2.4" fill={`url(#${gDeep})`} />
            <ellipse cx="21.2" cy="19.5" rx="3.1" ry="2.4" fill={`url(#${gIce})`} stroke="#0369a1" strokeWidth="1" />
          </g>
        );

      case 'settings':
        // Metallic silver 8-tooth precision gear
        return (
          <g>
            <path
              d="M14.3 5h3.4l.7 2.6a7.5 7.5 0 0 1 2 .8l2.3-1.4 2.4 2.4-1.4 2.3c.3.6.6 1.3.8 2l2.5.7v3.4l-2.5.7a7.5 7.5 0 0 1-.8 2l1.4 2.3-2.4 2.4-2.3-1.4a7.5 7.5 0 0 1-2 .8L17.7 27h-3.4l-.7-2.6a7.5 7.5 0 0 1-2-.8l-2.3 1.4-2.4-2.4 1.4-2.3a7.5 7.5 0 0 1-.8-2L5 17.7v-3.4l2.5-.7c.2-.7.5-1.4.8-2L6.9 9.3l2.4-2.4 2.3 1.4c.6-.3 1.3-.6 2-.8L14.3 5Z"
              fill={`url(#${gSilver})`}
              stroke="#475569"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <circle cx="16" cy="16" r="4.2" fill={`url(#${gIce})`} stroke="#ffffff" strokeWidth="1.2" />
          </g>
        );

      case 'calculator':
        // 4-quadrant mathematical symbols
        return (
          <g>
            <rect x="6" y="6" width="20" height="20" rx="3.5" fill={`url(#${gDeep})`} />
            <path d="M10 11.5h4M12 9.5v4" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M18.5 11.5h4" stroke="#7dd3fc" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M10.2 19.2l3.6 3.6M13.8 19.2l-3.6 3.6" stroke="#e2e8f0" strokeWidth="1.7" strokeLinecap="round" />
            <rect x="18" y="17.5" width="5.5" height="6.5" rx="1.4" fill={`url(#${gIce})`} />
            <path d="M19.3 20h3M19.3 22h3" stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" />
          </g>
        );

      case 'weather':
        // Ice-blue & sunlit disc with crisp white/silver cloud
        return (
          <g>
            <circle cx="20.5" cy="11.5" r="4.4" fill="#fef08a" stroke="#ffffff" strokeWidth="1.2" />
            <path
              d="M10.5 23h11.8a4.2 4.2 0 0 0 .5-8.3A5.8 5.8 0 0 0 11.5 13a4.6 4.6 0 0 0-1 10Z"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.1"
            />
          </g>
        );

      case 'calendar':
        // Calendar page with silver binding rings
        return (
          <g>
            <rect x="5.5" y="7" width="21" height="19.5" rx="3" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.2" />
            <path d="M5.5 10a3 3 0 0 1 3-3h15a3 3 0 0 1 3 3v3h-21v-3Z" fill={`url(#${gIce})`} />
            <rect x="10" y="4.8" width="2.2" height="4.2" rx="1.1" fill="#64748b" />
            <rect x="19.8" y="4.8" width="2.2" height="4.2" rx="1.1" fill="#64748b" />
            <text
              x="16"
              y="22.5"
              textAnchor="middle"
              fill="#0f172a"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="system-ui, sans-serif"
            >
              03
            </text>
          </g>
        );

      case 'notes':
        // Silver ruled notebook with ice-blue accent
        return (
          <g>
            <rect x="6.5" y="5.5" width="19" height="21" rx="2.8" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.3" />
            <rect x="6.5" y="5.5" width="4.2" height="21" rx="1.5" fill={`url(#${gSilver})`} />
            <path d="M13 11h9M13 15.5h9M13 20h6.5" stroke="#0284c7" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );

      case 'store':
        // Premium ice-blue & silver shopping bag
        return (
          <g>
            <path d="M11.5 11V9.5a4.5 4.5 0 0 1 9 0V11" fill="none" stroke="#0369a1" strokeWidth="2" strokeLinecap="round" />
            <path
              d="M6.5 11h19l1.3 13.5a2 2 0 0 1-2 2.2H7.2a2 2 0 0 1-2-2.2L6.5 11Z"
              fill={`url(#${gIce})`}
              stroke="#ffffff"
              strokeWidth="1.3"
            />
            <polygon points="16,14 19,18.5 16,23 13,18.5" fill="#ffffff" opacity="0.9" />
          </g>
        );

      case 'clock':
        // Precision arctic watch dial
        return (
          <g>
            <circle cx="16" cy="16" r="10.5" fill="#0f172a" stroke={`url(#${gSilver})`} strokeWidth="1.6" />
            <circle cx="16" cy="16" r="8.2" fill="none" stroke="#38bdf8" strokeWidth="0.8" opacity="0.5" />
            <path d="M16 10.2V16l4 2.5" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <circle cx="16" cy="16" r="1.4" fill="#38bdf8" />
          </g>
        );

      case 'terminal':
        // Precision command prompt glyph >_
        return (
          <g>
            <rect x="5" y="7" width="22" height="18" rx="3" fill="#0f172a" stroke="#64748b" strokeWidth="1.4" />
            <path d="M9.5 12.5l4 3.5-4 3.5" fill="none" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M15.5 19.5h6.5" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
          </g>
        );

      case 'control':
        // Dual precision frosted toggle sliders
        return (
          <g>
            <rect x="6" y="8.5" width="20" height="5.5" rx="2.75" fill={`url(#${gIce})`} />
            <circle cx="20.5" cy="11.25" r="2.2" fill="#ffffff" />
            <rect x="6" y="18" width="20" height="5.5" rx="2.75" fill={`url(#${gSilver})`} />
            <circle cx="11.5" cy="20.75" r="2.2" fill="#ffffff" />
          </g>
        );

      case 'worlds':
        // Faceted polar prism compass
        return (
          <g>
            <circle cx="16" cy="16" r="10.5" fill="none" stroke="#7dd3fc" strokeWidth="1.4" opacity="0.7" />
            <polygon points="16,5.5 19.5,13 26.5,16 19.5,19 16,26.5 12.5,19 5.5,16 12.5,13" fill={`url(#${gIce})`} stroke="#ffffff" strokeWidth="1" />
            <circle cx="16" cy="16" r="2.1" fill="#ffffff" />
          </g>
        );

      case 'maps':
        // Folded arctic silver map with ice-blue route pin
        return (
          <g>
            <polygon
              points="5,8.5 12,6 20,8.5 27,6 27,23.5 20,26 12,23.5 5,26"
              fill="#ffffff"
              stroke="#64748b"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path d="M12 6v17.5M20 8.5V26" stroke="#cbd5e1" strokeWidth="1.2" />
            <path d="M7.5 19.5c3.5-2.5 6.5-5 11.5-5.5" stroke={`url(#${gIce})`} strokeWidth="2.1" strokeLinecap="round" fill="none" />
            <path
              d="M19.5 7.2a4.3 4.3 0 0 0-4.3 4.3c0 3.2 4.3 7.5 4.3 7.5s4.3-4.3 4.3-7.5a4.3 4.3 0 0 0-4.3-4.3Z"
              fill={`url(#${gIce})`}
              stroke="#0369a1"
              strokeWidth="1.1"
            />
            <circle cx="19.5" cy="11.5" r="1.5" fill="#ffffff" />
          </g>
        );
    }
  };

  return (
    <div
      className={`${s.box} bg-gradient-to-br ${bg} flex items-center justify-center shadow-md shadow-slate-950/20 ring-1 ring-white/70 dark:ring-white/25 shrink-0 ${className}`}
    >
      <svg viewBox="0 0 32 32" className={`${s.svg} drop-shadow-sm`} aria-hidden="true">
        <defs>
          <linearGradient id={gIce} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="55%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
          <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="50%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>
          <linearGradient id={gDeep} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
        </defs>
        {renderGlyph()}
      </svg>
    </div>
  );
};
