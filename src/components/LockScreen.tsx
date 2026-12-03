import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Lock, User } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { PolarLogo } from './PolarLogo';
import { CreatorBadge } from './CreatorBadge';

export const LockScreen: React.FC = () => {
  const {
    profiles,
    activeProfile,
    unlockScreen,
    activeWallpaperUrl,
    preferences,
    signInWithGoogle,
    authBusy,
  } = useOS();
  const [selectedId, setSelectedId] = useState(activeProfile.id);
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    setSelectedId(activeProfile.id);
  }, [activeProfile.id]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const currentProfile = profiles.find((p) => p.id === selectedId) || activeProfile;

  const handleUnlock = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (currentProfile.passcode && passcode !== currentProfile.passcode) {
      setError('Incorrect passcode. Please try again.');
      return;
    }
    setError('');
    setPasscode('');
    unlockScreen(currentProfile.id);
  };

  const formattedTime = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: preferences.clockFormat === '12h',
  });
  const formattedDate = now.toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-between py-10 px-4 overflow-hidden">
      {/* Blurred wallpaper backdrop */}
      <div
        className="absolute inset-0 bg-cover bg-center scale-105"
        style={{ backgroundImage: `url("${activeWallpaperUrl}")` }}
      />
      <div className="absolute inset-0 bg-slate-950/45 backdrop-blur-xl" />

      {/* Top Clock */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 text-center text-white mt-4"
      >
        <p className="text-sm sm:text-base font-medium text-sky-100/90 tracking-wide mb-1">
          {formattedDate}
        </p>
        <h2 className="font-display text-6xl sm:text-7xl font-bold tracking-tight tabular-nums drop-shadow-lg">
          {formattedTime}
        </h2>
      </motion.div>

      {/* Center Login Card */}
      <motion.form
        onSubmit={handleUnlock}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-sm rounded-3xl bg-white/15 backdrop-blur-2xl border border-white/25 p-6 text-white shadow-2xl flex flex-col items-center"
      >
        <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-white/60 shadow-lg bg-slate-800/70 flex items-center justify-center mb-3">
          {currentProfile.avatar ? (
            <img
              src={currentProfile.avatar}
              alt={currentProfile.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <User className="w-9 h-9 text-sky-200" />
          )}
        </div>

        <div className="flex items-center justify-center gap-2 flex-wrap">
          <h3 className="font-display text-xl font-semibold text-white">{currentProfile.name}</h3>
          {currentProfile.badge === 'Official Creator' && currentProfile.accountType === 'CREATOR' && (
            <CreatorBadge compact />
          )}
        </div>
        <p className="text-xs text-sky-100/80">{currentProfile.role}</p>
        {currentProfile.email ? (
          <p className="text-[11px] text-sky-200/75 mt-0.5 mb-5">{currentProfile.email}</p>
        ) : (
          <div className="mb-5" />
        )}

        {currentProfile.passcode ? (
          <div className="w-full mb-3">
            <div className="relative">
              <Lock className="w-4 h-4 text-sky-200/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value);
                  setError('');
                }}
                placeholder="Enter passcode"
                className="w-full bg-white/15 border border-white/25 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-white/55 focus:outline-none focus:ring-2 focus:ring-sky-300"
                autoFocus
              />
            </div>
            {error && <p className="text-xs text-rose-300 mt-1.5 text-center">{error}</p>}
          </div>
        ) : null}

        <button
          type="submit"
          className="w-full py-2.5 px-5 rounded-xl bg-white text-slate-900 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-sky-50 active:scale-[0.98] transition-all shadow-lg cursor-pointer"
        >
          <span>Sign In to POLAR OS</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <button
          type="button"
          disabled={authBusy}
          onClick={async () => {
            try {
              const verifiedProfile = await signInWithGoogle();
              unlockScreen(verifiedProfile.uid);
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Google Sign-In canceled.');
            }
          }}
          className="w-full mt-2.5 py-2 px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-medium text-white flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
        >
          <span>Continue with Google</span>
        </button>

        {/* User Profile Switcher */}
        {profiles.length > 1 && (
          <div className="flex items-center justify-center gap-2 mt-5 pt-4 border-t border-white/15 w-full">
            {profiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedId(p.id);
                  setPasscode('');
                  setError('');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  p.id === currentProfile.id
                    ? 'bg-white/25 text-white'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                {p.name.split(' ')[0]}
              </button>
            ))}
          </div>
        )}
      </motion.form>

      {/* Bottom OS Branding */}
      <div className="relative z-10 flex items-center gap-2.5 text-white/80 text-xs">
        <PolarLogo size={22} variant="minimal" />
        <span>POLAR OS 1.0</span>
        <span aria-hidden="true">·</span>
        <span>Created by Hamdan Sayed. AND ANSH TECHIKA</span>
      </div>
    </div>
  );
};
