import React from 'react';
import { motion } from 'motion/react';
import { SnowParticles } from './SnowParticles';
import { PolarLogo } from './PolarLogo';
import { WELCOME_VOICE_SCRIPT } from '../services/soundEngine';

export type BearIntroPhase =
  | 'gate'
  | 'emerge'
  | 'walk'
  | 'gaze'
  | 'roar'
  | 'brand'
  | 'voice';

interface PolarBearSceneProps {
  phase: BearIntroPhase;
  voiceSpeaking?: boolean;
  muted?: boolean;
}

export const PolarBearScene: React.FC<PolarBearSceneProps> = ({
  phase,
  voiceSpeaking = false,
  muted = false,
}) => {
  const isEmerge = phase === 'emerge';
  const isWalk = phase === 'walk';
  const isRoar = phase === 'roar';
  const showLogo = phase === 'brand' || phase === 'voice';
  const showCaption = phase === 'voice';

  // Camera dolly zoom across the sequence
  const cameraScale =
    phase === 'gate'
      ? 1.0
      : isEmerge
      ? 1.02
      : isWalk
      ? 1.05
      : phase === 'gaze'
      ? 1.07
      : isRoar
      ? 1.11
      : 1.06;

  // Bear vertical & scale trajectory: tucked behind ridge in gate/emerge, striding forward in walk/gaze/roar, subtly settling in brand/voice
  const bearTransform = (() => {
    if (phase === 'gate') return { y: 92, scale: 0.62, opacity: 0.25 };
    if (isEmerge) return { y: 54, scale: 0.72, opacity: 1 };
    if (isWalk) return { y: 12, scale: 0.94, opacity: 1 };
    if (phase === 'gaze') return { y: 0, scale: 1.03, opacity: 1 };
    if (isRoar) return { y: -4, scale: 1.08, opacity: 1 };
    return { y: -14, scale: 0.9, opacity: 0.92 };
  })();

  return (
    <div className="absolute inset-0 overflow-hidden bg-slate-950 select-none">
      {/* Snowy Mountain Backdrop with Subtle Camera Dolly */}
      <motion.div
        animate={{ scale: cameraScale }}
        transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] }}
        className="absolute inset-0"
      >
        <img
          src="/src/assets/images/polar_mountain_backdrop_1796292139261.jpg"
          alt="Arctic snowy mountain peaks"
          className="w-full h-full object-cover object-center brightness-[0.82] contrast-[1.06]"
        />
        {/* Cinematic ice-blue & midnight radial grading */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-[#071426]/65" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(125, 211, 252, 0.22) 0%, rgba(15, 23, 42, 0) 58%)',
          }}
        />
      </motion.div>

      {/* Distant Back Snow */}
      <SnowParticles density={70} speedMultiplier={isRoar ? 1.55 : 0.85} className="z-10 opacity-75" />

      {/* Back Icy Mountain Ridge (Polar Bear emerges from behind this ridge) */}
      <svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 left-0 right-0 w-full h-[46%] z-10"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ridgeBack" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#cce8f8" stopOpacity="0.45" />
            <stop offset="55%" stopColor="#1e3a5f" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#060e1c" stopOpacity="1" />
          </linearGradient>
        </defs>
        <path
          d="M0,250 L190,145 L340,210 L530,92 L720,185 L910,74 L1120,175 L1295,120 L1440,215 L1440,420 L0,420 Z"
          fill="url(#ridgeBack)"
        />
      </svg>

      {/* Polar Bear Mascot Stage */}
      <div className="pointer-events-none absolute inset-0 z-20 flex items-end justify-center pb-[12vh] sm:pb-[10vh]">
        <motion.div
          animate={{
            y: bearTransform.y,
            scale: bearTransform.scale,
            opacity: bearTransform.opacity,
          }}
          transition={{ duration: isWalk ? 1.55 : 1.0, ease: [0.22, 1, 0.36, 1] }}
          className="relative w-[290px] sm:w-[370px] md:w-[420px] flex items-center justify-center"
        >
          {/* Ice-Blue Rim Aura Behind Bear */}
          <motion.div
            animate={{
              opacity: isRoar ? [0.45, 0.95, 0.5] : showLogo ? 0.35 : 0.4,
              scale: isRoar ? [1, 1.32, 1.08] : 1,
            }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
            className="absolute inset-x-10 top-6 bottom-12 rounded-full bg-sky-300/30 blur-3xl"
          />

          {/* Acoustic Shockwave Halo During Roar */}
          {isRoar && (
            <>
              <motion.div
                initial={{ scale: 0.35, opacity: 0.9 }}
                animate={{ scale: 2.3, opacity: 0 }}
                transition={{ duration: 1.35, ease: [0.16, 1, 0.3, 1] }}
                className="absolute top-[24%] left-1/2 -translate-x-1/2 w-36 h-36 rounded-full border-2 border-sky-200/80 shadow-[0_0_40px_rgba(125,211,252,0.75)]"
              />
              <motion.div
                initial={{ scale: 0.25, opacity: 0.85 }}
                animate={{ scale: 1.9, opacity: 0 }}
                transition={{ duration: 1.1, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="absolute top-[24%] left-1/2 -translate-x-1/2 w-32 h-32 rounded-full border border-white/75"
              />
            </>
          )}

          {/* Walking Gait Bounce + Articulated Polar Bear Vector */}
          <motion.div
            animate={
              isWalk
                ? {
                    y: [0, -7, 0, -6, 0],
                    rotate: [-1.2, 1.1, -1.0, 0.9, 0],
                  }
                : isRoar
                ? {
                    y: [0, -4, 1, 0],
                    scale: [1, 1.03, 1.01, 1],
                  }
                : { y: [0, -2, 0] }
            }
            transition={
              isWalk
                ? { duration: 1.4, repeat: 1, ease: 'easeInOut' }
                : isRoar
                ? { duration: 0.9, ease: 'easeOut' }
                : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }
            }
            className="w-full"
          >
            <svg viewBox="0 0 420 340" className="w-full h-auto drop-shadow-[0_24px_34px_rgba(2,6,23,0.85)]">
              <defs>
                <linearGradient id="bearFurMain" x1="15%" y1="0%" x2="85%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="48%" stopColor="#eff6ff" />
                  <stop offset="100%" stopColor="#cbd5e1" />
                </linearGradient>
                <linearGradient id="bearFurShade" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#dbeafe" />
                  <stop offset="100%" stopColor="#94a3b8" />
                </linearGradient>
                <linearGradient id="bearChest" x1="50%" y1="0%" x2="50%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="70%" stopColor="#e2e8f0" />
                  <stop offset="100%" stopColor="#94a3b8" />
                </linearGradient>
                <radialGradient id="roarMistGrad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.85" />
                  <stop offset="55%" stopColor="#7dd3fc" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Soft snow shadow underneath paws */}
              <ellipse cx="210" cy="316" rx="112" ry="16" fill="#020617" opacity="0.55" />

              {/* Back Left & Right Hind Legs */}
              <motion.g
                animate={isWalk ? { y: [0, -8, 0] } : { y: 0 }}
                transition={{ duration: 0.55, repeat: isWalk ? Infinity : 0, ease: 'easeInOut' }}
              >
                <path
                  d="M118,210 C102,240 100,278 106,304 C118,312 142,312 148,300 C150,272 152,240 156,214 Z"
                  fill="url(#bearFurShade)"
                />
                <path
                  d="M262,210 C278,240 280,278 274,304 C262,312 238,312 232,300 C230,272 228,240 224,214 Z"
                  fill="url(#bearFurShade)"
                />
              </motion.g>

              {/* Muscular Torso & Shoulders */}
              <path
                d="M114,220 C94,165 112,92 162,74 C194,64 228,64 260,76 C310,95 326,165 304,222 C286,260 250,274 210,274 C168,274 132,258 114,220 Z"
                fill="url(#bearFurMain)"
              />

              {/* Subtle Shoulder Contour Highlights */}
              <path
                d="M138,144 C150,104 182,88 210,88 C238,88 270,104 282,144 C268,170 242,186 210,186 C178,186 152,170 138,144 Z"
                fill="url(#bearChest)"
                opacity="0.9"
              />

              {/* Front Left Foreleg */}
              <motion.g
                animate={isWalk ? { y: [-8, 4, -8], rotate: [-2, 2, -2] } : { y: 0, rotate: 0 }}
                style={{ originX: '154px', originY: '185px' }}
                transition={{ duration: 0.65, repeat: isWalk ? Infinity : 0, ease: 'easeInOut' }}
              >
                <path
                  d="M132,168 C124,214 124,264 130,304 C134,315 170,316 176,304 C180,268 178,220 176,174 Z"
                  fill="url(#bearFurMain)"
                  stroke="#dbeafe"
                  strokeWidth="1.5"
                />
                {/* Claws */}
                <path d="M136,310 L134,318 M148,311 L148,319 M161,310 L162,318" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
              </motion.g>

              {/* Front Right Foreleg */}
              <motion.g
                animate={isWalk ? { y: [4, -8, 4], rotate: [2, -2, 2] } : { y: 0, rotate: 0 }}
                style={{ originX: '266px', originY: '185px' }}
                transition={{ duration: 0.65, repeat: isWalk ? Infinity : 0, ease: 'easeInOut' }}
              >
                <path
                  d="M288,168 C296,214 296,264 290,304 C286,315 250,316 244,304 C240,268 242,220 244,174 Z"
                  fill="url(#bearFurMain)"
                  stroke="#dbeafe"
                  strokeWidth="1.5"
                />
                <path d="M256,310 L255,318 M269,311 L269,319 M281,310 L283,318" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
              </motion.g>

              {/* Articulated Bear Head & Roaring Jaw */}
              <motion.g
                animate={
                  isRoar
                    ? { y: -7, scale: 1.04 }
                    : isWalk
                    ? { y: [0, -2, 0] }
                    : { y: 0, scale: 1 }
                }
                style={{ originX: '210px', originY: '112px' }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
              >
                {/* Rounded Ears */}
                <circle cx="163" cy="64" r="15" fill="url(#bearFurMain)" stroke="#cbd5e1" strokeWidth="1.5" />
                <circle cx="163" cy="65" r="7.5" fill="#94a3b8" opacity="0.55" />
                <circle cx="257" cy="64" r="15" fill="url(#bearFurMain)" stroke="#cbd5e1" strokeWidth="1.5" />
                <circle cx="257" cy="65" r="7.5" fill="#94a3b8" opacity="0.55" />

                {/* Cranium / Face */}
                <path
                  d="M155,104 C155,68 180,52 210,52 C240,52 265,68 265,104 C265,132 246,154 210,154 C174,154 155,132 155,104 Z"
                  fill="url(#bearFurMain)"
                  stroke="#e2e8f0"
                  strokeWidth="1.5"
                />

                {/* Brow Ridge & Expressive Dark Eyes with Ice Reflection */}
                <path
                  d="M175,92 Q186,87 194,91 M245,92 Q234,87 226,91"
                  stroke="#94a3b8"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  fill="none"
                />
                <circle cx="185" cy="98" r="4.6" fill="#0f172a" />
                <circle cx="183.5" cy="96.5" r="1.5" fill="#bae6fd" />
                <circle cx="235" cy="98" r="4.6" fill="#0f172a" />
                <circle cx="233.5" cy="96.5" r="1.5" fill="#bae6fd" />

                {/* Articulated Lower Jaw (Drops Open During Roar) */}
                <motion.g
                  animate={{ y: isRoar ? 18 : 0 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                >
                  {/* Open Mouth Interior */}
                  <ellipse
                    cx="210"
                    cy={isRoar ? 128 : 126}
                    rx={isRoar ? 20 : 12}
                    ry={isRoar ? 16 : 3}
                    fill="#3b0712"
                  />
                  {/* Upper & Lower Canines during roar */}
                  {isRoar && (
                    <>
                      <polygon points="196,120 200,130 204,120" fill="#f8fafc" />
                      <polygon points="216,120 220,130 224,120" fill="#f8fafc" />
                      <ellipse cx="210" cy="136" rx="11" ry="6" fill="#be123c" opacity="0.75" />
                      <polygon points="198,141 201,134 204,141" fill="#f8fafc" />
                      <polygon points="216,141 219,134 222,141" fill="#f8fafc" />
                    </>
                  )}
                  {/* Chin fur */}
                  <path
                    d="M186,133 C192,150 228,150 234,133 C224,138 196,138 186,133 Z"
                    fill="url(#bearFurShade)"
                  />
                </motion.g>

                {/* Muzzle Bridge & Dark Arctic Nose */}
                <path
                  d="M184,116 C184,102 195,97 210,97 C225,97 236,102 236,116 C236,126 226,131 210,131 C194,131 184,126 184,116 Z"
                  fill="#ffffff"
                  stroke="#e2e8f0"
                  strokeWidth="1.2"
                />
                <path
                  d="M198,112 C198,106 222,106 222,112 C222,118 216,122 210,122 C204,122 198,118 198,112 Z"
                  fill="#0f172a"
                />
                <ellipse cx="206" cy="110.5" rx="3.2" ry="1.4" fill="#bae6fd" opacity="0.55" />

                {/* Frosty Breath Plume on Roar */}
                {isRoar && (
                  <motion.ellipse
                    initial={{ cx: 210, cy: 132, rx: 14, ry: 10, opacity: 0.9 }}
                    animate={{ cx: 210, cy: 148, rx: 72, ry: 44, opacity: 0 }}
                    transition={{ duration: 1.25, ease: 'easeOut' }}
                    fill="url(#roarMistGrad)"
                  />
                )}
              </motion.g>
            </svg>
          </motion.div>
        </motion.div>
      </div>

      {/* Foreground Icy Snow Bank Framing Bear Paws */}
      <svg
        viewBox="0 0 1440 200"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 left-0 right-0 w-full h-[20%] z-20"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="frontSnow" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.32" />
            <stop offset="45%" stopColor="#0f172a" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#020617" stopOpacity="1" />
          </linearGradient>
        </defs>
        <path
          d="M0,120 Q360,42 720,96 T1440,86 L1440,200 L0,200 Z"
          fill="url(#frontSnow)"
        />
      </svg>

      {/* Foreground Fast Snow Flurries */}
      <SnowParticles density={42} speedMultiplier={1.45} className="z-30 opacity-80" />

      {/* Silver & Ice-Blue POLAR OS Brand Reveal */}
      {showLogo && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center px-6 text-center"
        >
          <div className="relative mb-5">
            <div className="absolute -inset-6 rounded-full bg-sky-300/25 blur-3xl" />
            <PolarLogo size={88} className="relative drop-shadow-[0_12px_36px_rgba(125,211,252,0.55)]" />
          </div>

          <h1
            className="font-display text-4xl sm:text-6xl font-extrabold tracking-[0.14em] bg-gradient-to-b from-white via-slate-100 to-sky-300 bg-clip-text text-transparent drop-shadow-[0_6px_28px_rgba(2,132,199,0.5)]"
          >
            POLAR OS
          </h1>

          <p className="mt-3 text-xs sm:text-sm md:text-base font-semibold tracking-[0.22em] uppercase text-sky-100/95 drop-shadow">
            THE FUTURE IS COLDER. THE EXPERIENCE IS SMARTER.
          </p>

          {/* Voice Welcome Caption & Live Waveform */}
          {showCaption && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="mt-8 max-w-xl rounded-2xl bg-slate-950/65 backdrop-blur-xl border border-sky-200/25 px-5 py-3.5 shadow-2xl"
            >
              <div className="flex items-center justify-center gap-1.5 mb-2">
                {Array.from({ length: 12 }).map((_, i) => (
                  <motion.span
                    key={i}
                    animate={
                      voiceSpeaking && !muted
                        ? {
                            height: [6, 14 + ((i * 7) % 14), 6],
                            opacity: [0.55, 1, 0.55],
                          }
                        : { height: 5, opacity: 0.45 }
                    }
                    transition={{
                      duration: 0.55 + (i % 4) * 0.12,
                      repeat: Infinity,
                      ease: 'easeInOut',
                      delay: i * 0.05,
                    }}
                    className="w-1 rounded-full bg-gradient-to-t from-sky-400 to-white"
                  />
                ))}
              </div>
              <p className="text-xs sm:text-sm text-sky-50 font-medium leading-relaxed">
                &ldquo;{WELCOME_VOICE_SCRIPT}&rdquo;
              </p>
            </motion.div>
          )}
        </motion.div>
      )}
    </div>
  );
};
