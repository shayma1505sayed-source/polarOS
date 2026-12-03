import React from 'react';
import { Home, LayoutGrid } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { AppIcon } from './AppIcon';

export const Dock: React.FC = () => {
  const {
    apps,
    windows,
    activeWindowId,
    openApp,
    focusWindow,
    minimizeWindow,
    minimizeAllWindows,
    preferences,
    launcherOpen,
    setLauncherOpen,
    mails,
  } = useOS();

  const dockApps = apps.filter(
    (app) => app.installed && (app.pinnedDock || windows.some((w) => w.appId === app.id))
  );

  const unreadMailCount = mails.filter((m) => m.folder === 'inbox' && !m.read).length;

  const sizeMap = {
    compact: 'sm' as const,
    standard: 'md' as const,
    large: 'lg' as const,
  };

  const iconSize = sizeMap[preferences.dockSize] || 'md';

  return (
    <nav
      aria-label="Application Dock"
      className="fixed bottom-2.5 left-1/2 -translate-x-1/2 z-30 max-w-[96vw] overflow-x-auto"
    >
      <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 py-2 rounded-2xl bg-white/75 dark:bg-slate-900/75 backdrop-blur-2xl border border-white/60 dark:border-white/15 shadow-2xl shadow-slate-950/20">
        {/* App Launcher Grid Button */}
        <button
          type="button"
          onClick={() => setLauncherOpen((v) => !v)}
          className={`group relative flex flex-col items-center justify-center p-1 rounded-xl transition-transform duration-150 hover:-translate-y-1 cursor-pointer shrink-0 ${
            launcherOpen ? 'bg-sky-500/20' : ''
          }`}
          title="All Applications"
        >
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-slate-100 to-slate-300 dark:from-slate-700 dark:to-slate-900 border border-white/50 dark:border-white/15 flex items-center justify-center shadow-sm">
            <LayoutGrid className="w-5 h-5 text-slate-800 dark:text-sky-200" />
          </div>
          <span className="sr-only">Applications</span>
        </button>

        {/* Home / Show Desktop Button */}
        <button
          type="button"
          onClick={minimizeAllWindows}
          className="group relative flex flex-col items-center justify-center p-1 rounded-xl transition-transform duration-150 hover:-translate-y-1 cursor-pointer shrink-0"
          title="Home / Desktop"
        >
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-white to-sky-100 dark:from-slate-800 dark:to-slate-900 border border-white/60 dark:border-white/15 flex items-center justify-center shadow-sm">
            <Home className="w-5 h-5 text-sky-600 dark:text-sky-300" />
          </div>
          <span className="sr-only">Home</span>
        </button>

        <div className="w-px h-7 bg-slate-300/70 dark:bg-white/15 mx-0.5 shrink-0" />

        {dockApps.map((app) => {
          const win = windows.find((w) => w.appId === app.id);
          const isActive = win && win.id === activeWindowId && !win.minimized;
          const isRunning = Boolean(win);

          return (
            <button
              key={app.id}
              type="button"
              onClick={() => {
                if (win) {
                  if (isActive) {
                    minimizeWindow(win.id);
                  } else {
                    focusWindow(win.id);
                  }
                } else {
                  openApp(app.id);
                }
              }}
              className="group relative flex flex-col items-center justify-center p-1 rounded-xl transition-transform duration-150 hover:-translate-y-1.5 active:scale-95 cursor-pointer shrink-0"
              title={app.name}
            >
              <AppIcon
                appId={app.id}
                size={iconSize}
                className={isActive ? 'ring-2 ring-sky-400 dark:ring-sky-300' : ''}
              />
              {app.id === 'mail' && unreadMailCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-sky-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
                  {unreadMailCount}
                </span>
              )}
              {/* Tooltip on desktop hover */}
              <span className="pointer-events-none hidden md:block absolute -top-8 px-2 py-0.5 rounded-md bg-slate-900/90 text-white text-[11px] font-medium opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow">
                {app.shortName}
              </span>
              {/* Real running-app indicator */}
              {isRunning && (
                <span
                  className={`mt-1 h-1 rounded-full transition-all ${
                    isActive ? 'w-3.5 bg-sky-500' : 'w-1.5 bg-slate-400 dark:bg-slate-400'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
