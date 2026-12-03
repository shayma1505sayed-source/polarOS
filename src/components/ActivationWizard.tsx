import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Globe,
  Laptop,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Maximize2,
  Mic,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Upload,
  User,
  UserPlus,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { WALLPAPERS } from '../data/defaults';
import { AccentColor } from '../types/os';
import { PolarLogo } from './PolarLogo';
import { SnowParticles } from './SnowParticles';
import { PWAInstallButton } from './PWAInstallButton';
import { ExternalAppIcon } from './ExternalAppIcon';
import { useDeviceIntegration } from '../hooks/useDeviceIntegration';
import { CreatorBadge } from './CreatorBadge';
import { ProfileCustomizer } from './ProfileCustomizer';

export type WizardStep =
  | 'account'
  | 'welcome'
  | 'profile'
  | 'personalize'
  | 'switch-os'
  | 'device'
  | 'ai-init'
  | 'ready';

const ACCENT_SWATCHES: Array<{ id: AccentColor; label: string; color: string }> = [
  { id: 'ice', label: 'Ice Blue', color: '#38bdf8' },
  { id: 'arctic', label: 'Arctic Cyan', color: '#22d3ee' },
  { id: 'silver', label: 'Frost Silver', color: '#cbd5e1' },
  { id: 'aurora', label: 'Aurora Mint', color: '#34d399' },
  { id: 'indigo', label: 'Polar Indigo', color: '#818cf8' },
];

const LANGUAGES: Array<{ code: 'en' | 'ar' | 'es' | 'fr' | 'ja'; label: string }> = [
  { code: 'en', label: 'English (US)' },
  { code: 'ar', label: 'العربية (Arabic)' },
  { code: 'es', label: 'Español (Spanish)' },
  { code: 'fr', label: 'Français (French)' },
  { code: 'ja', label: '日本語 (Japanese)' },
];

export const ActivationWizard: React.FC<{ initialStep?: WizardStep }> = ({
  initialStep = 'account',
}) => {
  const {
    preferences,
    updatePreferences,
    externalApps,
    toggleExternalAppEnabled,
    launcherPrefs,
    updateLauncherPrefs,
    activeProfile,
    serverProfile,
    isVerifiedCreator,
    lastAuthWelcome,
    googleUser,
    polarAccountUser,
    authBusy,
    authError,
    clearAuthError,
    signInWithGoogle,
    registerPolarAccount,
    loginPolarAccount,
    continueAsGuest,
    signOutCurrentAccount,
    completeFirstSetup,
    activationStatus,
    setActivationStatus,
    setShowActivationWizard,
    setWizardRequestedStep,
    unlockScreen,
    pushNotification,
  } = useOS();

  const {
    info,
    permissions,
    relatedApps,
    relatedAppsSupported,
    requestNotifications,
    requestGeolocation,
    requestMediaPermission,
    toggleFullscreen,
  } = useDeviceIntegration();

  const [step, setStep] = useState<WizardStep>(initialStep);
  const [primaryChoice, setPrimaryChoice] = useState<'polar' | 'current'>(
    activationStatus === 'deferred' ? 'current' : 'polar'
  );
  const [accountSubMode, setAccountSubMode] = useState<'menu' | 'login' | 'register'>('menu');
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [localFormError, setLocalFormError] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [aiChecking, setAiChecking] = useState(false);
  const [aiStatusResult, setAiStatusResult] = useState<{
    ok: boolean;
    model?: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    setStep(initialStep);
  }, [initialStep]);

  const checkAiReadiness = useCallback(async () => {
    setAiChecking(true);
    setAiStatusResult(null);
    try {
      const res = await fetch('/api/ai/status');
      const data = await res.json();
      if (res.ok && (data.ready || data.configured)) {
        setAiStatusResult({
          ok: true,
          model: data.model || preferences.aiDefaultModel,
          message: 'POLAR AI neural service & Google Search grounding verified and ready.',
        });
      } else {
        setAiStatusResult({
          ok: false,
          message:
            data.error ||
            'Gemini AI key is not configured on this server yet. POLAR OS apps will still work, and AI will connect once GEMINI_API_KEY is available.',
        });
      }
    } catch {
      setAiStatusResult({
        ok: false,
        message: 'Could not reach the POLAR AI backend endpoint. Check server connection and retry.',
      });
    } finally {
      setAiChecking(false);
    }
  }, [preferences.aiDefaultModel]);

  useEffect(() => {
    if (step === 'ai-init') {
      checkAiReadiness();
    }
  }, [step, checkAiReadiness]);

  const handleGoogleContinue = async () => {
    clearAuthError();
    setLocalFormError('');
    try {
      await signInWithGoogle();
      setStep('welcome');
    } catch {
      // authError displays banner
    }
  };

  const handlePolarLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setLocalFormError('');
    if (!formEmail.trim() || !formPassword) {
      setLocalFormError('Please enter both your email and password.');
      return;
    }
    try {
      await loginPolarAccount(formEmail.trim(), formPassword);
      setStep('welcome');
    } catch {
      // authError displays banner
    }
  };

  const handlePolarRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setLocalFormError('');
    if (!formName.trim() || !formEmail.trim() || formPassword.length < 6) {
      setLocalFormError('Enter your name, valid email, and a password of at least 6 characters.');
      return;
    }
    try {
      await registerPolarAccount(formName.trim(), formEmail.trim(), formPassword);
      setStep('welcome');
    } catch {
      // authError displays banner
    }
  };

  const handleGuest = () => {
    clearAuthError();
    continueAsGuest();
    setStep('welcome');
  };

  const handleWallpaperUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      updatePreferences({ customWallpaperUrl: String(reader.result || '') });
    };
    reader.readAsDataURL(file);
  };

  const handleSelectSwitchToPolar = () => {
    setPrimaryChoice('polar');
    setActivationStatus('activated');
    setStep('device');
  };

  const handleSelectKeepCurrentOS = () => {
    setPrimaryChoice('current');
    setActivationStatus('deferred');
    setStep('ai-init');
  };

  const handleEnterPolarOS = () => {
    completeFirstSetup(primaryChoice);
    unlockScreen(activeProfile.id);
    pushNotification(
      'ai',
      isVerifiedCreator ? 'Welcome back, Creator!' : 'POLAR OS Is Ready',
      isVerifiedCreator
        ? 'Your POLAR OS ecosystem and Creator Dashboard are ready.'
        : `Your personal digital experience is ready, ${activeProfile.name}.`
    );
  };

  const handleCloseIfReopened = () => {
    setShowActivationWizard(false);
    setWizardRequestedStep(null);
  };

  const copyStartupUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  const permBadge = (state: string) => {
    if (state === 'granted') {
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30';
    }
    if (state === 'denied') {
      return 'bg-rose-500/15 text-rose-300 border-rose-400/30';
    }
    if (state === 'unsupported') {
      return 'bg-slate-500/20 text-slate-300 border-slate-500/30';
    }
    return 'bg-sky-500/15 text-sky-300 border-sky-400/30';
  };

  const stepOrder: WizardStep[] = [
    'account',
    'welcome',
    'profile',
    'personalize',
    'switch-os',
    'device',
    'ai-init',
    'ready',
  ];
  const currentStepIdx = Math.max(0, stepOrder.indexOf(step));
  const reopenedDirect = initialStep === 'device' || initialStep === 'switch-os';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-slate-950 via-[#09182d] to-slate-950 text-white p-4 overflow-y-auto">
      <SnowParticles density={55} speedMultiplier={0.75} className="opacity-70" />
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-sky-400/12 blur-3xl" />
        <div className="absolute -bottom-24 right-1/4 w-96 h-96 rounded-full bg-slate-300/10 blur-3xl" />
      </div>

      <motion.div
        key={step}
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-2xl rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/20 shadow-2xl p-6 sm:p-8 my-auto"
      >
        {/* Top Progress Header */}
        <div className="flex items-center justify-between gap-3 mb-6 pb-4 border-b border-white/15">
          <div className="flex items-center gap-2.5">
            <PolarLogo size={32} variant="minimal" />
            <div>
              <div className="text-xs font-semibold text-sky-300">POLAR OS 1.0 Setup</div>
              <div className="text-[11px] text-slate-300">
                Step {currentStepIdx + 1} of {stepOrder.length}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              {stepOrder.map((s, idx) => (
                <span
                  key={s}
                  className={`h-1.5 rounded-full transition-all ${
                    idx <= currentStepIdx ? 'w-4 bg-sky-400' : 'w-1.5 bg-white/20'
                  }`}
                />
              ))}
            </div>
            {reopenedDirect && (
              <button
                type="button"
                onClick={handleCloseIfReopened}
                className="text-[11px] text-slate-300 hover:text-white underline cursor-pointer"
              >
                Close
              </button>
            )}
          </div>
        </div>

        {/* STEP 1: FIRST-TIME ACCOUNT SETUP */}
        {step === 'account' && (
          <div className="space-y-5">
            <div className="text-center space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Let&apos;s set up your POLAR experience.
              </h1>
              <p className="text-xs text-slate-300">
                Sign in with verified Google authentication, use a POLAR account, or continue as a
                guest.
              </p>
            </div>

            {(authError || localFormError) && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{localFormError || authError}</span>
              </div>
            )}

            {/* Signed-In Google Account Card */}
            {googleUser && (
              <div
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isVerifiedCreator
                    ? 'bg-gradient-to-r from-slate-200/20 via-sky-300/20 to-cyan-200/20 border-sky-300/50'
                    : 'bg-emerald-500/15 border-emerald-300/35'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {serverProfile?.avatarUrl || googleUser.photoURL ? (
                    <img
                      src={serverProfile?.avatarUrl || googleUser.photoURL}
                      alt={serverProfile?.displayName || googleUser.name}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover border border-white/50 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-sky-500/30 flex items-center justify-center shrink-0">
                      <User className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold truncate">
                        {serverProfile?.displayName || googleUser.name}
                      </span>
                      {isVerifiedCreator && <CreatorBadge compact />}
                    </div>
                    <div className="text-xs text-sky-100/85 truncate">{googleUser.email}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleGoogleContinue}
                    className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-medium cursor-pointer"
                  >
                    Switch Account
                  </button>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={signOutCurrentAccount}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-xs font-medium text-rose-200 flex items-center gap-1 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}

            {/* Signed-In POLAR Account Card */}
            {!googleUser && polarAccountUser && (
              <div className="p-4 rounded-2xl bg-sky-500/15 border border-sky-300/35 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{polarAccountUser.name}</div>
                  <div className="text-xs text-sky-100/80 truncate">{polarAccountUser.email}</div>
                </div>
                <button
                  type="button"
                  onClick={signOutCurrentAccount}
                  className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-medium cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            )}

            {/* Account Options Menu */}
            {accountSubMode === 'menu' && (
              <div className="space-y-2.5 max-w-md mx-auto">
                {googleUser || polarAccountUser ? (
                  <button
                    type="button"
                    onClick={() => setStep('welcome')}
                    className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-white to-sky-100 text-slate-950 font-bold text-sm shadow-xl flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>
                      Continue as{' '}
                      {(
                        serverProfile?.displayName ||
                        googleUser?.name ||
                        polarAccountUser?.name ||
                        ''
                      ).split(' ')[0]}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleGoogleContinue}
                    className="w-full py-3.5 px-5 rounded-2xl bg-white hover:bg-sky-50 text-slate-900 font-semibold text-sm shadow-xl flex items-center justify-center gap-3 cursor-pointer transition-all disabled:opacity-60"
                  >
                    {authBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
                    ) : (
                      <svg viewBox="0 0 48 48" className="w-5 h-5 shrink-0" aria-hidden="true">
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
                    )}
                    <span>Continue with Google</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    clearAuthError();
                    setLocalFormError('');
                    setAccountSubMode('login');
                  }}
                  className="w-full py-3 px-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <LogIn className="w-4 h-4 text-sky-300" />
                  <span>Sign in with an existing POLAR account</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    clearAuthError();
                    setLocalFormError('');
                    setAccountSubMode('register');
                  }}
                  className="w-full py-3 px-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <UserPlus className="w-4 h-4 text-sky-300" />
                  <span>Create a POLAR account</span>
                </button>

                <button
                  type="button"
                  onClick={handleGuest}
                  className="w-full py-2.5 px-4 rounded-2xl bg-transparent hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-300 cursor-pointer transition-colors"
                >
                  Continue as Guest
                </button>
              </div>
            )}

            {/* Existing POLAR Account Login Form */}
            {accountSubMode === 'login' && (
              <form onSubmit={handlePolarLogin} className="space-y-3 max-w-md mx-auto">
                <input
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="Email address"
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
                <input
                  type="password"
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder="Password"
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setAccountSubMode('menu')}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {authBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Sign In to POLAR Account</span>
                  </button>
                </div>
              </form>
            )}

            {/* Create POLAR Account Form */}
            {accountSubMode === 'register' && (
              <form onSubmit={handlePolarRegister} className="space-y-3 max-w-md mx-auto">
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Full name"
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
                <input
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="Email address"
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
                <input
                  type="password"
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder="Password (min. 6 characters)"
                  required
                  minLength={6}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setAccountSubMode('menu')}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {authBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Create POLAR Account</span>
                  </button>
                </div>
              </form>
            )}

            <div className="pt-3 border-t border-white/10 text-center text-[11px] text-slate-300">
              POLAR OS 1.0 · Created by Hamdan Sayed. AND ANSH TECHIKA
            </div>
          </div>
        )}

        {/* STEP 2: CREATOR OR STANDARD USER VERIFIED WELCOME */}
        {step === 'welcome' && (
          <div className="flex flex-col items-center text-center space-y-5 py-3">
            {isVerifiedCreator ? (
              <div className="w-full p-6 rounded-3xl bg-gradient-to-br from-slate-200 via-sky-100 to-cyan-200 text-slate-900 border border-white shadow-2xl space-y-4">
                <div className="flex items-center justify-center">
                  <div className="relative">
                    {serverProfile?.avatarUrl || activeProfile.avatar ? (
                      <img
                        src={serverProfile?.avatarUrl || activeProfile.avatar}
                        alt={serverProfile?.displayName || activeProfile.name}
                        referrerPolicy="no-referrer"
                        className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-xl"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-full bg-slate-900 text-sky-200 border-4 border-white flex items-center justify-center shadow-xl">
                        <Crown className="w-9 h-9" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    <span className="font-display text-lg font-bold">
                      {serverProfile?.displayName || 'Shayma Sayed'}
                    </span>
                    <CreatorBadge />
                  </div>
                  <div className="text-xs font-medium text-slate-700">
                    {serverProfile?.email} · {serverProfile?.role || 'POLAR OS Creator'}
                  </div>
                </div>

                <div className="space-y-1 pt-1">
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
                    {lastAuthWelcome?.title || 'Welcome back, Creator!'}
                  </h2>
                  <p className="text-sm font-medium text-slate-700">
                    {lastAuthWelcome?.subtitle || 'Your POLAR OS ecosystem is ready.'}
                  </p>
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/10 text-[11px] font-semibold text-slate-800">
                  <ShieldCheck className="w-3.5 h-3.5 text-sky-700" />
                  <span>Premium Silver &amp; Ice Blue Theme + Creator Dashboard Unlocked</span>
                </div>
              </div>
            ) : (
              <div className="w-full p-6 rounded-3xl bg-white/10 border border-white/20 space-y-4">
                <div className="flex items-center justify-center">
                  {serverProfile?.avatarUrl || activeProfile.avatar ? (
                    <img
                      src={serverProfile?.avatarUrl || activeProfile.avatar}
                      alt={activeProfile.name}
                      referrerPolicy="no-referrer"
                      className="w-20 h-20 rounded-full object-cover border-2 border-white/60 shadow-xl"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-sky-500/25 border-2 border-white/40 flex items-center justify-center">
                      <User className="w-9 h-9 text-sky-200" />
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="font-display text-lg font-bold text-white">
                    {serverProfile?.displayName || activeProfile.name}
                  </div>
                  <div className="text-xs text-sky-200/80">
                    {serverProfile?.role || activeProfile.role}
                    {activeProfile.email ? ` · ${activeProfile.email}` : ''}
                  </div>
                </div>

                <div className="space-y-1 pt-1">
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                    {lastAuthWelcome?.title || 'Welcome to POLAR OS!'}
                  </h2>
                  <p className="text-sm text-sky-100">
                    {lastAuthWelcome?.subtitle || 'Your personal digital experience is ready.'}
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between w-full pt-1">
              <button
                type="button"
                onClick={() => setStep('account')}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Switch Account</span>
              </button>
              <button
                type="button"
                onClick={() => setStep('profile')}
                className="px-5 py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-lg"
              >
                <span>Customize Profile</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: CUSTOM PROFILE SETUP */}
        {step === 'profile' && (
          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            <div>
              <h2 className="font-display text-2xl font-bold">Customize Your Profile</h2>
              <p className="text-xs text-slate-300 mt-1">
                Personalize your display name, photo, bio, profile theme, and accent color.
              </p>
            </div>

            <ProfileCustomizer variant="wizard" />

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep('welcome')}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => setStep('personalize')}
                className="px-5 py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span>Continue to Personalization</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: PERSONALIZATION SETUP */}
        {step === 'personalize' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold">Personalize your POLAR OS</h2>
              <p className="text-xs text-slate-300 mt-1">
                Tailor wallpaper, light or dark appearance, accent color, language, clock, and
                notifications.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Wallpaper</span>
                <label className="text-[11px] text-sky-300 hover:text-sky-200 flex items-center gap-1 cursor-pointer">
                  <Upload className="w-3 h-3" />
                  <span>Upload custom</span>
                  <input type="file" accept="image/*" onChange={handleWallpaperUpload} className="hidden" />
                </label>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {WALLPAPERS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() =>
                      updatePreferences({ wallpaperId: wp.id, customWallpaperUrl: undefined })
                    }
                    className={`rounded-xl overflow-hidden border-2 text-left cursor-pointer transition-all ${
                      preferences.wallpaperId === wp.id && !preferences.customWallpaperUrl
                        ? 'border-sky-300 shadow-lg'
                        : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={wp.url} alt={wp.name} className="w-full h-14 object-cover" />
                    <div className="px-2 py-1 text-[10px] font-medium bg-slate-950/60 truncate">
                      {wp.name}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 space-y-2">
                <div className="text-xs font-semibold">Light or Dark Mode</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => updatePreferences({ theme: 'light' })}
                    className={`py-2 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer border ${
                      preferences.theme === 'light'
                        ? 'bg-white text-slate-900 border-white font-semibold'
                        : 'bg-white/5 text-slate-200 border-white/15'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>Light</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updatePreferences({ theme: 'dark' })}
                    className={`py-2 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer border ${
                      preferences.theme === 'dark'
                        ? 'bg-sky-400 text-slate-950 border-sky-300 font-bold'
                        : 'bg-white/5 text-slate-200 border-white/15'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>Dark</span>
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 space-y-2">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-sky-300" />
                  <span>Accent Color</span>
                </div>
                <div className="flex items-center gap-2.5 pt-1">
                  {ACCENT_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.id}
                      type="button"
                      title={swatch.label}
                      onClick={() => updatePreferences({ accentColor: swatch.id })}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                        preferences.accentColor === swatch.id
                          ? 'border-white scale-110 shadow-lg'
                          : 'border-white/25 opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: swatch.color }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 space-y-1.5">
                <label className="text-xs font-semibold flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-sky-300" />
                  <span>Language</span>
                </label>
                <select
                  value={preferences.language}
                  onChange={(e) =>
                    updatePreferences({ language: e.target.value as typeof preferences.language })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900/80 border border-white/15 text-xs text-white"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 space-y-1.5">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-sky-300" />
                  <span>Clock Format</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['12h', '24h'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => updatePreferences({ clockFormat: fmt })}
                      className={`py-1.5 rounded-lg text-xs font-medium cursor-pointer border ${
                        preferences.clockFormat === fmt
                          ? 'bg-sky-400 text-slate-950 border-sky-300 font-bold'
                          : 'bg-white/5 text-slate-200 border-white/15'
                      }`}
                    >
                      {fmt.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 space-y-1.5">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-sky-300" />
                  <span>Notifications</span>
                </div>
                <button
                  type="button"
                  onClick={requestNotifications}
                  className="w-full py-1.5 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium cursor-pointer truncate"
                >
                  {permissions.notifications === 'granted' ? 'Enabled' : 'Allow Notifications'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep('profile')}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => setStep('switch-os')}
                className="px-5 py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: SWITCH TO POLAR OS PRIMARY EXPERIENCE PROMPT */}
        {step === 'switch-os' && (
          <div className="space-y-6 py-2 text-center">
            <div className="flex flex-col items-center space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-400/30 to-white/15 border border-sky-200/40 flex items-center justify-center shadow-xl">
                {info.formFactor === 'Desktop' ? (
                  <Monitor className="w-8 h-8 text-sky-200" />
                ) : (
                  <Smartphone className="w-8 h-8 text-sky-200" />
                )}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                MAKE POLAR OS YOUR PRIMARY EXPERIENCE?
              </h2>
              <p className="text-sm text-sky-100/90 max-w-md">
                Would you like to transform your device experience with POLAR OS?
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left text-xs">
              <button
                type="button"
                onClick={handleSelectSwitchToPolar}
                className="p-4 rounded-2xl bg-gradient-to-br from-white via-sky-50 to-sky-100 text-slate-950 border-2 border-white shadow-xl hover:scale-[1.01] transition-all cursor-pointer space-y-1.5"
              >
                <div className="font-display font-extrabold text-sm">YES – SWITCH TO POLAR OS</div>
                <p className="text-slate-700 leading-snug">
                  Configure supported {info.osType} launcher/Home integration, installed apps,
                  wallpapers, shortcuts, and transparent permissions.
                </p>
              </button>

              <button
                type="button"
                onClick={handleSelectKeepCurrentOS}
                className="p-4 rounded-2xl bg-white/10 hover:bg-white/15 text-white border border-white/25 transition-all cursor-pointer space-y-1.5"
              >
                <div className="font-display font-bold text-sm">
                  NOT NOW – KEEP MY CURRENT OS
                </div>
                <p className="text-slate-300 leading-snug">
                  Leave your device&apos;s original OS completely untouched and run POLAR OS cleanly
                  inside your workspace. Change anytime in Settings.
                </p>
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setStep('personalize')}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <span className="text-[11px] text-slate-300">
                Original OS functions remain safely accessible at all times.
              </span>
            </div>
          </div>
        )}

        {/* STEP 6: DEVICE SETUP, PERMISSIONS, LAUNCHER & INTEGRATIONS */}
        {step === 'device' && (
          <div className="space-y-4 max-h-[68vh] overflow-y-auto pr-1">
            <div>
              <h2 className="font-display text-2xl font-bold">
                Device &amp; Launcher Integration
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                Review detected hardware, grant optional OS permissions, configure compatible apps,
                and set up supported {info.osType} launch behavior.
              </p>
            </div>

            {/* Hardware Detection */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-white/10 border border-white/15">
                <div className="text-slate-400 text-[11px]">Device OS</div>
                <div className="font-semibold mt-0.5 flex items-center gap-1.5">
                  {info.formFactor === 'Desktop' ? (
                    <Monitor className="w-3.5 h-3.5 text-sky-300" />
                  ) : (
                    <Smartphone className="w-3.5 h-3.5 text-sky-300" />
                  )}
                  <span>
                    {info.osType} ({info.formFactor})
                  </span>
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-white/10 border border-white/15">
                <div className="text-slate-400 text-[11px]">Browser Engine</div>
                <div className="font-semibold mt-0.5 truncate">{info.browserEngine}</div>
              </div>
              <div className="p-3 rounded-2xl bg-white/10 border border-white/15">
                <div className="text-slate-400 text-[11px]">Display &amp; Cores</div>
                <div className="font-semibold mt-0.5 tabular-nums">
                  {info.screenResolution} · {info.cpuCores}c
                </div>
              </div>
            </div>

            {/* Individual Permissions */}
            <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 space-y-2">
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-sky-300" />
                <span>Optional Permissions (Each Requested Transparently)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  {
                    id: 'notifications',
                    title: 'Notifications',
                    why: 'Calendar reminders & incoming mail alerts.',
                    icon: Bell,
                    status: permissions.notifications,
                    action: requestNotifications,
                  },
                  {
                    id: 'geolocation',
                    title: 'Location',
                    why: 'Live local weather & Google Maps places.',
                    icon: MapPin,
                    status: permissions.geolocation,
                    action: requestGeolocation,
                  },
                  {
                    id: 'camera',
                    title: 'Camera',
                    why: 'Live viewfinder inside POLAR Camera.',
                    icon: Camera,
                    status: permissions.camera,
                    action: () => requestMediaPermission('camera'),
                  },
                  {
                    id: 'microphone',
                    title: 'Microphone',
                    why: 'Voice dictation inside POLAR AI.',
                    icon: Mic,
                    status: permissions.microphone,
                    action: () => requestMediaPermission('microphone'),
                  },
                ].map((perm) => {
                  const Icon = perm.icon;
                  return (
                    <div
                      key={perm.id}
                      className="p-2.5 rounded-xl bg-slate-950/35 border border-white/10 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <Icon className="w-3.5 h-3.5 text-sky-300 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold">{perm.title}</div>
                          <div className="text-[10px] text-slate-300 leading-tight">{perm.why}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold capitalize ${permBadge(
                            perm.status
                          )}`}
                        >
                          {perm.status}
                        </span>
                        {perm.status !== 'granted' && perm.status !== 'unsupported' && (
                          <button
                            type="button"
                            onClick={perm.action}
                            className="px-2 py-1 rounded-lg bg-white text-slate-900 text-[10px] font-semibold hover:bg-sky-100 cursor-pointer"
                          >
                            Allow
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Platform Launcher & Install Option */}
            <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Laptop className="w-4 h-4 text-sky-300" />
                  <span>Home Screen &amp; Launcher ({info.osType})</span>
                </div>
                <div className="flex items-center gap-2">
                  <PWAInstallButton />
                  {info.supportsFullscreen && (
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>{info.isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
                    </button>
                  )}
                </div>
              </div>
              {info.osType === 'Android' ? (
                <p className="text-[11px] text-slate-200 leading-relaxed">
                  Install POLAR OS above for standalone launch, or in Android Settings → Apps →
                  Default apps → Home app select POLAR OS when installed via a companion Android
                  Launcher wrapper so pressing Home returns to POLAR.
                </p>
              ) : info.osType === 'iOS' ? (
                <p className="text-[11px] text-slate-200 leading-relaxed">
                  Add to your iOS Home Screen via Safari Share → Add to Home Screen for a sleek
                  standalone POLAR experience. iOS security keeps Apple SpringBoard as the system
                  launcher.
                </p>
              ) : (
                <div className="flex items-center gap-2 text-[11px]">
                  <code className="flex-1 px-2.5 py-1 rounded-lg bg-slate-950/60 border border-white/10 truncate text-sky-200">
                    {typeof window !== 'undefined' ? window.location.origin : ''}
                  </code>
                  <button
                    type="button"
                    onClick={copyStartupUrl}
                    className="px-2.5 py-1 rounded-lg bg-white text-slate-900 font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedUrl ? 'Copied' : 'Copy Start URL'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Browser, AI & App Launcher Quick Config */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-white/10 border border-white/15 space-y-1.5">
                <div className="font-semibold text-[11px] text-sky-200">POLAR Browser</div>
                <select
                  value={preferences.browserHomepageMode}
                  onChange={(e) =>
                    updatePreferences({
                      browserHomepageMode: e.target.value as typeof preferences.browserHomepageMode,
                    })
                  }
                  className="w-full px-2 py-1 rounded-lg bg-slate-900/80 border border-white/15 text-[11px]"
                >
                  <option value="search">Google Search Home</option>
                  <option value="quick-links">Bookmarks &amp; Quick Links</option>
                  <option value="minimal">Minimal Frost</option>
                </select>
              </div>
              <div className="p-3 rounded-2xl bg-white/10 border border-white/15 space-y-1.5">
                <div className="font-semibold text-[11px] text-sky-200">POLAR AI Engine</div>
                <label className="flex items-center justify-between gap-2 text-[11px] cursor-pointer">
                  <span>Google Web Search</span>
                  <input
                    type="checkbox"
                    checked={preferences.aiWebSearchEnabled}
                    onChange={(e) => updatePreferences({ aiWebSearchEnabled: e.target.checked })}
                    className="accent-sky-400"
                  />
                </label>
              </div>
              <div className="p-3 rounded-2xl bg-white/10 border border-white/15 space-y-1.5">
                <div className="font-semibold text-[11px] text-sky-200">App Launcher</div>
                <select
                  value={launcherPrefs.density}
                  onChange={(e) =>
                    updateLauncherPrefs({
                      density: e.target.value as typeof launcherPrefs.density,
                    })
                  }
                  className="w-full px-2 py-1 rounded-lg bg-slate-900/80 border border-white/15 text-[11px]"
                >
                  <option value="compact">Compact Grid</option>
                  <option value="standard">Standard Grid</option>
                  <option value="comfortable">Comfortable Grid</option>
                </select>
              </div>
            </div>

            {/* Compatible Installed & Web Apps */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold">
                Compatible Device &amp; Web Apps
                {relatedAppsSupported && relatedApps.length > 0
                  ? ` (${relatedApps.length} detected)`
                  : ''}
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                {externalApps.map((app) => (
                  <label
                    key={app.id}
                    className="p-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 flex items-center justify-between gap-2.5 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ExternalAppIcon entry={app} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{app.name}</div>
                        <div className="text-[10px] text-slate-300 truncate">
                          {app.packageHint || app.launchUrl}
                        </div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={app.enabled}
                      onChange={() => toggleExternalAppEnabled(app.id)}
                      className="w-4 h-4 accent-sky-400 shrink-0"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStep('switch-os')}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => setStep('ai-init')}
                className="px-5 py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span>Initialize POLAR AI</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 7: POLAR AI PERSONALIZATION & REAL CONNECTIVITY CHECK */}
        {step === 'ai-init' && (
          <div className="flex flex-col items-center text-center space-y-5 py-3">
            <div className="relative">
              <div className="absolute -inset-5 rounded-full bg-sky-400/25 blur-2xl animate-pulse" />
              <div className="relative w-20 h-20 rounded-3xl bg-gradient-to-br from-sky-400/30 to-white/15 border border-sky-200/35 flex items-center justify-center shadow-2xl">
                {aiChecking ? (
                  <Loader2 className="w-9 h-9 text-sky-200 animate-spin" />
                ) : (
                  <Sparkles className="w-9 h-9 text-sky-200" />
                )}
              </div>
            </div>

            <div className="space-y-1.5 max-w-md">
              <h2 className="font-display text-2xl sm:text-3xl font-bold">
                POLAR AI is getting ready...
              </h2>
              <p className="text-xs text-slate-300">
                Configuring intelligence for {activeProfile.name} with conversation memory, Google
                Search, and cross-app control.
              </p>
            </div>

            <div className="w-full max-w-md space-y-2 text-left text-xs">
              {[
                {
                  label: 'Real Gemini AI API Status',
                  done: !aiChecking && Boolean(aiStatusResult?.ok),
                  pending: aiChecking,
                  detail: aiChecking
                    ? 'Verifying live AI endpoint...'
                    : aiStatusResult?.message || 'Checked',
                },
                {
                  label: 'Conversation History & Context',
                  done: true,
                  pending: false,
                  detail: 'Multi-turn memory & follow-up threads ready.',
                },
                {
                  label: 'Google Search & App Integration',
                  done: true,
                  pending: false,
                  detail: `Google Search ${
                    preferences.aiWebSearchEnabled ? 'enabled' : 'disabled'
                  } · Connected to Browser, Notes, Mail, Maps & Files.`,
                },
                {
                  label: 'Account & Preferences Synced',
                  done: true,
                  pending: false,
                  detail: `${preferences.theme === 'dark' ? 'Midnight Dark' : 'Arctic Light'} · ${
                    preferences.clockFormat
                  } clock · ${
                    primaryChoice === 'polar' ? 'Primary POLAR Experience' : 'Alongside Current OS'
                  }`,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="p-3 rounded-2xl bg-white/10 border border-white/15 flex items-start gap-3"
                >
                  {item.pending ? (
                    <Loader2 className="w-4 h-4 text-sky-300 animate-spin mt-0.5 shrink-0" />
                  ) : item.done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 mt-0.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-300 mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold text-white">{item.label}</div>
                    <div className="text-[11px] text-slate-300 leading-snug">{item.detail}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between w-full max-w-md pt-2">
              <button
                type="button"
                onClick={checkAiReadiness}
                disabled={aiChecking}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${aiChecking ? 'animate-spin' : ''}`} />
                <span>Re-check AI</span>
              </button>

              <button
                type="button"
                disabled={aiChecking}
                onClick={() => setStep('ready')}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-white to-sky-100 hover:from-sky-50 hover:to-white text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xl disabled:opacity-60"
              >
                <span>Continue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 8: FINAL OS ACTIVATION */}
        {step === 'ready' && (
          <div className="flex flex-col items-center text-center space-y-5 py-3">
            <div className="flex items-center justify-center gap-4">
              <div className="relative">
                <div className="absolute -inset-2 rounded-3xl bg-sky-300/30 blur-xl" />
                <img
                  src="/src/assets/images/polar_bear_portrait_1796292140969.jpg"
                  alt="POLAR OS Polar Bear Mascot"
                  className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl object-cover border-2 border-white/60 shadow-2xl"
                />
              </div>
              <PolarLogo size={82} className="drop-shadow-2xl" />
            </div>

            <div className="space-y-2 max-w-md">
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight bg-gradient-to-b from-white to-sky-200 bg-clip-text text-transparent">
                POLAR OS IS READY!
              </h2>
              <p className="text-sm sm:text-base text-sky-100 font-medium">
                {isVerifiedCreator
                  ? 'Welcome back, Creator! Your POLAR OS ecosystem is ready.'
                  : 'Welcome to your new digital home.'}
              </p>
            </div>

            <div className="w-full max-w-md p-4 rounded-2xl bg-white/10 border border-white/15 text-xs space-y-1.5 text-slate-200">
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <span>
                  Signed in as <strong>{activeProfile.name}</strong>
                </span>
                {isVerifiedCreator && <CreatorBadge compact />}
              </div>
              {activeProfile.email && <div className="text-sky-200/80">{activeProfile.email}</div>}
              <div>
                Experience:{' '}
                <strong>
                  {primaryChoice === 'polar'
                    ? 'Primary POLAR OS Experience'
                    : 'Running Alongside Current OS'}
                </strong>
              </div>
              <div>
                Device: <strong>{info.osType} ({info.formFactor})</strong> ·{' '}
                {externalApps.filter((a) => a.enabled).length} compatible shortcuts enabled
              </div>
              <div className="pt-1 text-sky-200 font-semibold">
                POLAR OS 1.0 · Created by Hamdan Sayed. AND ANSH TECHIKA
              </div>
            </div>

            <button
              type="button"
              onClick={handleEnterPolarOS}
              className="w-full max-w-xs py-3.5 px-6 rounded-2xl bg-gradient-to-r from-white via-sky-100 to-sky-200 hover:from-sky-50 hover:to-white text-slate-950 font-extrabold text-sm tracking-wide shadow-2xl cursor-pointer transition-all active:scale-[0.98]"
            >
              ENTER POLAR OS
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};
