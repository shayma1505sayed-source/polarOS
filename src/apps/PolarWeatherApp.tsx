import React, { useEffect, useState } from 'react';
import { Cloud, CloudRain, CloudSnow, LocateFixed, MapPin, Search, Sparkles, Sun, Wind } from 'lucide-react';
import { SimpleMarkdown } from '../components/SimpleMarkdown';
import { useOS } from '../context/OSContext';

interface WeatherData {
  city: string;
  latitude?: number;
  longitude?: number;
  current: {
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    weather_code: number;
    wind_speed_10m: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    uv_index_max: number[];
  };
}

const QUICK_CITIES = ['Reykjavik', 'Dubai', 'London', 'Tokyo', 'New York'];

function weatherLabel(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code <= 3) return 'Partly Cloudy';
  if (code <= 48) return 'Arctic Fog';
  if (code <= 67) return 'Rain';
  if (code <= 77) return 'Snowfall';
  if (code <= 82) return 'Showers';
  return 'Stormy';
}

function WeatherGlyph({ code, className = 'w-6 h-6' }: { code: number; className?: string }) {
  if (code === 0) return <Sun className={`${className} text-amber-400`} />;
  if (code >= 71 && code <= 77) return <CloudSnow className={`${className} text-sky-300`} />;
  if (code >= 51 && code <= 82) return <CloudRain className={`${className} text-sky-500`} />;
  return <Cloud className={`${className} text-slate-400`} />;
}

export const PolarWeatherApp: React.FC<{ payload?: Record<string, unknown> }> = ({ payload }) => {
  const { openApp } = useOS();
  const [cityQuery, setCityQuery] = useState('');
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [unit, setUnit] = useState<'C' | 'F'>('C');
  const [aiBrief, setAiBrief] = useState('');
  const [briefLoading, setBriefLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadWeather = async (params: string) => {
    setLoading(true);
    setErrorMsg('');
    setAiBrief('');
    try {
      const res = await fetch(`/api/weather?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Weather unavailable.');
      setWeather(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load weather.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const latLng = payload?.initialLatLng as { lat?: number; lon?: number } | undefined;
    const initialCity = typeof payload?.initialCity === 'string' ? payload.initialCity.trim() : '';
    if (latLng && typeof latLng.lat === 'number' && typeof latLng.lon === 'number') {
      if (initialCity) setCityQuery(initialCity);
      void loadWeather(
        `lat=${latLng.lat}&lon=${latLng.lon}${initialCity ? `&city=${encodeURIComponent(initialCity)}` : ''}`
      );
    } else if (initialCity) {
      setCityQuery(initialCity);
      void loadWeather(`city=${encodeURIComponent(initialCity)}`);
    } else {
      void loadWeather('city=Reykjavik');
    }
  }, [payload]);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Geolocation is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        loadWeather(`lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`);
      },
      () => {
        setErrorMsg('Location permission denied. Search any city instead.');
      }
    );
  };

  const fetchAiWeatherBrief = async () => {
    if (!weather) return;
    setBriefLoading(true);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-3.1-flash-lite',
          useSearch: true,
          messages: [
            {
              role: 'user',
              text: `Give a brief 2-sentence practical clothing & travel briefing for ${weather.city} right now where it is ${weather.current.temperature_2m}°C (${weatherLabel(weather.current.weather_code)}), wind ${weather.current.wind_speed_10m} km/h.`,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAiBrief(data.text || '');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI briefing failed.');
    } finally {
      setBriefLoading(false);
    }
  };

  const fmtTemp = (c: number) =>
    unit === 'C' ? `${Math.round(c)}°` : `${Math.round((c * 9) / 5 + 32)}°`;

  return (
    <div className="h-full overflow-y-auto p-5 bg-gradient-to-b from-sky-50/80 to-white/80 dark:from-slate-900 dark:to-slate-950 space-y-5">
      {/* Search Bar */}
      <div className="space-y-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (cityQuery.trim()) loadWeather(`city=${encodeURIComponent(cityQuery.trim())}`);
          }}
          className="flex items-center gap-2"
        >
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder="Search city (e.g. Dubai, Tokyo, London, Reykjavik)..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>
          <button
            type="button"
            onClick={useMyLocation}
            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-400 cursor-pointer"
            title="Use Current Location"
          >
            <LocateFixed className="w-4 h-4 text-sky-500" />
          </button>
          <button
            type="button"
            onClick={() => setUnit((u) => (u === 'C' ? 'F' : 'C'))}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono font-semibold cursor-pointer"
          >
            °{unit}
          </button>
        </form>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {QUICK_CITIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setCityQuery(c);
                loadWeather(`city=${encodeURIComponent(c)}`);
              }}
              className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-medium hover:border-sky-400 whitespace-nowrap cursor-pointer"
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-rose-500/10 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-xs text-slate-500">
          Fetching live meteorological telemetry...
        </div>
      ) : weather ? (
        <>
          {/* Hero Current Conditions */}
          <div className="rounded-3xl bg-gradient-to-br from-sky-500 via-blue-600 to-slate-900 text-white p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-sky-100">{weather.city}</div>
              <div className="font-display text-5xl font-bold tabular-nums mt-1">
                {fmtTemp(weather.current.temperature_2m)}
              </div>
              <div className="text-sm text-sky-100 mt-1">
                {weatherLabel(weather.current.weather_code)} · Feels like{' '}
                {fmtTemp(weather.current.apparent_temperature)}
              </div>
            </div>
            <div className="flex flex-col sm:items-end gap-2">
              <WeatherGlyph code={weather.current.weather_code} className="w-12 h-12" />
              <div className="flex items-center gap-4 text-xs text-sky-100 tabular-nums">
                <span className="flex items-center gap-1">
                  <Wind className="w-3.5 h-3.5" /> {weather.current.wind_speed_10m} km/h
                </span>
                <span>Humidity {weather.current.relative_humidity_2m}%</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <button
                  type="button"
                  onClick={fetchAiWeatherBrief}
                  disabled={briefLoading}
                  className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{briefLoading ? 'Preparing...' : 'AI Weather Briefing'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openApp('maps', {
                      initialQuery: weather.city,
                      initialLatLng:
                        typeof weather.latitude === 'number' && typeof weather.longitude === 'number'
                          ? { lat: weather.latitude, lon: weather.longitude }
                          : undefined,
                    })
                  }
                  className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Open in Maps</span>
                </button>
              </div>
            </div>
          </div>

          {aiBrief && (
            <div className="rounded-2xl bg-sky-500/10 border border-sky-400/30 p-4">
              <SimpleMarkdown content={aiBrief} className="text-xs leading-relaxed" />
            </div>
          )}

          {/* 24-Hour Hourly Strip */}
          {weather.hourly?.time?.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <h3 className="text-xs font-semibold text-slate-500 mb-3">Hourly Outlook</h3>
              <div className="flex items-center gap-3 overflow-x-auto pb-1">
                {weather.hourly.time.slice(0, 12).map((iso, idx) => {
                  const hr = new Date(iso).toLocaleTimeString([], { hour: '2-digit' });
                  return (
                    <div
                      key={iso}
                      className="min-w-[54px] p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex flex-col items-center gap-1.5 text-xs"
                    >
                      <span className="text-[11px] text-slate-500 font-mono">{idx === 0 ? 'Now' : hr}</span>
                      <WeatherGlyph code={weather.hourly.weather_code[idx]} className="w-4 h-4" />
                      <span className="font-mono font-semibold tabular-nums">
                        {fmtTemp(weather.hourly.temperature_2m[idx])}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 7-Day Forecast */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <h3 className="text-xs font-semibold text-slate-500 mb-3">7-Day Forecast</h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {weather.daily.time.map((day, idx) => (
                <div
                  key={day}
                  className="py-2.5 flex items-center justify-between text-xs"
                >
                  <span className="w-24 font-medium">
                    {idx === 0
                      ? 'Today'
                      : new Date(day + 'T00:00:00').toLocaleDateString([], {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        })}
                  </span>
                  <div className="flex items-center gap-2">
                    <WeatherGlyph code={weather.daily.weather_code[idx]} className="w-4 h-4" />
                    <span className="text-slate-500 hidden sm:inline">
                      {weatherLabel(weather.daily.weather_code[idx])}
                    </span>
                  </div>
                  <div className="font-mono tabular-nums space-x-2">
                    <span className="text-slate-400">
                      {fmtTemp(weather.daily.temperature_2m_min[idx])}
                    </span>
                    <span className="font-semibold">
                      {fmtTemp(weather.daily.temperature_2m_max[idx])}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};
