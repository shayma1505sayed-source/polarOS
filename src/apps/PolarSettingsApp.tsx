import React, { useEffect, useState } from 'react';
import {
  AppWindow,
  Check,
  Clock,
  Cpu,
  Crown,
  Globe,
  HardDrive,
  Info,
  LogOut,
  Monitor,
  Moon,
  Palette,
  PlayCircle,
  RotateCcw,
  Shield,
  Smartphone,
  Sparkles,
  Sun,
  Upload,
  User,
  Volume2,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { WALLPAPERS } from '../data/defaults';
import { AccentColor } from '../types/os';
import { PolarLogo } from '../components/PolarLogo';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useDeviceIntegration } from '../hooks/useDeviceIntegration';
import { playSystemChime } from '../services/soundEngine';
import { CreatorBadge } from '../components/CreatorBadge';
import { ProfileCustomizer } from '../components/ProfileCustomizer';
import { CreatorDashboardPanel } from '../components/CreatorDashboardPanel';

const SETTINGS_ACCENTS: Array<{ id: AccentColor; label: string; color: string }> = [
  { id: 'ice', label: 'Ice Blue', color: '#38bdf8' },
  { id: 'arctic', label: 'Arctic Cyan', color: '#22d3ee' },
  { id: 'silver', label: 'Frost Silver', color: '#94a3b8' },
  { id: 'aurora', label: 'Aurora Mint', color: '#34d399' },
  { id: 'indigo', label: 'Polar Indigo', color: '#818cf8' },
];

type SectionId =
  | 'personalization'
  | 'display'
  | 'sound'
  | 'language'
  | 'accounts'
  | 'creator'
  | 'device'
  | 'privacy'
  | 'apps'
  | 'storage'
  | 'system'
  | 'about';

const LOCALIZED_TITLES: Record<string, Record<SectionId, string>> = {
  en: {
    personalization: 'Personalization',
    display: 'Display',
    sound: 'Sound',
    language: 'Language',
    accounts: 'User Accounts',
    creator: 'Creator Dashboard',
    device: 'Device OS',
    privacy: 'Privacy',
    apps: 'Applications',
    storage: 'Storage',
    system: 'System Info',
    about: 'About POLAR OS',
  },
  ar: {
    personalization: 'التخصيص',
    display: 'الشاشة',
    sound: 'الصوت',
    language: 'اللغة',
    accounts: 'الحسابات',
    creator: 'لوحة المنشئ',
    device: 'تكامل الجهاز',
    privacy: 'الخصوصية',
    apps: 'التطبيقات',
    storage: 'التخزين',
    system: 'معلومات النظام',
    about: 'حول POLAR OS',
  },
  es: {
    personalization: 'Personalización',
    display: 'Pantalla',
    sound: 'Sonido',
    language: 'Idioma',
    accounts: 'Cuentas',
    creator: 'Panel del Creador',
    device: 'Sistema del Dispositivo',
    privacy: 'Privacidad',
    apps: 'Aplicaciones',
    storage: 'Almacenamiento',
    system: 'Sistema',
    about: 'Acerca de POLAR OS',
  },
  fr: {
    personalization: 'Personnalisation',
    display: 'Affichage',
    sound: 'Son',
    language: 'Langue',
    accounts: 'Comptes',
    creator: 'Espace Créateur',
    device: 'Appareil & OS',
    privacy: 'Confidentialité',
    apps: 'Applications',
    storage: 'Stockage',
    system: 'Système',
    about: 'À propos',
  },
  ja: {
    personalization: 'パーソナライズ',
    display: 'ディスプレイ',
    sound: 'サウンド',
    language: '言語と地域',
    accounts: 'アカウント',
    creator: 'クリエイター管理',
    device: 'デバイス連携',
    privacy: 'プライバシー',
    apps: 'アプリケーション',
    storage: 'ストレージ',
    system: 'システム情報',
    about: 'POLAR OS について',
  },
};

const BASE_SECTIONS: Array<{ id: SectionId; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'personalization', icon: Palette },
  { id: 'display', icon: Monitor },
  { id: 'sound', icon: Volume2 },
  { id: 'language', icon: Globe },
  { id: 'accounts', icon: User },
  { id: 'creator', icon: Crown },
  { id: 'device', icon: Smartphone },
  { id: 'privacy', icon: Shield },
  { id: 'apps', icon: AppWindow },
  { id: 'storage', icon: HardDrive },
  { id: 'system', icon: Cpu },
  { id: 'about', icon: Info },
];

export const PolarSettingsApp: React.FC<{ payload?: Record<string, unknown> }> = ({ payload }) => {
  const {
    preferences,
    updatePreferences,
    profiles,
    activeProfile,
    switchProfile,
    addProfile,
    updateProfile,
    apps,
    updateAppManifest,
    files,
    notes,
    photos,
    resetOSData,
    pushNotification,
    activationStatus,
    setShowActivationWizard,
    setWizardRequestedStep,
    externalApps,
    toggleExternalAppEnabled,
    replayWelcomeAnimation,
    googleUser,
    polarAccountUser,
    isVerifiedCreator,
    authBusy,
    authError,
    signInWithGoogle,
    signOutCurrentAccount,
    loginPolarAccount,
    registerPolarAccount,
  } = useOS();

  const {
    info: deviceInfo,
    permissions: devicePerms,
    requestNotifications,
    requestGeolocation,
    toggleFullscreen,
  } = useDeviceIntegration();

  const visibleSections = BASE_SECTIONS.filter(
    (s) => s.id !== 'creator' || isVerifiedCreator
  );

  const [section, setSection] = useState<SectionId>('personalization');
  const [newProfileName, setNewProfileName] = useState('');
  const [editDisplayName, setEditDisplayName] = useState(activeProfile.name);
  const [newPasscode, setNewPasscode] = useState(activeProfile.passcode || '');
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [polarAuthMode, setPolarAuthMode] = useState<'none' | 'login' | 'register'>('none');
  const [polarName, setPolarName] = useState('');
  const [polarEmail, setPolarEmail] = useState('');
  const [polarPassword, setPolarPassword] = useState('');

  const labels = LOCALIZED_TITLES[preferences.language] || LOCALIZED_TITLES.en;

  useEffect(() => {
    setEditDisplayName(activeProfile.name);
    setNewPasscode(activeProfile.passcode || '');
  }, [activeProfile.id, activeProfile.name, activeProfile.passcode]);

  useEffect(() => {
    const s = payload?.section;
    if (typeof s === 'string' && visibleSections.some((sec) => sec.id === s)) {
      setSection(s as SectionId);
    }
  }, [payload?.section, isVerifiedCreator]);

  const storageBytes = Object.keys(localStorage)
    .filter((k) => k.startsWith('polar_os_'))
    .reduce((sum, k) => sum + (localStorage.getItem(k)?.length || 0) * 2, 0);

  const handleWallpaperUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      updatePreferences({ customWallpaperUrl: String(reader.result || '') });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="h-full flex flex-col md:flex-row bg-white/75 dark:bg-slate-950/75">
      {/* Mobile Section Bar */}
      <div className="md:hidden border-b border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60 px-2.5 py-2 flex items-center gap-1.5 overflow-x-auto">
        {visibleSections.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSection(s.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                section === s.id
                  ? 'bg-sky-500 text-white'
                  : 'text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-slate-800/70'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{labels[s.id]}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-56 border-r border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/50 p-2.5 overflow-y-auto space-y-1 shrink-0">
        {visibleSections.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSection(s.id)}
              className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2.5 cursor-pointer transition-colors ${
                section === s.id
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{labels[s.id]}</span>
            </button>
          );
        })}
      </aside>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
        {section === 'personalization' && (
          <div className="space-y-6 max-w-2xl">
            <h2 className="font-display text-xl font-bold">{labels.personalization}</h2>

            {/* Dark Mode Toggle */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {preferences.theme === 'dark' ? (
                  <Moon className="w-5 h-5 text-sky-400" />
                ) : (
                  <Sun className="w-5 h-5 text-amber-500" />
                )}
                <div>
                  <div className="text-sm font-semibold">Appearance Mode</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Switch between Arctic Light and Midnight Dark modes
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0">
                <button
                  type="button"
                  onClick={() => updatePreferences({ theme: 'light' })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    preferences.theme === 'light'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => updatePreferences({ theme: 'dark' })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    preferences.theme === 'dark'
                      ? 'bg-slate-700 text-white shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Dark
                </button>
              </div>
            </div>

            {/* Wallpapers */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Desktop Wallpaper</h3>
                <label className="px-3 py-1.5 rounded-xl bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-medium flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Custom</span>
                  <input type="file" accept="image/*" onChange={handleWallpaperUpload} className="hidden" />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {WALLPAPERS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() =>
                      updatePreferences({ wallpaperId: wp.id, customWallpaperUrl: undefined })
                    }
                    className={`rounded-2xl overflow-hidden border-2 text-left cursor-pointer transition-all ${
                      preferences.wallpaperId === wp.id && !preferences.customWallpaperUrl
                        ? 'border-sky-500 shadow-md'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <img
                      src={wp.url}
                      alt={wp.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-24 object-cover"
                    />
                    <div className="p-2 text-xs font-medium bg-white dark:bg-slate-900">
                      {wp.name}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Accent Color & Clock Format */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="text-sm font-semibold">Accent Color</div>
                <div className="flex items-center gap-2.5">
                  {SETTINGS_ACCENTS.map((swatch) => (
                    <button
                      key={swatch.id}
                      type="button"
                      title={swatch.label}
                      onClick={() => updatePreferences({ accentColor: swatch.id })}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                        preferences.accentColor === swatch.id
                          ? 'border-slate-900 dark:border-white scale-110 shadow-md'
                          : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: swatch.color }}
                    />
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="text-sm font-semibold flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-sky-500" />
                  <span>Clock Format</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['12h', '24h'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => updatePreferences({ clockFormat: fmt })}
                      className={`py-1.5 px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                        preferences.clockFormat === fmt
                          ? 'bg-sky-500 text-white shadow-sm'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {fmt === '12h' ? '12-Hour' : '24-Hour'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Dock & Desktop */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Dock Icon Size</span>
                <select
                  value={preferences.dockSize}
                  onChange={(e) =>
                    updatePreferences({ dockSize: e.target.value as typeof preferences.dockSize })
                  }
                  className="text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5"
                >
                  <option value="compact">Compact</option>
                  <option value="standard">Standard</option>
                  <option value="large">Large</option>
                </select>
              </div>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm font-medium">Show Desktop Icons</span>
                <input
                  type="checkbox"
                  checked={preferences.showDesktopIcons}
                  onChange={(e) => updatePreferences({ showDesktopIcons: e.target.checked })}
                  className="accent-sky-500 w-4 h-4"
                />
              </label>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Replay the Polar Bear snowfall startup animation and welcome voice
                </span>
                <button
                  type="button"
                  onClick={() => replayWelcomeAnimation(false)}
                  className="px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>Replay Welcome Animation</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {section === 'display' && (
          <div className="space-y-5 max-w-xl">
            <h2 className="font-display text-xl font-bold">{labels.display}</h2>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium">Brightness</span>
                  <span className="font-mono tabular-nums">{preferences.brightness}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={115}
                  value={preferences.brightness}
                  onChange={(e) => updatePreferences({ brightness: Number(e.target.value) })}
                  className="w-full accent-sky-500"
                />
              </div>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm font-medium">Night Shift (Warm Display)</span>
                <input
                  type="checkbox"
                  checked={preferences.nightShift}
                  onChange={(e) => updatePreferences({ nightShift: e.target.checked })}
                  className="accent-sky-500 w-4 h-4"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm font-medium">Glassmorphism Blur Effects</span>
                <input
                  type="checkbox"
                  checked={preferences.glassBlur}
                  onChange={(e) => updatePreferences({ glassBlur: e.target.checked })}
                  className="accent-sky-500 w-4 h-4"
                />
              </label>
            </div>
          </div>
        )}

        {section === 'sound' && (
          <div className="space-y-5 max-w-xl">
            <h2 className="font-display text-xl font-bold">{labels.sound}</h2>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium">Master Output Volume</span>
                  <span className="font-mono tabular-nums">{preferences.volume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={preferences.volume}
                  onChange={(e) => updatePreferences({ volume: Number(e.target.value) })}
                  className="w-full accent-sky-500"
                />
              </div>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm font-medium">System UI Chimes</span>
                <input
                  type="checkbox"
                  checked={preferences.soundEffects}
                  onChange={(e) => updatePreferences({ soundEffects: e.target.checked })}
                  className="accent-sky-500 w-4 h-4"
                />
              </label>
              <button
                type="button"
                onClick={() => playSystemChime('notify', preferences.volume / 100)}
                className="px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 text-xs font-semibold cursor-pointer"
              >
                Test System Chime
              </button>
            </div>
          </div>
        )}

        {section === 'language' && (
          <div className="space-y-5 max-w-xl">
            <h2 className="font-display text-xl font-bold">{labels.language}</h2>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <label className="block text-xs font-medium text-slate-500">System Language</label>
              <select
                value={preferences.language}
                onChange={(e) =>
                  updatePreferences({ language: e.target.value as typeof preferences.language })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm"
              >
                <option value="en">English (United States)</option>
                <option value="ar">العربية (Arabic)</option>
                <option value="es">Español (Spanish)</option>
                <option value="fr">Français (French)</option>
                <option value="ja">日本語 (Japanese)</option>
              </select>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Active locale: <strong className="uppercase">{preferences.language}</strong>
              </p>
            </div>
          </div>
        )}

        {section === 'accounts' && (
          <div className="space-y-5 max-w-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold">{labels.accounts}</h2>
              {isVerifiedCreator && (
                <button
                  type="button"
                  onClick={() => setSection('creator')}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-slate-200 via-sky-100 to-cyan-200 text-slate-900 border border-sky-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Crown className="w-3.5 h-3.5 text-sky-700" />
                  <span>Open Creator Dashboard</span>
                </button>
              )}
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs text-rose-600 dark:text-rose-300">
                {authError}
              </div>
            )}

            <ProfileCustomizer variant="settings" />

            {/* Google Account Integration Card */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Google Account
                </span>
                {googleUser && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                    Connected
                  </span>
                )}
              </div>

              {googleUser ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {googleUser.photoURL && (
                      <img
                        src={googleUser.photoURL}
                        alt={googleUser.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{googleUser.name}</div>
                      <div className="text-xs text-slate-500 truncate">{googleUser.email}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => signInWithGoogle()}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium cursor-pointer"
                    >
                      Switch Account
                    </button>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => signOutCurrentAccount()}
                      className="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-300 text-xs font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => signInWithGoogle()}
                  className="gsi-material-button"
                >
                  <div className="gsi-material-button-content-wrapper">
                    <span>Continue with Google</span>
                  </div>
                </button>
              )}
            </div>

            {/* POLAR Cloud Account */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                POLAR Account
              </div>
              {polarAccountUser ? (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">{polarAccountUser.name}</div>
                    <div className="text-xs text-slate-500">{polarAccountUser.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => signOutCurrentAccount()}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-300 text-xs font-medium cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              ) : polarAuthMode === 'none' ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPolarAuthMode('login')}
                    className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Sign In with POLAR Account
                  </button>
                  <button
                    type="button"
                    onClick={() => setPolarAuthMode('register')}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                  >
                    Create POLAR Account
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      if (polarAuthMode === 'register') {
                        await registerPolarAccount(polarName.trim(), polarEmail.trim(), polarPassword);
                      } else {
                        await loginPolarAccount(polarEmail.trim(), polarPassword);
                      }
                      setPolarAuthMode('none');
                      setPolarPassword('');
                    } catch {
                      // authError shows above
                    }
                  }}
                  className="space-y-2.5"
                >
                  {polarAuthMode === 'register' && (
                    <input
                      type="text"
                      required
                      value={polarName}
                      onChange={(e) => setPolarName(e.target.value)}
                      placeholder="Full name"
                      className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs"
                    />
                  )}
                  <input
                    type="email"
                    required
                    value={polarEmail}
                    onChange={(e) => setPolarEmail(e.target.value)}
                    placeholder="Email address"
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={polarPassword}
                    onChange={(e) => setPolarPassword(e.target.value)}
                    placeholder="Password (min 6 chars)"
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPolarAuthMode('none')}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="px-4 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      {polarAuthMode === 'register' ? 'Create Account' : 'Sign In'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="space-y-2.5">
              {profiles.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold truncate">{p.name}</span>
                      {p.badge === 'Official Creator' && p.accountType === 'CREATOR' && (
                        <CreatorBadge compact />
                      )}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {p.role}
                      {p.email ? ` · ${p.email}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchProfile(p.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
                      activeProfile.id === p.id
                        ? 'bg-sky-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    {activeProfile.id === p.id ? 'Active' : 'Switch'}
                  </button>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="text-xs font-semibold">Edit Active Profile ({activeProfile.name})</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  placeholder="Display name"
                  className="flex-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs"
                />
                <input
                  type="password"
                  value={newPasscode}
                  onChange={(e) => setNewPasscode(e.target.value)}
                  placeholder="Passcode (optional)"
                  className="w-36 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    updateProfile(activeProfile.id, {
                      name: editDisplayName.trim() || activeProfile.name,
                      passcode: newPasscode,
                    });
                    setSavedFeedback(true);
                    pushNotification('settings', 'Profile Updated', 'Saved account settings.');
                    window.setTimeout(() => setSavedFeedback(false), 1800);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  {savedFeedback && <Check className="w-3.5 h-3.5" />}
                  <span>Save</span>
                </button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex gap-2">
              <input
                type="text"
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                placeholder="New local profile name..."
                className="flex-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newProfileName.trim()) return;
                  addProfile({
                    name: newProfileName.trim(),
                    role: 'Standard User',
                    avatar: '',
                    passcode: '',
                  });
                  setNewProfileName('');
                }}
                className="px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium cursor-pointer"
              >
                Add Profile
              </button>
            </div>
          </div>
        )}

        {section === 'creator' && <CreatorDashboardPanel />}

        {section === 'device' && (
          <div className="space-y-5 max-w-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold">{labels.device}</h2>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                  activationStatus === 'activated'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                }`}
              >
                {activationStatus === 'activated'
                  ? 'POLAR OS ACTIVATED'
                  : activationStatus === 'deferred'
                  ? 'Running Alongside Current OS'
                  : 'Pending Activation'}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm">
                    Detected Device: {deviceInfo.osType} ({deviceInfo.formFactor})
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                    {deviceInfo.browserEngine} ·{' '}
                    {deviceInfo.isStandalone ? 'Standalone Installed App' : 'Browser Session'}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <PWAInstallButton />
                  {deviceInfo.supportsFullscreen && (
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium cursor-pointer"
                    >
                      {deviceInfo.isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Mode'}
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">
                  Permissions: Notifications ({devicePerms.notifications}) · Location (
                  {devicePerms.geolocation})
                </span>
                <div className="flex items-center gap-2">
                  {devicePerms.notifications !== 'granted' && (
                    <button
                      type="button"
                      onClick={requestNotifications}
                      className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 font-medium cursor-pointer"
                    >
                      Enable Notifications
                    </button>
                  )}
                  {devicePerms.geolocation !== 'granted' && (
                    <button
                      type="button"
                      onClick={requestGeolocation}
                      className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 font-medium cursor-pointer"
                    >
                      Enable Location
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
              <div className="font-semibold text-sm">Compatible Device &amp; Web Shortcuts</div>
              <p className="text-slate-500 dark:text-slate-400">
                Choose which real system intents and compatible web applications appear inside POLAR
                App Launcher.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {externalApps.map((ext) => (
                  <label
                    key={ext.id}
                    className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="font-medium truncate">{ext.name}</span>
                    <input
                      type="checkbox"
                      checked={ext.enabled}
                      onChange={() => toggleExternalAppEnabled(ext.id)}
                      className="accent-sky-500"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-sky-50 dark:bg-slate-900 border border-sky-200/70 dark:border-slate-800 space-y-2 text-xs">
              <div className="font-semibold text-sky-800 dark:text-sky-300">
                Platform Safety &amp; Primary Experience Setup
              </div>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                POLAR OS integrates transparently using Web App Installation, OS protocol intents,
                and optional Android Launcher mode without modifying, disabling, or bypassing your
                original operating system.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setWizardRequestedStep('switch-os');
                    setShowActivationWizard(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-semibold cursor-pointer"
                >
                  Change Primary OS Choice
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWizardRequestedStep('device');
                    setShowActivationWizard(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Open Launcher &amp; Permissions Setup
                </button>
              </div>
            </div>
          </div>
        )}

        {section === 'privacy' && (
          <div className="space-y-5 max-w-xl">
            <h2 className="font-display text-xl font-bold">{labels.privacy}</h2>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                POLAR OS stores your files, notes, events, and preferences locally in your browser.
                Camera, Microphone, and Geolocation are only accessed when explicitly triggered inside
                POLAR Camera, POLAR AI, or POLAR Weather.
              </p>
              <button
                type="button"
                onClick={resetOSData}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-semibold cursor-pointer"
              >
                Reset Local OS Data to Factory Defaults
              </button>
            </div>
          </div>
        )}

        {section === 'apps' && (
          <div className="space-y-4 max-w-2xl">
            <h2 className="font-display text-xl font-bold">{labels.apps}</h2>
            <div className="space-y-2">
              {apps.map((app) => (
                <div
                  key={app.id}
                  className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">{app.name}</div>
                    <div className="text-[11px] text-slate-400 truncate">{app.description}</div>
                  </div>
                  <div className="flex items-center gap-3 text-xs shrink-0">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={app.pinnedDesktop}
                        onChange={(e) =>
                          updateAppManifest(app.id, { pinnedDesktop: e.target.checked })
                        }
                        className="accent-sky-500"
                      />
                      <span>Desktop</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={app.pinnedDock}
                        onChange={(e) =>
                          updateAppManifest(app.id, { pinnedDock: e.target.checked })
                        }
                        className="accent-sky-500"
                      />
                      <span>Dock</span>
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'storage' && (
          <div className="space-y-5 max-w-xl">
            <h2 className="font-display text-xl font-bold">{labels.storage}</h2>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-sm font-semibold">
                <span>Local Browser Volume</span>
                <span className="font-mono tabular-nums">
                  {(storageBytes / 1024).toFixed(1)} KB used
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3 pt-2 text-xs">
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800">
                  <div className="text-slate-400">Files</div>
                  <div className="text-base font-bold tabular-nums mt-0.5">{files.length}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800">
                  <div className="text-slate-400">Notes</div>
                  <div className="text-base font-bold tabular-nums mt-0.5">{notes.length}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800">
                  <div className="text-slate-400">Photos</div>
                  <div className="text-base font-bold tabular-nums mt-0.5">{photos.length}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {section === 'system' && (
          <div className="space-y-5 max-w-xl">
            <h2 className="font-display text-xl font-bold">{labels.system}</h2>
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              <div className="p-3.5 flex justify-between">
                <span className="text-slate-500">Operating System</span>
                <span className="font-semibold">POLAR OS 1.0</span>
              </div>
              <div className="p-3.5 flex justify-between">
                <span className="text-slate-500">Logical CPU Cores</span>
                <span className="font-mono tabular-nums">{navigator.hardwareConcurrency || 4}</span>
              </div>
              <div className="p-3.5 flex justify-between">
                <span className="text-slate-500">Display Resolution</span>
                <span className="font-mono tabular-nums">
                  {window.innerWidth} x {window.innerHeight}
                </span>
              </div>
              <div className="p-3.5 flex justify-between">
                <span className="text-slate-500">Platform</span>
                <span className="font-mono">{navigator.platform}</span>
              </div>
            </div>
          </div>
        )}

        {section === 'about' && (
          <div className="max-w-xl space-y-5">
            <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-100 via-white to-sky-50 dark:from-slate-900 dark:via-slate-900 dark:to-sky-950/40 border border-slate-200 dark:border-slate-800 flex flex-col items-center text-center">
              <PolarLogo size={76} className="mb-4 drop-shadow-lg" />
              <h2 className="font-display text-2xl font-bold tracking-tight">POLAR OS 1.0</h2>
              <p className="text-xs sm:text-sm text-sky-600 dark:text-sky-300 font-semibold tracking-wide uppercase mt-1">
                THE FUTURE IS COLDER. THE EXPERIENCE IS SMARTER.
              </p>
              <p className="text-sm font-semibold mt-4 text-slate-800 dark:text-slate-100">
                Created by Hamdan Sayed. AND ANSH TECHIKA
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={() => replayWelcomeAnimation(false)}
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Replay Welcome Animation</span>
                </button>
                <button
                  type="button"
                  onClick={() => replayWelcomeAnimation(true)}
                  className="px-4 py-2 rounded-xl bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Replay Full Setup</span>
                </button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <h3 className="font-semibold text-slate-900 dark:text-white">
                External APIs &amp; Device Permissions
              </h3>
              <p>
                · <strong>Gemini AI API</strong>: Powers POLAR AI chat, Search &amp; Maps grounding,
                document analysis, TTS narration, and semantic search. (4K Image Studio, Deep
                Reasoning, and Genie 4 Live Stream require a billing-enabled Gemini API key; free
                built-in Studio tools work without a paid key.)
              </p>
              <p>
                · <strong>Google Tasks</strong>: Syncs real to-do lists inside POLAR Calendar when
                you sign in with Google (plus Offline Local Tasks).
              </p>
              <p>
                · <strong>Open-Meteo</strong>: Provides live global weather forecasts without a key.
              </p>
              <p>
                · <strong>Device Permissions</strong>: Camera (POLAR Camera), Microphone (Voice
                Input), and Geolocation (Weather &amp; Maps) are requested only when you use them.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
