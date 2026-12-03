import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';

type MovementKey =
  | 'key_w'
  | 'key_a'
  | 'key_s'
  | 'key_d'
  | 'arrow_up'
  | 'arrow_down'
  | 'arrow_left'
  | 'arrow_right';

const KEY_MAP: Record<string, MovementKey> = {
  w: 'key_w',
  a: 'key_a',
  s: 'key_s',
  d: 'key_d',
  ArrowUp: 'arrow_up',
  ArrowDown: 'arrow_down',
  ArrowLeft: 'arrow_left',
  ArrowRight: 'arrow_right',
};

type Atmosphere = 'aurora' | 'glacier' | 'snowstorm';

interface Pillar {
  x: number;
  z: number;
  h: number;
  w: number;
  hue: number;
}

interface Crystal {
  id: number;
  x: number;
  z: number;
  collected: boolean;
}

function generatePillars(): Pillar[] {
  const list: Pillar[] = [];
  for (let i = 0; i < 48; i++) {
    const angle = (i / 48) * Math.PI * 2 + (i % 3) * 0.2;
    const dist = 14 + (i % 7) * 9;
    list.push({
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
      h: 2.2 + (i % 5) * 1.1,
      w: 1.2 + (i % 3) * 0.65,
      hue: 195 + (i % 4) * 8,
    });
  }
  return list;
}

function generateCrystals(): Crystal[] {
  const list: Crystal[] = [];
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const dist = 10 + (i % 3) * 11;
    list.push({
      id: i,
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
      collected: false,
    });
  }
  return list;
}

export const PolarWorldsApp: React.FC = () => {
  const [mode, setMode] = useState<'arctic' | 'genie'>('arctic');

  // --- Built-in Arctic 3D Explorer State ---
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [atmosphere, setAtmosphere] = useState<Atmosphere>('aurora');
  const [soundOn, setSoundOn] = useState(false);
  const [score, setScore] = useState(0);
  const [coords, setCoords] = useState({ x: 0, z: 0 });
  const keysRef = useRef<Record<string, boolean>>({});
  const playerRef = useRef({ x: 0, z: 0, angle: 0 });
  const pillarsRef = useRef<Pillar[]>(generatePillars());
  const crystalsRef = useRef<Crystal[]>(generateCrystals());
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playCrystalChime = useCallback(() => {
    if (!soundOn) return;
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AC();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(990, now + 0.16);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    } catch {
      // Ignore audio errors
    }
  }, [soundOn]);

  const resetExplorer = () => {
    playerRef.current = { x: 0, z: 0, angle: 0 };
    crystalsRef.current = generateCrystals();
    setScore(0);
    setCoords({ x: 0, z: 0 });
  };

  useEffect(() => {
    if (mode !== 'arctic') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        keysRef.current[k] = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let tickCount = 0;
    const snowflakes = Array.from({ length: 90 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1 + Math.random() * 2.2,
      s: 0.002 + Math.random() * 0.004,
    }));

    const render = () => {
      tickCount += 1;
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          if (canvas.width !== Math.floor(rect.width) || canvas.height !== Math.floor(rect.height)) {
            canvas.width = Math.floor(rect.width);
            canvas.height = Math.floor(rect.height);
          }
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const W = canvas.width;
          const H = canvas.height;
          const horizon = H * 0.48;
          const p = playerRef.current;
          const keys = keysRef.current;

          const moveSpeed = 0.22;
          const turnSpeed = 0.04;
          if (keys['a'] || keys['arrowleft']) p.angle -= turnSpeed;
          if (keys['d'] || keys['arrowright']) p.angle += turnSpeed;
          if (keys['w'] || keys['arrowup']) {
            p.x += Math.sin(p.angle) * moveSpeed;
            p.z += Math.cos(p.angle) * moveSpeed;
          }
          if (keys['s'] || keys['arrowdown']) {
            p.x -= Math.sin(p.angle) * moveSpeed;
            p.z -= Math.cos(p.angle) * moveSpeed;
          }

          // Clamp boundary
          p.x = Math.max(-75, Math.min(75, p.x));
          p.z = Math.max(-75, Math.min(75, p.z));

          if (tickCount % 8 === 0) {
            setCoords({ x: Math.round(p.x), z: Math.round(p.z) });
          }

          // Sky Gradient
          const sky = ctx.createLinearGradient(0, 0, 0, horizon);
          if (atmosphere === 'aurora') {
            sky.addColorStop(0, '#040b1c');
            sky.addColorStop(0.55, '#0b2242');
            sky.addColorStop(1, '#1e4e79');
          } else if (atmosphere === 'glacier') {
            sky.addColorStop(0, '#0ea5e9');
            sky.addColorStop(0.6, '#7dd3fc');
            sky.addColorStop(1, '#e0f2fe');
          } else {
            sky.addColorStop(0, '#1e293b');
            sky.addColorStop(0.6, '#475569');
            sky.addColorStop(1, '#cbd5e1');
          }
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, W, horizon);

          // Aurora ribbons in aurora mode
          if (atmosphere === 'aurora') {
            ctx.save();
            for (let r = 0; r < 2; r++) {
              ctx.beginPath();
              for (let x = 0; x <= W; x += 24) {
                const wave =
                  Math.sin(x * 0.008 + tickCount * 0.02 + r * 1.8) * 28 +
                  Math.cos(x * 0.015 - tickCount * 0.015) * 14;
                const y = horizon * (0.32 + r * 0.14) + wave;
                if (x === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
              }
              ctx.strokeStyle = r === 0 ? 'rgba(56, 189, 248, 0.35)' : 'rgba(52, 211, 153, 0.28)';
              ctx.lineWidth = 22;
              ctx.filter = 'blur(8px)';
              ctx.stroke();
            }
            ctx.restore();
          }

          // Ice Ground Gradient
          const ground = ctx.createLinearGradient(0, horizon, 0, H);
          if (atmosphere === 'aurora') {
            ground.addColorStop(0, '#0f2942');
            ground.addColorStop(1, '#1e4976');
          } else if (atmosphere === 'glacier') {
            ground.addColorStop(0, '#bae6fd');
            ground.addColorStop(1, '#f0f9ff');
          } else {
            ground.addColorStop(0, '#64748b');
            ground.addColorStop(1, '#e2e8f0');
          }
          ctx.fillStyle = ground;
          ctx.fillRect(0, horizon, W, H - horizon);

          // Perspective ice grid lines
          ctx.strokeStyle =
            atmosphere === 'glacier' ? 'rgba(255,255,255,0.5)' : 'rgba(125,211,252,0.16)';
          ctx.lineWidth = 1;
          for (let d = 1; d <= 12; d++) {
            const py = horizon + ((d * d) / 144) * (H - horizon);
            ctx.beginPath();
            ctx.moveTo(0, py);
            ctx.lineTo(W, py);
            ctx.stroke();
          }

          // Project 3D objects (pillars + crystals)
          const fov = W * 0.72;
          const cosA = Math.cos(p.angle);
          const sinA = Math.sin(p.angle);

          type Renderable =
            | { kind: 'pillar'; depth: number; sx: number; scale: number; item: Pillar }
            | { kind: 'crystal'; depth: number; sx: number; scale: number; item: Crystal };

          const items: Renderable[] = [];

          for (const pil of pillarsRef.current) {
            const dx = pil.x - p.x;
            const dz = pil.z - p.z;
            const rx = dx * cosA - dz * sinA;
            const rz = dx * sinA + dz * cosA;
            if (rz > 1.2 && rz < 85) {
              const scale = fov / rz;
              items.push({ kind: 'pillar', depth: rz, sx: W / 2 + rx * scale, scale, item: pil });
            }
          }

          for (const cry of crystalsRef.current) {
            if (cry.collected) continue;
            const dx = cry.x - p.x;
            const dz = cry.z - p.z;
            const distSq = dx * dx + dz * dz;
            if (distSq < 3.2) {
              cry.collected = true;
              setScore((s) => s + 1);
              playCrystalChime();
              continue;
            }
            const rx = dx * cosA - dz * sinA;
            const rz = dx * sinA + dz * cosA;
            if (rz > 0.8 && rz < 85) {
              const scale = fov / rz;
              items.push({ kind: 'crystal', depth: rz, sx: W / 2 + rx * scale, scale, item: cry });
            }
          }

          items.sort((a, b) => b.depth - a.depth);

          for (const obj of items) {
            const fog = Math.max(0.15, Math.min(1, 1 - obj.depth / 85));
            if (obj.kind === 'pillar') {
              const pw = obj.item.w * obj.scale;
              const ph = obj.item.h * obj.scale;
              const baseY = horizon + 1.2 * obj.scale;
              ctx.save();
              ctx.globalAlpha = fog;
              const grad = ctx.createLinearGradient(obj.sx - pw / 2, baseY - ph, obj.sx + pw / 2, baseY);
              grad.addColorStop(0, `hsl(${obj.item.hue}, 85%, 82%)`);
              grad.addColorStop(1, `hsl(${obj.item.hue}, 65%, 45%)`);
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.moveTo(obj.sx - pw / 2, baseY);
              ctx.lineTo(obj.sx - pw * 0.22, baseY - ph);
              ctx.lineTo(obj.sx + pw * 0.25, baseY - ph * 0.92);
              ctx.lineTo(obj.sx + pw / 2, baseY);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            } else {
              const bob = Math.sin(tickCount * 0.08 + obj.item.id) * 0.18;
              const cy = horizon + (0.6 + bob) * obj.scale;
              const r = Math.max(4, 0.45 * obj.scale);
              ctx.save();
              ctx.globalAlpha = fog;
              ctx.fillStyle = '#38bdf8';
              ctx.shadowColor = '#7dd3fc';
              ctx.shadowBlur = 14;
              ctx.beginPath();
              ctx.moveTo(obj.sx, cy - r * 1.4);
              ctx.lineTo(obj.sx + r, cy);
              ctx.lineTo(obj.sx, cy + r * 1.4);
              ctx.lineTo(obj.sx - r, cy);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
          }

          // Snow particles
          const snowCount = atmosphere === 'snowstorm' ? snowflakes.length : 35;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
          for (let i = 0; i < snowCount; i++) {
            const f = snowflakes[i];
            f.y += f.s * (atmosphere === 'snowstorm' ? 2.4 : 1);
            f.x += Math.sin(tickCount * 0.02 + i) * 0.0008;
            if (f.y > 1) {
              f.y = 0;
              f.x = Math.random();
            }
            ctx.beginPath();
            ctx.arc(f.x * W, f.y * H, f.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [atmosphere, mode, playCrystalChime]);

  const setVirtualKey = (key: string, pressed: boolean) => {
    keysRef.current[key] = pressed;
  };

  // --- Genie 4 Live Stream State ---
  const [worldPrompt, setWorldPrompt] = useState(
    'First-person view gliding on an ice-skiff across a sunlit silver-blue arctic fjord with crunching ice spray beneath the hull'
  );
  const [steerPrompt, setSteerPrompt] = useState('');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(120);

  const videoRef = useRef<HTMLVideoElement>(null);
  const sessionRef = useRef<{
    complete: () => Promise<void>;
    detach: () => void;
    send: (payload: unknown) => Promise<void>;
  } | null>(null);
  const cooldownRef = useRef(0);

  const stopWorld = async () => {
    const s = sessionRef.current;
    sessionRef.current = null;
    setStatus('idle');
    if (s) {
      try {
        await s.complete();
      } catch {
        s.detach();
      }
    }
  };

  useEffect(() => {
    return () => {
      if (sessionRef.current) {
        const s = sessionRef.current;
        sessionRef.current = null;
        s.complete().catch(() => s.detach());
      }
    };
  }, []);

  useEffect(() => {
    if (status !== 'live') return;
    setSecondsLeft(120);
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          stopWorld();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  useEffect(() => {
    if (mode !== 'genie' || status !== 'live') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const mapped = KEY_MAP[e.key] || KEY_MAP[e.key.toLowerCase()];
      if (mapped && sessionRef.current) {
        sessionRef.current
          .send({ event_type: 'user_action', action: 'key_down', input: mapped })
          .catch(() => {});
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = KEY_MAP[e.key] || KEY_MAP[e.key.toLowerCase()];
      if (mapped && sessionRef.current) {
        sessionRef.current
          .send({ event_type: 'user_action', action: 'key_up', input: mapped })
          .catch(() => {});
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [mode, status]);

  const startWorld = async () => {
    if (!worldPrompt.trim() || status !== 'idle') return;
    setErrorMsg('');
    setStatus('connecting');

    try {
      const res = await fetch('/api/ai/genie-session', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not initialize Genie 4 session.');

      const clientAi = new GoogleGenAI({
        apiKey: data.authToken,
        apiVersion: 'v1beta',
      });

      const session = await clientAi.interactions.connect(data.interactionId, {
        transport: 'webrtc',
      });
      sessionRef.current = session as unknown as typeof sessionRef.current;

      if (videoRef.current) {
        session.transport.setVideoElement(videoRef.current);
      }

      (async () => {
        try {
          for await (const event of session.receive()) {
            if (event.event_type === 'error') {
              setErrorMsg(event.error?.message || 'Genie 4 stream error.');
              setStatus('idle');
            } else if (event.event_type === 'interaction.completed') {
              setStatus('idle');
            }
          }
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : String(err));
          setStatus('idle');
        }
      })();

      await session.send({
        event_type: 'world_setup',
        world_prompt: { text: worldPrompt.trim() },
      });

      setStatus('live');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to launch Genie 4 world.');
      setStatus('idle');
    }
  };

  const steerWorld = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!steerPrompt.trim() || !sessionRef.current || status !== 'live') return;
    if (Date.now() < cooldownRef.current) return;
    cooldownRef.current = Date.now() + 2000;
    const text = steerPrompt.trim();
    setSteerPrompt('');
    for (let i = 0; i < 10; i++) {
      await sessionRef.current?.send(text);
      await new Promise((r) => setTimeout(r, 150));
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-950 text-white">
      <div className="px-4 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-slate-900/90">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-sky-400" />
          <span className="text-xs font-semibold">POLAR Worlds</span>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-800">
          <button
            type="button"
            onClick={() => setMode('arctic')}
            className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
              mode === 'arctic' ? 'bg-sky-500 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Arctic 3D Explorer
          </button>
          <button
            type="button"
            onClick={() => setMode('genie')}
            className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1 cursor-pointer ${
              mode === 'genie' ? 'bg-sky-500 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>Genie 4 AI (Paid Key)</span>
          </button>
        </div>

        {mode === 'genie' && status === 'live' && (
          <div className="flex items-center gap-3 text-xs">
            <span className="font-mono tabular-nums text-sky-300">{secondsLeft}s</span>
            <button
              type="button"
              onClick={stopWorld}
              className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Square className="w-3 h-3" />
              <span>Stop World</span>
            </button>
          </div>
        )}
      </div>

      {mode === 'arctic' ? (
        <div className="flex-1 relative overflow-hidden select-none">
          <canvas ref={canvasRef} className="w-full h-full block" />

          {/* HUD Overlay */}
          <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
            <div className="px-3 py-2 rounded-xl bg-slate-950/60 backdrop-blur-md border border-white/15 text-xs flex items-center gap-3 pointer-events-auto">
              <span className="font-mono tabular-nums text-sky-300">
                Crystals: {score} / 12
              </span>
              <span className="font-mono tabular-nums text-slate-300 hidden sm:inline">
                ({coords.x}, {coords.z})
              </span>
            </div>

            <div className="flex items-center gap-1.5 pointer-events-auto">
              {(['aurora', 'glacier', 'snowstorm'] as Atmosphere[]).map((atm) => (
                <button
                  key={atm}
                  type="button"
                  onClick={() => setAtmosphere(atm)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-medium capitalize backdrop-blur-md border cursor-pointer ${
                    atmosphere === atm
                      ? 'bg-sky-500 text-white border-sky-400'
                      : 'bg-slate-950/55 text-slate-200 border-white/15 hover:bg-slate-900/75'
                  }`}
                >
                  {atm}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSoundOn((s) => !s)}
                className="p-1.5 rounded-xl bg-slate-950/55 border border-white/15 hover:bg-slate-900/75 cursor-pointer"
                title={soundOn ? 'Mute Sound' : 'Enable Chime'}
              >
                {soundOn ? <Volume2 className="w-4 h-4 text-sky-300" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={resetExplorer}
                className="p-1.5 rounded-xl bg-slate-950/55 border border-white/15 hover:bg-slate-900/75 cursor-pointer"
                title="Reset World"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Bottom Controls Hint + Touch D-Pad */}
          <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between pointer-events-none">
            <div className="px-3 py-1.5 rounded-xl bg-slate-950/55 backdrop-blur-md border border-white/15 text-[11px] text-slate-200">
              Use WASD / Arrow Keys or D-Pad to glide &amp; collect ice crystals
            </div>

            <div className="grid grid-cols-3 gap-1 w-28 pointer-events-auto">
              <div />
              <button
                type="button"
                onPointerDown={() => setVirtualKey('w', true)}
                onPointerUp={() => setVirtualKey('w', false)}
                onPointerLeave={() => setVirtualKey('w', false)}
                className="h-8 rounded-lg bg-slate-900/75 border border-white/20 flex items-center justify-center active:bg-sky-500 cursor-pointer"
                aria-label="Move Forward"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <div />
              <button
                type="button"
                onPointerDown={() => setVirtualKey('a', true)}
                onPointerUp={() => setVirtualKey('a', false)}
                onPointerLeave={() => setVirtualKey('a', false)}
                className="h-8 rounded-lg bg-slate-900/75 border border-white/20 flex items-center justify-center active:bg-sky-500 cursor-pointer"
                aria-label="Turn Left"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onPointerDown={() => setVirtualKey('s', true)}
                onPointerUp={() => setVirtualKey('s', false)}
                onPointerLeave={() => setVirtualKey('s', false)}
                className="h-8 rounded-lg bg-slate-900/75 border border-white/20 flex items-center justify-center active:bg-sky-500 cursor-pointer"
                aria-label="Move Backward"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onPointerDown={() => setVirtualKey('d', true)}
                onPointerUp={() => setVirtualKey('d', false)}
                onPointerLeave={() => setVirtualKey('d', false)}
                className="h-8 rounded-lg bg-slate-900/75 border border-white/20 flex items-center justify-center active:bg-sky-500 cursor-pointer"
                aria-label="Turn Right"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex-1 relative flex items-center justify-center overflow-hidden bg-slate-950">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className={`w-full h-full object-contain ${status === 'live' ? 'block' : 'hidden'}`}
            />

            {status !== 'live' && (
              <div className="max-w-lg p-6 text-center space-y-4">
                <Compass className="w-12 h-12 text-sky-400 mx-auto" />
                <h3 className="font-display text-lg font-bold">Genie 4 Live AI Worlds</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Stream interactive 720p AI worlds over WebRTC with Genie 4. This module requires
                  a billing-enabled Gemini API key in AI Studio Secrets. For instant free 3D play,
                  use the <strong>Arctic 3D Explorer</strong> tab above.
                </p>
                <textarea
                  value={worldPrompt}
                  onChange={(e) => setWorldPrompt(e.target.value)}
                  rows={3}
                  className="w-full rounded-xl bg-slate-900 border border-slate-700 p-3 text-xs text-white focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
                {errorMsg && (
                  <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 p-3 text-xs text-rose-200">
                    {errorMsg}
                  </div>
                )}
                <button
                  type="button"
                  onClick={startWorld}
                  disabled={status === 'connecting'}
                  className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Play className="w-4 h-4" />
                  <span>{status === 'connecting' ? 'Connecting WebRTC...' : 'Launch Genie 4 Stream'}</span>
                </button>
              </div>
            )}
          </div>

          {status === 'live' && (
            <form
              onSubmit={steerWorld}
              className="px-4 py-2.5 border-t border-white/10 bg-slate-900 flex items-center gap-2"
            >
              <span className="text-[11px] text-slate-400 shrink-0">WASD / Arrows to move ·</span>
              <input
                type="text"
                value={steerPrompt}
                onChange={(e) => setSteerPrompt(e.target.value)}
                placeholder="Mid-session world event (e.g. northern lights appear above)..."
                className="flex-1 px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-white focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-sky-500 text-white text-xs font-semibold cursor-pointer"
              >
                Steer
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
};
