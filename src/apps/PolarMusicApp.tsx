import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Disc3,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
} from 'lucide-react';
import { ARCTIC_TRACKS, SynthTrack } from '../services/soundEngine';

interface LocalAudioTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  url: string;
  duration?: number;
}

export const PolarMusicApp: React.FC = () => {
  const [tracks, setTracks] = useState<Array<SynthTrack | LocalAudioTrack>>(ARCTIC_TRACKS);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [localDuration, setLocalDuration] = useState(0);
  const [volume, setVolume] = useState(0.65);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<'off' | 'all' | 'one'>('all');
  const [tempoMultiplier, setTempoMultiplier] = useState<0.8 | 1 | 1.25>(1);
  const [bars, setBars] = useState<number[]>(Array(16).fill(20));

  const ctxRef = useRef<AudioContext | null>(null);
  const stepTimerRef = useRef<number | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const volumeRef = useRef(volume);
  const shuffleRef = useRef(shuffle);
  const repeatRef = useRef(repeat);

  useEffect(() => {
    volumeRef.current = volume;
    if (audioElRef.current) {
      audioElRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    shuffleRef.current = shuffle;
  }, [shuffle]);

  useEffect(() => {
    repeatRef.current = repeat;
  }, [repeat]);

  const currentTrack = tracks[currentIdx] || tracks[0];
  const isLocalFile = 'url' in currentTrack;
  const trackDuration = isLocalFile
    ? localDuration || 100
    : (currentTrack as SynthTrack).duration;

  const advanceTrack = useCallback(
    (direction: 1 | -1) => {
      setElapsed(0);
      if (repeatRef.current === 'one') {
        if (audioElRef.current) {
          audioElRef.current.currentTime = 0;
          audioElRef.current.play().catch(() => {});
        }
        return;
      }
      if (shuffleRef.current && tracks.length > 1) {
        let next = Math.floor(Math.random() * tracks.length);
        if (next === currentIdx) next = (currentIdx + 1) % tracks.length;
        setCurrentIdx(next);
        return;
      }
      setCurrentIdx((i) => (i + direction + tracks.length) % tracks.length);
    },
    [currentIdx, tracks.length]
  );

  const stopSynth = () => {
    if (stepTimerRef.current) {
      window.clearInterval(stepTimerRef.current);
      stepTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopSynth();
      audioElRef.current?.pause();
    };
  }, []);

  useEffect(() => {
    stopSynth();
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }

    if (!playing) {
      setBars(Array(16).fill(18));
      return;
    }

    if (isLocalFile) {
      const el = new Audio((currentTrack as LocalAudioTrack).url);
      el.volume = volumeRef.current;
      el.playbackRate = tempoMultiplier;
      audioElRef.current = el;
      el.onloadedmetadata = () => {
        if (Number.isFinite(el.duration)) setLocalDuration(Math.floor(el.duration));
      };
      el.play().catch(() => {});
      const tick = window.setInterval(() => {
        setElapsed(Math.floor(el.currentTime));
        setBars(Array.from({ length: 16 }, () => 25 + Math.random() * 70));
      }, 250);
      el.onended = () => {
        if (repeatRef.current === 'off' && currentIdx === tracks.length - 1 && !shuffleRef.current) {
          setPlaying(false);
          setElapsed(0);
        } else {
          advanceTrack(1);
        }
      };
      stepTimerRef.current = tick;
      return;
    }

    // Play built-in Web Audio ambient synth track
    const synth = currentTrack as SynthTrack;
    if (!ctxRef.current) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) ctxRef.current = new AC();
    }
    const ctx = ctxRef.current;
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    let step = 0;
    const intervalMs = Math.round((60 / (synth.bpm * tempoMultiplier)) * 1000);
    const playStep = () => {
      if (!ctx) return;
      const now = ctx.currentTime;
      const freq = synth.scale[step % synth.scale.length];
      const padFreq = synth.scale[(step + 2) % synth.scale.length] * 0.5;
      const vol = volumeRef.current;

      [freq, padFreq].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? synth.waveform : 'sine';
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(Math.max(0.001, vol * (idx === 0 ? 0.12 : 0.06)), now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + (intervalMs / 1000) * 0.95);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + intervalMs / 1000);
      });

      step += 1;
      setElapsed((e) => {
        const next = e + 1;
        if (next >= synth.duration) {
          if (repeatRef.current === 'off' && currentIdx === tracks.length - 1 && !shuffleRef.current) {
            setPlaying(false);
            return 0;
          }
          if (repeatRef.current === 'one') return 0;
          window.setTimeout(() => advanceTrack(1), 0);
          return 0;
        }
        return next;
      });
      setBars(Array.from({ length: 16 }, () => 20 + Math.random() * 78));
    };

    playStep();
    stepTimerRef.current = window.setInterval(playStep, intervalMs);
  }, [playing, currentIdx, currentTrack, isLocalFile, tempoMultiplier, tracks.length, advanceTrack]);

  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.playbackRate = tempoMultiplier;
    }
  }, [tempoMultiplier]);

  const handleImportAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const localTrack: LocalAudioTrack = {
      id: `local-${Date.now()}`,
      title: file.name.replace(/\.[^.]+$/, ''),
      artist: 'Local Audio File',
      album: 'Imported',
      url,
    };
    setTracks((prev) => [localTrack, ...prev]);
    setCurrentIdx(0);
    setElapsed(0);
    setLocalDuration(0);
    setPlaying(true);
    e.target.value = '';
  };

  const handleSeek = (val: number) => {
    setElapsed(val);
    if (isLocalFile && audioElRef.current) {
      audioElRef.current.currentTime = val;
    }
  };

  const formatSec = (s: number) => {
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <div className="h-full flex flex-col sm:flex-row bg-white/75 dark:bg-slate-950/75 overflow-y-auto sm:overflow-hidden">
      {/* Now Playing Card */}
      <div className="flex-1 p-5 flex flex-col items-center justify-center text-center border-b sm:border-b-0 sm:border-r border-slate-200 dark:border-slate-800">
        <div className="w-32 h-32 rounded-3xl bg-gradient-to-br from-sky-400 via-cyan-500 to-blue-700 flex items-center justify-center shadow-xl mb-4">
          <Disc3
            className={`w-14 h-14 text-white/95 ${playing ? 'animate-spin [animation-duration:4s]' : ''}`}
          />
        </div>

        <h3 className="font-display text-lg font-bold">{currentTrack.title}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          {currentTrack.artist} · {currentTrack.album}
        </p>

        {/* Frequency Visualizer */}
        <div className="flex items-end justify-center gap-1 h-10 mb-4">
          {bars.map((h, i) => (
            <div
              key={i}
              className="w-1.5 rounded-full bg-sky-500/80 transition-all duration-150"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>

        {/* Seekable Progress Bar */}
        <div className="w-full max-w-xs flex items-center gap-2 text-[11px] text-slate-500 font-mono tabular-nums mb-4">
          <span>{formatSec(elapsed)}</span>
          <input
            type="range"
            min={0}
            max={Math.max(1, trackDuration)}
            value={Math.min(elapsed, trackDuration)}
            onChange={(e) => handleSeek(Number(e.target.value))}
            className="flex-1 accent-sky-500 cursor-pointer"
          />
          <span>{isLocalFile && !localDuration ? 'LIVE' : formatSec(trackDuration)}</span>
        </div>

        {/* Transport Controls */}
        <div className="flex items-center gap-3 mb-4">
          <button
            type="button"
            onClick={() => setShuffle((s) => !s)}
            className={`p-2 rounded-xl cursor-pointer ${
              shuffle ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300' : 'text-slate-400 hover:text-slate-700'
            }`}
            title="Shuffle"
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => advanceTrack(-1)}
            className="p-2 rounded-full hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Previous Track"
          >
            <SkipBack className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="w-12 h-12 rounded-full bg-sky-500 hover:bg-sky-600 text-white flex items-center justify-center shadow-lg cursor-pointer"
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => advanceTrack(1)}
            className="p-2 rounded-full hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Next Track"
          >
            <SkipForward className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() =>
              setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
            }
            className={`px-2 py-1.5 rounded-xl flex items-center gap-0.5 text-[10px] font-mono cursor-pointer ${
              repeat !== 'off'
                ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
                : 'text-slate-400 hover:text-slate-700'
            }`}
            title={`Repeat: ${repeat}`}
          >
            <Repeat className="w-4 h-4" />
            {repeat === 'one' && <span>1</span>}
          </button>
        </div>

        {/* Volume & Tempo Controls */}
        <div className="flex flex-wrap items-center justify-center gap-4">
          <div className="flex items-center gap-2 w-40">
            <Volume2 className="w-4 h-4 text-slate-400" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="flex-1 accent-sky-500"
            />
          </div>

          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-mono">
            {([0.8, 1, 1.25] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setTempoMultiplier(sp)}
                className={`px-2 py-0.5 rounded-md cursor-pointer ${
                  tempoMultiplier === sp
                    ? 'bg-white dark:bg-slate-700 shadow-sm font-semibold'
                    : 'text-slate-500'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Playlist Sidebar */}
      <div className="w-full sm:w-64 p-4 flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold">POLAR Soundscapes</span>
          <label className="text-xs text-sky-600 dark:text-sky-300 flex items-center gap-1 cursor-pointer hover:underline">
            <Upload className="w-3.5 h-3.5" />
            <span>Open Audio</span>
            <input type="file" accept="audio/*" onChange={handleImportAudio} className="hidden" />
          </label>
        </div>
        <div className="flex-1 overflow-y-auto space-y-1.5">
          {tracks.map((t, idx) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setCurrentIdx(idx);
                setElapsed(0);
                setLocalDuration(0);
                setPlaying(true);
              }}
              className={`w-full p-2.5 rounded-xl text-left cursor-pointer transition-colors ${
                idx === currentIdx
                  ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <div className="text-xs truncate">{t.title}</div>
              <div className="text-[11px] text-slate-400 truncate">{t.artist}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
