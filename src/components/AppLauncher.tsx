import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ExternalLink,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { AppIcon } from './AppIcon';
import { ExternalAppIcon } from './ExternalAppIcon';
import { ExternalAppEntry } from '../types/os';

const CATEGORIES = [
  'All',
  'Favorites',
  'Intelligence',
  'Productivity',
  'Media',
  'Utilities',
  'System',
  'Device & Web',
] as const;

export const AppLauncher: React.FC = () => {
  const {
    launcherOpen,
    setLauncherOpen,
    apps,
    openApp,
    externalApps,
    launcherPrefs,
    updateLauncherPrefs,
    toggleAppFavorite,
    toggleExternalAppFavorite,
    addExternalApp,
    removeExternalApp,
  } = useOS();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customCategory, setCustomCategory] = useState<ExternalAppEntry['category']>('Utilities');

  if (!launcherOpen) return null;

  const isFav = (id: string) => launcherPrefs.favoriteAppIds.includes(id);

  const visibleBuiltin = apps
    .filter((a) => a.installed)
    .filter((a) => {
      if (category === 'Device & Web') return false;
      if (category === 'Favorites') return isFav(a.id);
      return category === 'All' || a.category === category;
    })
    .filter(
      (a) =>
        !search.trim() ||
        a.name.toLowerCase().includes(search.toLowerCase()) ||
        a.description.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => {
      if (!launcherPrefs.favoritesFirst) return 0;
      return Number(isFav(b.id)) - Number(isFav(a.id));
    });

  const visibleExternal = launcherPrefs.showDeviceApps
    ? externalApps
        .filter((e) => e.enabled)
        .filter((e) => {
          if (category === 'All' || category === 'Device & Web') return true;
          if (category === 'Favorites') return Boolean(e.favorite);
          return e.category === category;
        })
        .filter(
          (e) =>
            !search.trim() ||
            e.name.toLowerCase().includes(search.toLowerCase()) ||
            e.description.toLowerCase().includes(search.toLowerCase())
        )
        .sort((a, b) => {
          if (!launcherPrefs.favoritesFirst) return 0;
          return Number(Boolean(b.favorite)) - Number(Boolean(a.favorite));
        })
    : [];

  const handleLaunchExternal = (entry: ExternalAppEntry) => {
    setLauncherOpen(false);
    if (/^https?:\/\//i.test(entry.launchUrl)) {
      window.open(entry.launchUrl, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = entry.launchUrl;
    }
  };

  const handleAddCustomApp = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customName.trim();
    const rawUrl = customUrl.trim();
    if (!name || !rawUrl) return;
    const launchUrl = /^[a-z]+:/i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    let faviconUrl: string | undefined;
    try {
      if (/^https?:\/\//i.test(launchUrl)) {
        const host = new URL(launchUrl).hostname;
        faviconUrl = `https://www.google.com/s2/favicons?domain=${host}&sz=128`;
      }
    } catch {
      // ignore invalid URL parse
    }
    addExternalApp({
      name,
      description: `User-linked compatible app (${launchUrl})`,
      launchUrl,
      faviconUrl,
      iconKey: 'custom',
      category: customCategory,
      sourceType: 'user-linked',
      packageHint: launchUrl,
      enabled: true,
      favorite: false,
    });
    setCustomName('');
    setCustomUrl('');
  };

  const gridClass =
    launcherPrefs.density === 'compact'
      ? 'grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5'
      : launcherPrefs.density === 'comfortable'
      ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4'
      : 'grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 sm:gap-4';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-8">
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-2xl"
        onClick={() => setLauncherOpen(false)}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-4xl max-h-[85vh] flex flex-col rounded-3xl bg-white/88 dark:bg-slate-900/90 backdrop-blur-2xl border border-white/55 dark:border-white/15 shadow-2xl p-5 sm:p-7 text-slate-900 dark:text-slate-100"
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-xl font-bold">POLAR App Launcher</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Built-in POLAR OS modules &amp; compatible device/web applications
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCustomizeOpen((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                customizeOpen
                  ? 'bg-sky-500 text-white'
                  : 'bg-slate-200/70 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Customize</span>
            </button>
            <button
              type="button"
              onClick={() => setLauncherOpen(false)}
              className="p-2 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close App Launcher"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Customization Panel */}
        {customizeOpen && (
          <div className="mb-4 p-4 rounded-2xl bg-sky-50/80 dark:bg-slate-800/80 border border-sky-200/60 dark:border-slate-700 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2">
                  <span className="font-medium">Grid:</span>
                  <select
                    value={launcherPrefs.density}
                    onChange={(e) =>
                      updateLauncherPrefs({
                        density: e.target.value as typeof launcherPrefs.density,
                      })
                    }
                    className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="compact">Compact</option>
                    <option value="standard">Standard</option>
                    <option value="comfortable">Comfortable</option>
                  </select>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={launcherPrefs.favoritesFirst}
                    onChange={(e) => updateLauncherPrefs({ favoritesFirst: e.target.checked })}
                    className="accent-sky-500"
                  />
                  <span>Favorites First</span>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={launcherPrefs.showDeviceApps}
                    onChange={(e) => updateLauncherPrefs({ showDeviceApps: e.target.checked })}
                    className="accent-sky-500"
                  />
                  <span>Show Device &amp; Web Apps</span>
                </label>
              </div>
            </div>

            <form onSubmit={handleAddCustomApp} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700">
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="App Name (e.g., WhatsApp Web)"
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 sm:w-44"
              />
              <input
                type="text"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="URL or scheme (https://... or tel:)"
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              />
              <select
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value as ExternalAppEntry['category'])}
                className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              >
                <option value="Utilities">Utilities</option>
                <option value="Communication">Communication</option>
                <option value="Productivity">Productivity</option>
                <option value="Media">Media</option>
                <option value="Navigation">Navigation</option>
              </select>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-white font-semibold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add App</span>
              </button>
            </form>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search built-in & compatible apps..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
              autoFocus
            />
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 overflow-x-auto">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  category === cat
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-6 pr-1">
          {visibleBuiltin.length > 0 && (
            <section>
              {visibleExternal.length > 0 && (
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5 px-1">
                  POLAR OS Applications ({visibleBuiltin.length})
                </h3>
              )}
              <div className={`grid ${gridClass}`}>
                {visibleBuiltin.map((app) => {
                  const fav = isFav(app.id);
                  return (
                    <div
                      key={app.id}
                      className="group relative p-3 rounded-2xl hover:bg-white/80 dark:hover:bg-slate-800/80 border border-transparent hover:border-slate-200/80 dark:hover:border-slate-700 flex flex-col items-center text-center gap-2 transition-all"
                    >
                      <button
                        type="button"
                        onClick={() => toggleAppFavorite(app.id)}
                        className={`absolute top-2 right-2 p-1 rounded-md transition-opacity cursor-pointer ${
                          fav
                            ? 'opacity-100 text-amber-500'
                            : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-amber-500'
                        }`}
                        title={fav ? 'Remove from Favorites' : 'Add to Favorites'}
                      >
                        <Star className={`w-3.5 h-3.5 ${fav ? 'fill-amber-400' : ''}`} />
                      </button>

                      <button
                        type="button"
                        onClick={() => openApp(app.id)}
                        className="flex flex-col items-center gap-2 w-full cursor-pointer"
                      >
                        <AppIcon
                          appId={app.id}
                          size={launcherPrefs.density === 'compact' ? 'md' : 'xl'}
                          className="group-hover:scale-105 transition-transform"
                        />
                        <div>
                          <div className="text-xs font-semibold leading-tight">{app.name}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                            {app.category}
                          </div>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {visibleExternal.length > 0 && (
            <section>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5 px-1">
                Compatible Device &amp; Web Apps ({visibleExternal.length})
              </h3>
              <div className={`grid ${gridClass}`}>
                {visibleExternal.map((ext) => (
                  <div
                    key={ext.id}
                    className="group relative p-3 rounded-2xl hover:bg-white/80 dark:hover:bg-slate-800/80 border border-transparent hover:border-slate-200/80 dark:hover:border-slate-700 flex flex-col items-center text-center gap-2 transition-all"
                  >
                    <div className="absolute top-2 right-2 flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => toggleExternalAppFavorite(ext.id)}
                        className={`p-1 rounded-md transition-opacity cursor-pointer ${
                          ext.favorite
                            ? 'opacity-100 text-amber-500'
                            : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-amber-500'
                        }`}
                        title={ext.favorite ? 'Unstar' : 'Favorite'}
                      >
                        <Star className={`w-3.5 h-3.5 ${ext.favorite ? 'fill-amber-400' : ''}`} />
                      </button>
                      {ext.sourceType === 'user-linked' && (
                        <button
                          type="button"
                          onClick={() => removeExternalApp(ext.id)}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-rose-500 cursor-pointer"
                          title="Remove Link"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleLaunchExternal(ext)}
                      className="flex flex-col items-center gap-2 w-full cursor-pointer"
                    >
                      <ExternalAppIcon
                        entry={ext}
                        size={launcherPrefs.density === 'compact' ? 'md' : 'xl'}
                      />
                      <div>
                        <div className="text-xs font-semibold leading-tight inline-flex items-center gap-1">
                          <span>{ext.name}</span>
                          <ExternalLink className="w-2.5 h-2.5 text-slate-400" />
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                          {ext.sourceType === 'system-intent' ? 'Device Intent' : ext.category}
                        </div>
                      </div>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {visibleBuiltin.length === 0 && visibleExternal.length === 0 && (
            <div className="py-12 text-center text-xs text-slate-400">
              No matching apps found.
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
