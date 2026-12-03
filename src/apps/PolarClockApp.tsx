import React, { useEffect, useRef, useState } from 'react';
import { Bell, Clock, Flag, Pause, Play, Plus, RotateCcw, Timer, Trash2 } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { playSystemChime } from '../services/soundEngine';

const WORLD_CITIES = [
  { name: 'Local System Time', tz: undefined },
  { name: 'Reykjavik', tz: 'Atlantic/Reykjavik' },
  { name: 'London', tz: 'Europe/London' },
  { name: 'Dubai', tz: 'Asia/Dubai' },
  { name: 'New York', tz: 'America/New_York' },
  { name: 'Tokyo', tz: 'Asia/Tokyo' },
];

interface AlarmItem {
  id: string;
  time: string; // HH:MM
  label: string;
  enabled: boolean;
}

export const PolarClockApp: React.FC = () => {
  const { preferences, pushNotification } = useOS();
  const [tab, setTab] = useState<'world' | 'alarms' | 'stopwatch' | 'timer'>('world');
  const [now, setNow] = useState(new Date());

  // Stopwatch state
  const [swMs, setSwMs] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [laps, setLaps] = useState<number[]>([]);

  // Timer state
  const [timerSec, setTimerSec] = useState(300);
  const [timerLeft, setTimerLeft] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);
  const [customMin, setCustomMin] = useState(5);
  const [customSec, setCustomSec] = useState(0);

  // Alarms state
  const [alarms, setAlarms] = useState<AlarmItem[]>(() => {
    try {
      const raw = localStorage.getItem('polar_os_alarms');
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore storage read error
    }
    return [
      { id: 'al-1', time: '07:30', label: 'Morning Briefing', enabled: false },
    ];
  });
  const [newAlarmTime, setNewAlarmTime] = useState('08:00');
  const [newAlarmLabel, setNewAlarmLabel] = useState('');
  const [ringingAlarm, setRingingAlarm] = useState<AlarmItem | null>(null);
  const lastTriggeredRef = useRef('');

  useEffect(() => {
    try {
      localStorage.setItem('polar_os_alarms', JSON.stringify(alarms));
    } catch {
      // Ignore storage write error
    }
  }, [alarms]);

  useEffect(() => {
    const id = setInterval(() => {
      const current = new Date();
      setNow(current);
      const hhmm = `${String(current.getHours()).padStart(2, '0')}:${String(current.getMinutes()).padStart(2, '0')}`;
      const stamp = `${current.toDateString()}-${hhmm}`;
      if (current.getSeconds() === 0 && lastTriggeredRef.current !== stamp) {
        const hit = alarms.find((a) => a.enabled && a.time === hhmm);
        if (hit) {
          lastTriggeredRef.current = stamp;
          setRingingAlarm(hit);
          playSystemChime('alarm', preferences.volume / 100);
          pushNotification('clock', `Alarm: ${hit.time}`, hit.label || 'Scheduled POLAR Alarm');
        }
      }
    }, 1000);
    return () => clearInterval(id);
  }, [alarms, preferences.volume, pushNotification]);

  useEffect(() => {
    if (!swRunning) return;
    const start = Date.now() - swMs;
    const id = setInterval(() => setSwMs(Date.now() - start), 40);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swRunning]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playSystemChime('alarm', preferences.volume / 100);
          pushNotification('clock', 'Timer Complete', 'Your POLAR Clock countdown has finished.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, preferences.volume, pushNotification]);

  const formatSw = (ms: number) => {
    const mins = Math.floor(ms / 60000);
    const secs = Math.floor((ms % 60000) / 1000);
    const cs = Math.floor((ms % 1000) / 10);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="h-full flex flex-col bg-white/75 dark:bg-slate-950/75 p-5">
      <div className="flex items-center justify-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 self-center mb-5 overflow-x-auto max-w-full">
        {[
          { id: 'world', label: 'World Clock', icon: Clock },
          { id: 'alarms', label: 'Alarms', icon: Bell },
          { id: 'stopwatch', label: 'Stopwatch', icon: Flag },
          { id: 'timer', label: 'Timer', icon: Timer },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-900 dark:text-white'
                  : 'text-slate-500'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {ringingAlarm && (
        <div className="mb-4 p-3 rounded-2xl bg-sky-500 text-white flex items-center justify-between text-xs shadow-lg">
          <span>
            Alarm Ringing: <strong>{ringingAlarm.time}</strong> — {ringingAlarm.label || 'Alarm'}
          </span>
          <button
            type="button"
            onClick={() => setRingingAlarm(null)}
            className="px-3 py-1 rounded-lg bg-white text-slate-900 font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {tab === 'world' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto">
          {WORLD_CITIES.map((c) => (
            <div
              key={c.name}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between"
            >
              <div>
                <div className="text-sm font-semibold">{c.name}</div>
                <div className="text-xs text-slate-400">
                  {now.toLocaleDateString([], {
                    timeZone: c.tz,
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </div>
              </div>
              <div className="font-mono text-xl font-bold tabular-nums text-sky-600 dark:text-sky-300">
                {now.toLocaleTimeString([], {
                  timeZone: c.tz,
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'alarms' && (
        <div className="flex-1 flex flex-col gap-4 max-w-lg mx-auto w-full overflow-y-auto">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAlarms((prev) => [
                ...prev,
                {
                  id: `al-${Date.now()}`,
                  time: newAlarmTime,
                  label: newAlarmLabel.trim() || 'POLAR Alarm',
                  enabled: true,
                },
              ]);
              setNewAlarmLabel('');
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="time"
              value={newAlarmTime}
              onChange={(e) => setNewAlarmTime(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono"
            />
            <input
              type="text"
              value={newAlarmLabel}
              onChange={(e) => setNewAlarmLabel(e.target.value)}
              placeholder="Alarm label..."
              className="flex-1 min-w-[140px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Alarm</span>
            </button>
          </form>

          <div className="space-y-2">
            {alarms.map((al) => (
              <div
                key={al.id}
                className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-mono text-xl font-bold tabular-nums">{al.time}</div>
                  <div className="text-xs text-slate-500">{al.label}</div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={al.enabled}
                    onChange={() =>
                      setAlarms((prev) =>
                        prev.map((item) =>
                          item.id === al.id ? { ...item, enabled: !item.enabled } : item
                        )
                      )
                    }
                    className="accent-sky-500 w-4 h-4 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => setAlarms((prev) => prev.filter((item) => item.id !== al.id))}
                    className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'stopwatch' && (
        <div className="flex-1 flex flex-col items-center justify-center">
          <div className="font-mono text-5xl font-bold tabular-nums mb-6">
            {formatSw(swMs)}
          </div>
          <div className="flex items-center gap-3 mb-6">
            <button
              type="button"
              onClick={() => setSwRunning((r) => !r)}
              className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {swRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{swRunning ? 'Pause' : 'Start'}</span>
            </button>
            <button
              type="button"
              onClick={() => swRunning && setLaps((l) => [swMs, ...l])}
              disabled={!swRunning}
              className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              Lap
            </button>
            <button
              type="button"
              onClick={() => {
                setSwRunning(false);
                setSwMs(0);
                setLaps([]);
              }}
              className="p-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {laps.length > 0 && (
            <div className="w-full max-w-xs max-h-36 overflow-y-auto space-y-1 text-xs font-mono tabular-nums">
              {laps.map((l, idx) => (
                <div
                  key={idx}
                  className="flex justify-between px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900"
                >
                  <span className="text-slate-400">Lap {laps.length - idx}</span>
                  <span>{formatSw(l)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'timer' && (
        <div className="flex-1 flex flex-col items-center justify-center">
          <div className="font-mono text-5xl font-bold tabular-nums mb-5">
            {formatTimer(timerLeft)}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
            {[60, 300, 600, 1500].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSec(preset);
                  setTimerLeft(preset);
                  setCustomMin(Math.floor(preset / 60));
                  setCustomSec(preset % 60);
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-mono cursor-pointer"
              >
                {preset / 60}m
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const total = Math.max(1, customMin * 60 + customSec);
              setTimerRunning(false);
              setTimerSec(total);
              setTimerLeft(total);
            }}
            className="flex items-center gap-2 mb-5 text-xs"
          >
            <input
              type="number"
              min={0}
              max={180}
              value={customMin}
              onChange={(e) => setCustomMin(Math.max(0, Number(e.target.value)))}
              className="w-16 px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-center font-mono"
            />
            <span>m</span>
            <input
              type="number"
              min={0}
              max={59}
              value={customSec}
              onChange={(e) => setCustomSec(Math.max(0, Math.min(59, Number(e.target.value))))}
              className="w-16 px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-center font-mono"
            />
            <span>s</span>
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 font-medium cursor-pointer"
            >
              Set
            </button>
          </form>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => timerLeft > 0 && setTimerRunning((r) => !r)}
              className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{timerRunning ? 'Pause' : 'Start Timer'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerLeft(timerSec);
              }}
              className="p-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
