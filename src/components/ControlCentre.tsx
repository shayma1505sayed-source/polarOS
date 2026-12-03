import React from 'react';
import { motion } from 'motion/react';
import {
  BellOff,
  Bluetooth,
  Moon,
  Plane,
  Settings,
  Sun,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { useOS } from '../context/OSContext';

export const ControlCentre: React.FC = () => {
  const {
    preferences,
    updatePreferences,
    controlCentreOpen,
    setControlCentreOpen,
    openApp,
  } = useOS();

  if (!controlCentreOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-30"
        onClick={() => setControlCentreOpen(false)}
      />
      <motion.aside
        initial={{ opacity: 0, y: -8, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="fixed top-11 right-3 sm:right-4 z-40 w-80 rounded-3xl bg-white/85 dark:bg-slate-900/90 backdrop-blur-2xl border border-white/60 dark:border-white/15 shadow-2xl p-4 text-slate-900 dark:text-slate-100"
        aria-label="POLAR Control Centre"
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display text-sm font-semibold">Control Centre</h3>
          <button
            type="button"
            onClick={() => openApp('control')}
            className="text-xs text-sky-600 dark:text-sky-300 hover:underline cursor-pointer"
          >
            Expand
          </button>
        </div>

        {/* Connectivity & Mode Grid */}
        <div className="grid grid-cols-2 gap-2.5 mb-4">
          <button
            type="button"
            onClick={() =>
              updatePreferences({
                wifiEnabled: !preferences.wifiEnabled,
                airplaneMode: false,
              })
            }
            className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-left transition-colors cursor-pointer ${
              preferences.wifiEnabled && !preferences.airplaneMode
                ? 'bg-sky-500 text-white border-sky-400'
                : 'bg-slate-100/80 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Wifi className="w-4 h-4 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">Wi-Fi</div>
              <div className="text-[11px] opacity-80 truncate">
                {preferences.wifiEnabled && !preferences.airplaneMode ? 'PolarNet 6E' : 'Off'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              updatePreferences({
                bluetoothEnabled: !preferences.bluetoothEnabled,
                airplaneMode: false,
              })
            }
            className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-left transition-colors cursor-pointer ${
              preferences.bluetoothEnabled && !preferences.airplaneMode
                ? 'bg-sky-500 text-white border-sky-400'
                : 'bg-slate-100/80 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Bluetooth className="w-4 h-4 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">Bluetooth</div>
              <div className="text-[11px] opacity-80 truncate">
                {preferences.bluetoothEnabled && !preferences.airplaneMode ? 'Ready' : 'Off'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              updatePreferences({
                theme: preferences.theme === 'dark' ? 'light' : 'dark',
              })
            }
            className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-left transition-colors cursor-pointer ${
              preferences.theme === 'dark'
                ? 'bg-slate-800 text-sky-200 border-sky-400/40'
                : 'bg-slate-100/80 border-slate-200 text-slate-900'
            }`}
          >
            {preferences.theme === 'dark' ? (
              <Moon className="w-4 h-4 shrink-0 text-sky-300" />
            ) : (
              <Sun className="w-4 h-4 shrink-0 text-amber-500" />
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">Appearance</div>
              <div className="text-[11px] opacity-80 capitalize truncate">
                {preferences.theme} Mode
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              updatePreferences({ doNotDisturb: !preferences.doNotDisturb })
            }
            className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-left transition-colors cursor-pointer ${
              preferences.doNotDisturb
                ? 'bg-indigo-500 text-white border-indigo-400'
                : 'bg-slate-100/80 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
            }`}
          >
            <BellOff className="w-4 h-4 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">Focus</div>
              <div className="text-[11px] opacity-80 truncate">
                {preferences.doNotDisturb ? 'Do Not Disturb' : 'All Alerts'}
              </div>
            </div>
          </button>
        </div>

        {/* Display Brightness Slider */}
        <div className="space-y-3 bg-slate-100/75 dark:bg-slate-800/60 rounded-2xl p-3 border border-slate-200/70 dark:border-slate-700/70 mb-3">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5 text-sky-500" />
                Display Brightness
              </span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {preferences.brightness}%
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={115}
              value={preferences.brightness}
              onChange={(e) => updatePreferences({ brightness: Number(e.target.value) })}
              className="w-full accent-sky-500 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium flex items-center gap-1.5">
                {preferences.volume > 0 ? (
                  <Volume2 className="w-3.5 h-3.5 text-sky-500" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                )}
                Master Volume
              </span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {preferences.volume}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={preferences.volume}
              onChange={(e) => updatePreferences({ volume: Number(e.target.value) })}
              className="w-full accent-sky-500 cursor-pointer"
            />
          </div>
        </div>

        {/* Bottom quick row */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => updatePreferences({ airplaneMode: !preferences.airplaneMode })}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${
              preferences.airplaneMode
                ? 'bg-amber-500 text-white border-amber-400'
                : 'bg-slate-100/80 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Plane className="w-3.5 h-3.5" />
            <span>Airplane</span>
          </button>
          <button
            type="button"
            onClick={() => openApp('settings')}
            className="flex-1 py-2 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 hover:bg-slate-200/80 dark:hover:bg-slate-700 cursor-pointer transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>All Settings</span>
          </button>
        </div>
      </motion.aside>
    </>
  );
};
