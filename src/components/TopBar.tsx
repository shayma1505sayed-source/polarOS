import React, { useEffect, useState } from 'react';
import {
  BatteryCharging,
  BatteryFull,
  Bell,
  Bluetooth,
  Info,
  Lock,
  Power,
  Search,
  Settings,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  User,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { PolarLogo } from './PolarLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { CreatorBadge } from './CreatorBadge';

export const TopBar: React.FC = () => {
  const {
    preferences,
    windows,
    activeWindowId,
    apps,
    notifications,
    openApp,
    lockScreen,
    restartOS,
    controlCentreOpen,
    setControlCentreOpen,
    notificationsOpen,
    setNotificationsOpen,
    setSpotlightOpen,
    markNotificationsRead,
    setShowActivationWizard,
    replayWelcomeAnimation,
    activeProfile,
    isVerifiedCreator,
  } = useOS();

  const [now, setNow] = useState(new Date());
  const [menuOpen, setMenuOpen] = useState(false);
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [charging, setCharging] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener: (e: string, cb: () => void) => void;
      }>;
    };
    if (nav.getBattery) {
      nav
        .getBattery()
        .then((bat) => {
          const update = () => {
            setBatteryLevel(Math.round(bat.level * 100));
            setCharging(bat.charging);
          };
          update();
          bat.addEventListener('levelchange', update);
          bat.addEventListener('chargingchange', update);
        })
        .catch(() => {});
    }
  }, []);

  const activeWindow = windows.find((w) => w.id === activeWindowId && !w.minimized);
  const activeApp = activeWindow ? apps.find((a) => a.id === activeWindow.appId) : null;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const dateText = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  const timeText = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: preferences.clockFormat === '12h',
  });

  return (
    <header className="fixed top-0 left-0 right-0 z-30 h-9 px-3 sm:px-4 flex items-center justify-between bg-white/70 dark:bg-slate-950/75 backdrop-blur-xl border-b border-white/50 dark:border-white/10 text-slate-900 dark:text-slate-100 text-xs">
      {/* Left: Brand & Active App */}
      <div className="relative flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="POLAR OS Menu"
        >
          <PolarLogo size={18} variant="minimal" />
          <span className="font-display font-bold tracking-tight">POLAR OS</span>
        </button>

        {activeApp && (
          <div className="hidden sm:flex items-center gap-2 text-slate-600 dark:text-slate-300 truncate">
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-900 dark:text-white truncate">
              {activeApp.name}
            </span>
          </div>
        )}

        {menuOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
            <div className="absolute left-0 top-9 z-50 w-56 rounded-2xl bg-white/90 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-xl py-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  openApp('settings', { section: 'about' });
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-sky-500/10 text-left cursor-pointer"
              >
                <Info className="w-3.5 h-3.5 text-sky-500" />
                <span>About POLAR OS 1.0</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  openApp('settings');
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-sky-500/10 text-left cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-slate-500" />
                <span>System Settings</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setShowActivationWizard(true);
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-sky-500/10 text-left cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5 text-sky-500" />
                <span>Device OS Integration</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  replayWelcomeAnimation(false);
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-sky-500/10 text-left cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-500" />
                <span>Replay Welcome Intro</span>
              </button>
              <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  lockScreen();
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-sky-500/10 text-left cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-slate-500" />
                <span>Lock Screen</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  restartOS();
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-left cursor-pointer"
              >
                <Power className="w-3.5 h-3.5" />
                <span>Restart POLAR OS</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Center: Spotlight Search & Time */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSpotlightOpen(true)}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/5 dark:bg-white/10 hover:bg-slate-900/10 dark:hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          title="Spotlight & Semantic Search (Ctrl/Cmd + K)"
        >
          <Search className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
          <span className="hidden md:inline text-slate-600 dark:text-slate-300">Search OS</span>
        </button>
      </div>

      {/* Right: Hardware & Control Triggers */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => openApp('settings', { section: isVerifiedCreator ? 'creator' : 'accounts' })}
          className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer max-w-[220px]"
          title={`${activeProfile.name}${activeProfile.email ? ` (${activeProfile.email})` : ''}`}
        >
          {activeProfile.avatar ? (
            <img
              src={activeProfile.avatar}
              alt={activeProfile.name}
              referrerPolicy="no-referrer"
              className="w-4 h-4 rounded-full object-cover border border-white/50 shrink-0"
            />
          ) : (
            <User className="w-3.5 h-3.5 text-sky-500 shrink-0" />
          )}
          <span className="font-medium truncate">{activeProfile.name.split(' ')[0]}</span>
          {isVerifiedCreator && <CreatorBadge compact />}
        </button>

        <div className="hidden lg:block">
          <PWAInstallButton compact label="Install OS" />
        </div>
        <span className="hidden md:inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
          {preferences.wifiEnabled && !preferences.airplaneMode ? (
            <Wifi className="w-3.5 h-3.5" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-slate-400" />
          )}
          {preferences.bluetoothEnabled && !preferences.airplaneMode && (
            <Bluetooth className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
          )}
        </span>

        {batteryLevel !== null && (
          <span className="hidden sm:inline-flex items-center gap-1 tabular-nums text-slate-700 dark:text-slate-200">
            {charging ? (
              <BatteryCharging className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <BatteryFull className="w-3.5 h-3.5" />
            )}
            <span>{batteryLevel}%</span>
          </span>
        )}

        <button
          type="button"
          onClick={() => {
            setNotificationsOpen(false);
            setControlCentreOpen((v) => !v);
          }}
          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
            controlCentreOpen
              ? 'bg-sky-500 text-white'
              : 'hover:bg-slate-900/10 dark:hover:bg-white/10'
          }`}
          aria-label="Open Control Centre"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            setControlCentreOpen(false);
            if (!notificationsOpen) markNotificationsRead();
            setNotificationsOpen((v) => !v);
          }}
          className={`relative flex items-center gap-1.5 px-2 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            notificationsOpen
              ? 'bg-sky-500 text-white'
              : 'hover:bg-slate-900/10 dark:hover:bg-white/10'
          }`}
          aria-label="Open Notification Centre"
        >
          <Bell className="w-3.5 h-3.5" />
          {unreadCount > 0 && (
            <span className="min-w-[16px] h-4 px-1 rounded-full bg-sky-500 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
              {unreadCount}
            </span>
          )}
          <span className="hidden sm:inline font-medium tabular-nums">
            {dateText} · {timeText}
          </span>
          <span className="sm:hidden font-medium tabular-nums">{timeText}</span>
        </button>
      </div>
    </header>
  );
};
