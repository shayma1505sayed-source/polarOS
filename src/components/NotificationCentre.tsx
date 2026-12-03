import React from 'react';
import { motion } from 'motion/react';
import { Bell, Trash2 } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { AppIcon } from './AppIcon';

export const NotificationCentre: React.FC = () => {
  const {
    notifications,
    notificationsOpen,
    setNotificationsOpen,
    clearNotifications,
    openApp,
  } = useOS();

  if (!notificationsOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-30"
        onClick={() => setNotificationsOpen(false)}
      />
      <motion.aside
        initial={{ opacity: 0, y: -8, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="fixed top-11 right-3 sm:right-4 z-40 w-80 sm:w-96 max-h-[70vh] flex flex-col rounded-3xl bg-white/88 dark:bg-slate-900/92 backdrop-blur-2xl border border-white/60 dark:border-white/15 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
        aria-label="Notification Centre"
      >
        <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-sky-500" />
            <h3 className="font-display text-sm font-semibold">Notifications</h3>
          </div>
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={clearNotifications}
              className="text-xs text-slate-500 hover:text-rose-500 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear all</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {notifications.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No new notifications. Everything is calm.
            </div>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => openApp(n.appId)}
                className="w-full text-left p-3 rounded-2xl bg-slate-100/80 dark:bg-slate-800/75 hover:bg-sky-50 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 flex items-start gap-3 transition-colors cursor-pointer"
              >
                <AppIcon appId={n.appId} size="sm" className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">{n.title}</span>
                    <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                      {new Date(n.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                    {n.body}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </motion.aside>
    </>
  );
};
