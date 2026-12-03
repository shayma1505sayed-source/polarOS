import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles, Volume2, VolumeX } from 'lucide-react';
import { PolarLogo } from './PolarLogo';
import { PolarBearScene, BearIntroPhase } from './PolarBearScene';
import { SnowParticles } from './SnowParticles';
import { useOS } from '../context/OSContext';
import {
  isAudioUnlocked,
  playPolarBearRoar,
  playWelcomeVoiceClip,
  prefetchWelcomeVoice,
  unlockAudioContext,
} from '../services/soundEngine';

export const BootScreen: React.FC = () => {
  const {
    setBooted,
    firstSetupCompleted,
    bootReplayMode,
    preferences,
  } = useOS();

  const shouldPlayFullIntro = !firstSetupCompleted || bootReplayMode === 'full';

  // Fast, sleek returning boot state
  const [quickProgress, setQuickProgress] = useState(0);

  // Cinematic Polar Bear first-launch & replay states
  const [phase, setPhase] = useState<BearIntroPhase>('gate');
  const [muted, setMuted] = useState<boolean>(!preferences.soundEffects);
  const [voiceSpeaking, setVoiceSpeaking] = useState(false);

  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const cancelledRef = useRef(false);
  const stopVoiceRef = useRef<(() => void) | null>(null);
  const prefetchedVoiceRef = useRef<Promise<string | null> | null>(null);

  const finishBoot = useCallback(() => {
    cancelledRef.current = true;
    stopVoiceRef.current?.();
    setBooted(true);
  }, [setBooted]);

  // Returning-user compact boot animation
  useEffect(() => {
    if (shouldPlayFullIntro) return;
    const start = Date.now();
    const duration = 1750;
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setQuickProgress(pct);
      if (pct >= 100) {
        window.clearInterval(timer);
        window.setTimeout(() => setBooted(true), 220);
      }
    }, 30);
    return () => window.clearInterval(timer);
  }, [setBooted, shouldPlayFullIntro]);

  // Pre-fetch welcome TTS while keeping strict browser autoplay respect
  useEffect(() => {
    if (!shouldPlayFullIntro) return;
    prefetchedVoiceRef.current = prefetchWelcomeVoice(preferences.aiVoiceName);
  }, [preferences.aiVoiceName, shouldPlayFullIntro]);

  const runCinematicSequence = useCallback(
    async (withSound: boolean) => {
      cancelledRef.current = false;
      setMuted(!withSound);
      mutedRef.current = !withSound;

      const sleep = (ms: number) =>
        new Promise<void>((resolve) => window.setTimeout(resolve, ms));

      setPhase('emerge');
      await sleep(1300);
      if (cancelledRef.current) return;

      setPhase('walk');
      await sleep(1650);
      if (cancelledRef.current) return;

      setPhase('gaze');
      await sleep(750);
      if (cancelledRef.current) return;

      setPhase('roar');
      if (!mutedRef.current) {
        playPolarBearRoar(preferences.volume / 100);
      }
      await sleep(1750);
      if (cancelledRef.current) return;

      setPhase('brand');
      await sleep(1450);
      if (cancelledRef.current) return;

      setPhase('voice');
      setVoiceSpeaking(true);

      const audioBase64 = await (prefetchedVoiceRef.current ??
        prefetchWelcomeVoice(preferences.aiVoiceName));

      if (cancelledRef.current) return;

      if (!mutedRef.current && audioBase64) {
        const handle = playWelcomeVoiceClip(
          audioBase64,
          Math.max(0.45, preferences.volume / 100)
        );
        stopVoiceRef.current = handle.stop;
        await handle.finished;
        setVoiceSpeaking(false);
      } else {
        await sleep(3900);
        setVoiceSpeaking(false);
      }

      if (cancelledRef.current) return;
      await sleep(450);
      if (!cancelledRef.current) {
        finishBoot();
      }
    },
    [finishBoot, preferences.aiVoiceName, preferences.volume]
  );

  // If browser AudioContext is already unlocked (e.g. Replay button inside Settings), start directly
  useEffect(() => {
    if (!shouldPlayFullIntro) return;
    if (bootReplayMode === 'full' || isAudioUnlocked()) {
      unlockAudioContext().then((ok) => {
        runCinematicSequence(ok && preferences.soundEffects);
      });
    }
    return () => {
      cancelledRef.current = true;
      stopVoiceRef.current?.();
    };
  }, [bootReplayMode, preferences.soundEffects, runCinematicSequence, shouldPlayFullIntro]);

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    mutedRef.current = nextMuted;
    if (nextMuted) {
      stopVoiceRef.current?.();
      setVoiceSpeaking(false);
    } else {
      unlockAudioContext();
    }
  };

  const handleStartWithSound = async () => {
    await unlockAudioContext();
    runCinematicSequence(true);
  };

  const handleStartMuted = () => {
    runCinematicSequence(false);
  };

  // RETURNING USER SHORT BOOT ANIMATION
  if (!shouldPlayFullIntro) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-slate-950 via-[#081628] to-slate-950 text-white px-6 overflow-hidden">
        <SnowParticles density={42} speedMultiplier={0.7} className="opacity-60" />

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 flex flex-col items-center text-center max-w-md"
        >
          <div className="relative mb-6">
            <div className="absolute -inset-5 rounded-full bg-sky-400/20 blur-2xl" />
            <PolarLogo size={84} className="relative drop-shadow-2xl" />
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[0.08em] text-white mb-1.5">
            POLAR OS <span className="text-sky-300 font-semibold">1.0</span>
          </h1>
          <p className="text-xs sm:text-sm text-sky-100/80 tracking-wider uppercase mb-8">
            THE FUTURE IS COLDER. THE EXPERIENCE IS SMARTER.
          </p>

          <div className="w-56 h-1.5 bg-white/10 rounded-full overflow-hidden mb-3">
            <div
              className="h-full bg-gradient-to-r from-slate-200 via-sky-300 to-white rounded-full transition-all duration-100"
              style={{ width: `${quickProgress}%` }}
            />
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {quickProgress < 45
              ? 'Resuming Arctic Workspace...'
              : quickProgress < 85
              ? 'Syncing Profile & Apps...'
              : 'Ready'}
          </span>
        </motion.div>

        <div className="relative z-10 mt-10 flex flex-col items-center gap-2 text-center">
          <p className="text-xs text-slate-300 font-medium tracking-wide">
            Created by Hamdan Sayed
          </p>
          <button
            type="button"
            onClick={finishBoot}
            className="text-xs text-sky-300/80 hover:text-sky-200 underline underline-offset-4 transition-colors cursor-pointer"
          >
            Skip startup
          </button>
        </div>
      </div>
    );
  }

  // FIRST-LAUNCH / REPLAY CINEMATIC POLAR BEAR INTRO
  return (
    <div className="fixed inset-0 z-50 bg-slate-950 text-white overflow-hidden">
      <PolarBearScene phase={phase} voiceSpeaking={voiceSpeaking} muted={muted} />

      {/* Top Controls: Mute/Unmute & Skip */}
      <div className="absolute top-5 right-5 z-40 flex items-center gap-2.5">
        <button
          type="button"
          onClick={handleToggleMute}
          className="px-3 py-2 rounded-xl bg-slate-950/60 hover:bg-slate-900/80 backdrop-blur-xl border border-white/20 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer transition-colors"
          aria-label={muted ? 'Unmute intro audio' : 'Mute intro audio'}
        >
          {muted ? (
            <>
              <VolumeX className="w-3.5 h-3.5 text-rose-300" />
              <span>Muted</span>
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5 text-sky-300" />
              <span>Sound On</span>
            </>
          )}
        </button>

        {phase !== 'gate' && (
          <button
            type="button"
            onClick={finishBoot}
            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-xl border border-white/25 text-xs font-semibold text-white cursor-pointer transition-colors"
          >
            Skip Intro
          </button>
        )}
      </div>

      {/* Audio Permission Gate Overlay (Shown only if Browser Autoplay Audio requires user gesture) */}
      {phase === 'gate' && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center px-6 text-center bg-slate-950/45 backdrop-blur-[3px]">
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-md w-full rounded-3xl bg-slate-950/65 backdrop-blur-2xl border border-sky-200/25 p-7 sm:p-8 shadow-2xl flex flex-col items-center"
          >
            <PolarLogo size={72} className="mb-4 drop-shadow-2xl" />
            <h1 className="font-display text-3xl font-extrabold tracking-[0.08em] bg-gradient-to-b from-white to-sky-200 bg-clip-text text-transparent">
              POLAR OS
            </h1>
            <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-300/90">
              THE FUTURE IS COLDER. THE EXPERIENCE IS SMARTER.
            </p>
            <p className="mt-4 text-xs text-slate-300 leading-relaxed">
              Enable immersive sound to experience the Polar Bear roar and AI welcome voice.
            </p>

            <div className="w-full flex flex-col gap-2.5 mt-6">
              <button
                type="button"
                onClick={handleStartWithSound}
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-white via-sky-100 to-sky-200 hover:from-sky-50 hover:to-white text-slate-950 font-bold text-sm shadow-xl flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
              >
                <Sparkles className="w-4 h-4 text-sky-600" />
                <span>Begin POLAR OS Experience</span>
              </button>
              <button
                type="button"
                onClick={handleStartMuted}
                className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-slate-200 cursor-pointer transition-colors"
              >
                Start Muted
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Bottom Creator Credit */}
      <div className="pointer-events-none absolute bottom-5 left-0 right-0 z-40 text-center">
        <p className="text-[11px] font-medium tracking-widest uppercase text-sky-100/75">
          POLAR OS 1.0 · Created by Hamdan Sayed
        </p>
      </div>
    </div>
  );
};
