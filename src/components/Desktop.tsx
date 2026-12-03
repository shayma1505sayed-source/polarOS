import React, { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Sparkles } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { AppId } from '../types/os';
import { AppIcon } from './AppIcon';
import { TopBar } from './TopBar';
import { Dock } from './Dock';
import { WindowFrame } from './WindowFrame';
import { ControlCentre } from './ControlCentre';
import { NotificationCentre } from './NotificationCentre';
import { SpotlightModal } from './SpotlightModal';
import { AppLauncher } from './AppLauncher';
import { DesktopContextMenu } from './DesktopContextMenu';

import { PolarAIApp } from '../apps/PolarAIApp';
import { PolarBrowserApp } from '../apps/PolarBrowserApp';
import { PolarSettingsApp } from '../apps/PolarSettingsApp';
import { PolarFilesApp } from '../apps/PolarFilesApp';
import { PolarGalleryApp } from '../apps/PolarGalleryApp';
import { PolarMusicApp } from '../apps/PolarMusicApp';
import { PolarWeatherApp } from '../apps/PolarWeatherApp';
import { PolarNotesApp } from '../apps/PolarNotesApp';
import { PolarCalculatorApp } from '../apps/PolarCalculatorApp';
import { PolarClockApp } from '../apps/PolarClockApp';
import { PolarCalendarApp } from '../apps/PolarCalendarApp';
import { PolarStoreApp } from '../apps/PolarStoreApp';
import { PolarMailApp } from '../apps/PolarMailApp';
import { PolarTerminalApp } from '../apps/PolarTerminalApp';
import { PolarCameraApp } from '../apps/PolarCameraApp';
import { PolarControlApp } from '../apps/PolarControlApp';
import { PolarWorldsApp } from '../apps/PolarWorldsApp';
import { PolarMapsApp } from '../apps/PolarMapsApp';

function renderAppContent(appId: AppId, payload?: Record<string, unknown>) {
  switch (appId) {
    case 'ai':
      return <PolarAIApp payload={payload} />;
    case 'browser':
      return <PolarBrowserApp payload={payload} />;
    case 'settings':
      return <PolarSettingsApp payload={payload} />;
    case 'files':
      return <PolarFilesApp payload={payload} />;
    case 'gallery':
      return <PolarGalleryApp payload={payload} />;
    case 'music':
      return <PolarMusicApp />;
    case 'weather':
      return <PolarWeatherApp payload={payload} />;
    case 'notes':
      return <PolarNotesApp payload={payload} />;
    case 'calculator':
      return <PolarCalculatorApp />;
    case 'clock':
      return <PolarClockApp />;
    case 'calendar':
      return <PolarCalendarApp />;
    case 'store':
      return <PolarStoreApp />;
    case 'mail':
      return <PolarMailApp payload={payload} />;
    case 'terminal':
      return <PolarTerminalApp />;
    case 'camera':
      return <PolarCameraApp />;
    case 'control':
      return <PolarControlApp />;
    case 'worlds':
      return <PolarWorldsApp />;
    case 'maps':
      return <PolarMapsApp payload={payload} />;
  }
}

export const Desktop: React.FC = () => {
  const {
    apps,
    windows,
    preferences,
    activeWallpaperUrl,
    activeProfile,
    openApp,
  } = useOS();

  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null);
  const [quickPrompt, setQuickPrompt] = useState('');

  const desktopApps = apps.filter((a) => a.installed && a.pinnedDesktop);

  const brightnessFilter = `brightness(${preferences.brightness}%) ${
    preferences.nightShift ? 'sepia(0.22) saturate(0.95)' : ''
  }`;

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={{ filter: brightnessFilter }}
      onContextMenu={(e) => {
        if ((e.target as HTMLElement).closest('section[aria-label]')) return;
        e.preventDefault();
        setCtxMenu({ x: e.clientX, y: e.clientY });
      }}
    >
      {/* Wallpaper Layer */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-all duration-500"
        style={{ backgroundImage: `url("${activeWallpaperUrl}")` }}
      />
      <div className="absolute inset-0 bg-slate-900/10 dark:bg-slate-950/35 pointer-events-none" />

      <TopBar />

      {/* Desktop Canvas: Icons + Quick AI Glance */}
      <main className="relative z-10 h-full pt-12 pb-24 px-4 sm:px-6 flex flex-col md:flex-row items-start justify-between gap-6 pointer-events-none">
        {preferences.showDesktopIcons && (
          <div className="grid grid-cols-3 sm:grid-cols-2 md:grid-flow-col md:grid-rows-5 gap-2.5 sm:gap-3 pointer-events-auto">
            {desktopApps.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => openApp(app.id)}
                className="group w-20 sm:w-24 p-2 rounded-2xl hover:bg-white/25 dark:hover:bg-slate-900/45 backdrop-blur-sm border border-transparent hover:border-white/35 flex flex-col items-center text-center gap-1.5 transition-all cursor-pointer"
              >
                <AppIcon
                  appId={app.id}
                  size="lg"
                  className="group-hover:scale-105 transition-transform"
                />
                <span className="text-[11px] font-medium text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)] leading-tight line-clamp-2">
                  {app.shortName}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Right Desktop Glass Glance Widget */}
        <div className="hidden lg:flex flex-col gap-3 w-80 ml-auto mt-2 pointer-events-auto">
          <div className="rounded-3xl bg-white/70 dark:bg-slate-900/72 backdrop-blur-2xl border border-white/55 dark:border-white/15 p-4 shadow-xl text-slate-900 dark:text-slate-100">
            <div className="text-xs font-medium text-sky-700 dark:text-sky-300">
              POLAR OS 1.0 · {activeProfile.name}
            </div>
            <div className="font-display text-lg font-bold mt-0.5">
              Beyond Technology. Beyond Limits.
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!quickPrompt.trim()) return;
                openApp('ai', { initialPrompt: quickPrompt.trim() });
                setQuickPrompt('');
              }}
              className="mt-3 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder="Ask POLAR AI anything..."
                className="flex-1 px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-800/85 border border-slate-200/80 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
              <button
                type="submit"
                className="p-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white cursor-pointer shrink-0"
                title="Ask POLAR AI"
              >
                <Sparkles className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </main>

      {/* Open Application Windows */}
      <AnimatePresence>
        {windows.map((win) => (
          <WindowFrame key={win.id} win={win}>
            {renderAppContent(win.appId, win.payload)}
          </WindowFrame>
        ))}
      </AnimatePresence>

      <Dock />
      <ControlCentre />
      <NotificationCentre />
      <SpotlightModal />
      <AppLauncher />

      {ctxMenu && (
        <DesktopContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          onClose={() => setCtxMenu(null)}
        />
      )}
    </div>
  );
};
