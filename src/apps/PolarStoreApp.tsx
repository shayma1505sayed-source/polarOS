import React, { useState } from 'react';
import { Check, Download, ExternalLink, Search, Trash2 } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { AppIcon } from '../components/AppIcon';

export const PolarStoreApp: React.FC = () => {
  const { apps, updateAppManifest, openApp, pushNotification } = useOS();
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState<string>('All');

  const categories = ['All', 'Intelligence', 'Productivity', 'Media', 'Utilities', 'System'];

  const filtered = apps.filter(
    (a) =>
      (cat === 'All' || a.category === cat) &&
      (!search.trim() ||
        a.name.toLowerCase().includes(search.toLowerCase()) ||
        a.description.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="h-full flex flex-col bg-white/75 dark:bg-slate-950/75">
      {/* Header Banner */}
      <div className="p-5 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-sky-500/15 via-slate-100/50 to-transparent dark:from-sky-500/15 dark:via-slate-900/50">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold">POLAR Store</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage built-in applications, dock pins, and optional AI & World modules
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search POLAR Store..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 mt-4 overflow-x-auto">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer ${
                cat === c
                  ? 'bg-sky-500 text-white'
                  : 'bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* App Cards */}
      <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filtered.map((app) => (
          <div
            key={app.id}
            className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-3.5"
          >
            <AppIcon appId={app.id} size="lg" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold truncate">{app.name}</h3>
                <span className="text-[11px] text-slate-400 shrink-0">{app.category}</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                {app.description}
              </p>

              {(app.requiresExternalApi || app.requiresPermission) && (
                <div className="text-[11px] text-sky-600 dark:text-sky-300 mt-1.5">
                  Uses: {app.requiresExternalApi || app.requiresPermission}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 mt-3">
                {app.installed ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openApp(app.id)}
                      className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateAppManifest(app.id, { pinnedDock: !app.pinnedDock })
                      }
                      className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium flex items-center gap-1 cursor-pointer"
                    >
                      {app.pinnedDock && <Check className="w-3 h-3 text-sky-500" />}
                      <span>{app.pinnedDock ? 'Pinned' : 'Pin Dock'}</span>
                    </button>
                    {app.id !== 'settings' && app.id !== 'store' && (
                      <button
                        type="button"
                        onClick={() => {
                          updateAppManifest(app.id, { installed: false });
                          pushNotification('store', 'App Removed', `${app.name} uninstalled.`);
                        }}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        title="Uninstall"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      updateAppManifest(app.id, { installed: true });
                      pushNotification('store', 'App Installed', `${app.name} is ready.`);
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Install</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
