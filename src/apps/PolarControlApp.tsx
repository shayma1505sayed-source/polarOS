import React from 'react';
import {
  BellOff,
  Bluetooth,
  Eye,
  Moon,
  Plane,
  Settings,
  Sun,
  Volume2,
  Wifi,
} from 'lucide-react';
import { useOS } from '../context/OSContext';

export const PolarControlApp: React.FC = () => {
  const { preferences, updatePreferences, openApp } = useOS();

  return (
    <div className="h-full overflow-y-auto p-5 bg-white/75 dark:bg-slate-950/75 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-bold">POLAR Control Centre</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage wireless radios, display calibration, and sound output
          </p>
        </div>
        <button
          type="button"
          onClick={() => openApp('settings')}
          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Full Settings</span>
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[
          {
            label: 'Wi-Fi',
            sub: preferences.wifiEnabled && !preferences.airplaneMode ? 'PolarNet 6E' : 'Disabled',
            active: preferences.wifiEnabled && !preferences.airplaneMode,
            icon: Wifi,
            onClick: () =>
              updatePreferences({ wifiEnabled: !preferences.wifiEnabled, airplaneMode: false }),
          },
          {
            label: 'Bluetooth',
            sub: preferences.bluetoothEnabled && !preferences.airplaneMode ? 'Discoverable' : 'Off',
            active: preferences.bluetoothEnabled && !preferences.airplaneMode,
            icon: Bluetooth,
            onClick: () =>
              updatePreferences({
                bluetoothEnabled: !preferences.bluetoothEnabled,
                airplaneMode: false,
              }),
          },
          {
            label: 'Airplane Mode',
            sub: preferences.airplaneMode ? 'Radios Off' : 'Standby',
            active: preferences.airplaneMode,
            icon: Plane,
            onClick: () => updatePreferences({ airplaneMode: !preferences.airplaneMode }),
          },
          {
            label: 'Dark Mode',
            sub: preferences.theme === 'dark' ? 'Midnight Arctic' : 'Glacier Light',
            active: preferences.theme === 'dark',
            icon: preferences.theme === 'dark' ? Moon : Sun,
            onClick: () =>
              updatePreferences({ theme: preferences.theme === 'dark' ? 'light' : 'dark' }),
          },
          {
            label: 'Night Shift',
            sub: preferences.nightShift ? 'Warm Filter On' : 'Standard White',
            active: preferences.nightShift,
            icon: Eye,
            onClick: () => updatePreferences({ nightShift: !preferences.nightShift }),
          },
          {
            label: 'Do Not Disturb',
            sub: preferences.doNotDisturb ? 'Alerts Silenced' : 'Normal',
            active: preferences.doNotDisturb,
            icon: BellOff,
            onClick: () => updatePreferences({ doNotDisturb: !preferences.doNotDisturb }),
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                item.active
                  ? 'bg-sky-500 text-white border-sky-400 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              }`}
            >
              <Icon className="w-5 h-5 mb-2" />
              <div className="text-xs font-semibold">{item.label}</div>
              <div className="text-[11px] opacity-80">{item.sub}</div>
            </button>
          );
        })}
      </div>

      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="font-medium flex items-center gap-1.5">
              <Sun className="w-4 h-4 text-sky-500" />
              Display Brightness
            </span>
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

        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="font-medium flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-sky-500" />
              System Volume
            </span>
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
      </div>
    </div>
  );
};
