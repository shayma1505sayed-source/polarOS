import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, FlipHorizontal, Grid3X3, RefreshCw, Sparkles, Timer } from 'lucide-react';
import { useOS } from '../context/OSContext';

const FILTERS = [
  { id: 'normal', label: 'Natural', css: 'none' },
  { id: 'arctic', label: 'Arctic Blue', css: 'contrast(1.06) saturate(1.1) hue-rotate(10deg)' },
  { id: 'silver', label: 'Silver', css: 'grayscale(0.6) contrast(1.12) brightness(1.04)' },
  { id: 'mono', label: 'Monochrome', css: 'grayscale(1) contrast(1.15)' },
];

export const PolarCameraApp: React.FC = () => {
  const { addPhoto, createFile, pushNotification } = useOS();
  const videoRef = useRef<HTMLVideoElement>(null);
  const studioCanvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [filterId, setFilterId] = useState('normal');
  const [mirror, setMirror] = useState(true);
  const [gridOn, setGridOn] = useState(false);
  const [timerSec, setTimerSec] = useState<0 | 3>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [virtualStudio, setVirtualStudio] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastCapture, setLastCapture] = useState('');
  const [ready, setReady] = useState(false);

  const startCamera = useCallback(async () => {
    setErrorMsg('');
    setReady(false);
    setVirtualStudio(false);
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('NO_API');
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setReady(true);
    } catch {
      setErrorMsg(
        'Camera access requires browser permission (or no camera hardware was detected). Grant permission and click Retry, or launch Virtual Studio below.'
      );
    }
  }, []);

  useEffect(() => {
    startCamera();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [startCamera]);

  // Animated POLAR Virtual Studio Canvas when virtualStudio is enabled
  useEffect(() => {
    if (!virtualStudio) return;
    let raf = 0;
    let t = 0;
    const render = () => {
      t += 0.025;
      const canvas = studioCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const grad = ctx.createLinearGradient(0, 0, w, h);
          grad.addColorStop(0, '#091529');
          grad.addColorStop(0.5, '#0c3559');
          grad.addColorStop(1, '#38bdf8');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);

          // Moving aurora rings
          for (let i = 0; i < 4; i++) {
            ctx.beginPath();
            ctx.arc(
              w * 0.5 + Math.cos(t + i) * 120,
              h * 0.48 + Math.sin(t * 0.8 + i) * 60,
              110 + i * 45,
              0,
              Math.PI * 2
            );
            ctx.strokeStyle = `rgba(186, 230, 253, ${0.22 - i * 0.04})`;
            ctx.lineWidth = 18;
            ctx.stroke();
          }

          // Horizon mountains
          ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 40) {
            const y = h * 0.68 + Math.sin(x * 0.009 + t * 0.4) * 32;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fill();

          // POLAR Studio Watermark
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.font = '600 18px sans-serif';
          ctx.fillText('POLAR VIRTUAL STUDIO · LIVE FRAME', 28, 38);
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [virtualStudio]);

  const activeFilter = FILTERS.find((f) => f.id === filterId) || FILTERS[0];

  const performCapture = useCallback(() => {
    const canvas = document.createElement('canvas');
    if (virtualStudio && studioCanvasRef.current) {
      const src = studioCanvasRef.current;
      canvas.width = src.width;
      canvas.height = src.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.filter = activeFilter.css;
      ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
    } else {
      const video = videoRef.current;
      if (!video || !ready) return;
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.filter = activeFilter.css;
      if (mirror) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const title = `PolarShot-${new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })}`;
    addPhoto({
      title,
      src: dataUrl,
      source: 'camera',
      resolution: `${canvas.width}x${canvas.height}`,
    });
    createFile('pictures', `${title.replace(/:/g, '-')}.jpg`, dataUrl, 'image/jpeg');
    setLastCapture(dataUrl);
    pushNotification('gallery', 'Photo Captured', 'Saved to POLAR Gallery and Pictures.');
  }, [activeFilter.css, addPhoto, createFile, mirror, pushNotification, ready, virtualStudio]);

  const handleShutter = () => {
    if ((!ready && !virtualStudio) || countdown !== null) return;
    if (timerSec === 0) {
      performCapture();
      return;
    }
    let left = timerSec;
    setCountdown(left);
    const id = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        window.clearInterval(id);
        setCountdown(null);
        performCapture();
      } else {
        setCountdown(left);
      }
    }, 1000);
  };

  const canCapture = ready || virtualStudio;

  return (
    <div className="h-full flex flex-col bg-slate-950 text-white">
      <div className="flex-1 relative flex items-center justify-center overflow-hidden">
        {virtualStudio ? (
          <canvas
            ref={studioCanvasRef}
            width={1280}
            height={720}
            className="w-full h-full object-cover"
            style={{ filter: activeFilter.css }}
          />
        ) : errorMsg ? (
          <div className="max-w-sm text-center p-6 space-y-4">
            <Camera className="w-10 h-10 text-sky-400 mx-auto" />
            <p className="text-xs text-slate-300 leading-relaxed">{errorMsg}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={startCamera}
                className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Camera</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setVirtualStudio(true);
                }}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-300" />
                <span>Use Virtual Studio</span>
              </button>
            </div>
          </div>
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
            style={{
              filter: activeFilter.css,
              transform: mirror ? 'scaleX(-1)' : 'none',
            }}
          />
        )}

        {/* Rule of Thirds Grid Overlay */}
        {gridOn && canCapture && (
          <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div key={idx} className="border border-white/20" />
            ))}
          </div>
        )}

        {/* Timer Countdown Overlay */}
        {countdown !== null && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/35 pointer-events-none">
            <span className="font-display text-7xl font-bold text-white drop-shadow-xl">
              {countdown}
            </span>
          </div>
        )}
      </div>

      {/* Controls Bar */}
      <div className="px-4 py-3 bg-slate-900/95 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterId(f.id)}
              className={`px-2.5 py-1 rounded-lg text-xs whitespace-nowrap cursor-pointer ${
                filterId === f.id ? 'bg-sky-500 text-white' : 'bg-white/10 text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleShutter}
          disabled={!canCapture || countdown !== null}
          className="w-12 h-12 rounded-full bg-white text-slate-900 ring-4 ring-white/30 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform disabled:opacity-40 cursor-pointer shrink-0"
          aria-label="Capture Photo"
        >
          <Camera className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTimerSec((t) => (t === 0 ? 3 : 0))}
            className={`px-2 py-1.5 rounded-xl text-xs flex items-center gap-1 cursor-pointer ${
              timerSec === 3 ? 'bg-sky-500 text-white' : 'bg-white/10 text-slate-300'
            }`}
            title="3s Timer"
          >
            <Timer className="w-3.5 h-3.5" />
            <span>{timerSec === 3 ? '3s' : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => setGridOn((g) => !g)}
            className={`p-2 rounded-xl cursor-pointer ${
              gridOn ? 'bg-sky-500 text-white' : 'bg-white/10 text-slate-300'
            }`}
            title="Rule of Thirds Grid"
          >
            <Grid3X3 className="w-4 h-4" />
          </button>

          {!virtualStudio ? (
            <button
              type="button"
              onClick={() => setMirror((m) => !m)}
              className={`p-2 rounded-xl cursor-pointer ${
                mirror ? 'bg-sky-500 text-white' : 'bg-white/10 text-slate-300'
              }`}
              title="Mirror Preview"
            >
              <FlipHorizontal className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={startCamera}
              className="px-2.5 py-1.5 rounded-xl bg-white/10 text-xs text-slate-200 cursor-pointer"
            >
              Use Webcam
            </button>
          )}

          {lastCapture && (
            <img
              src={lastCapture}
              alt="Last capture"
              className="w-9 h-9 rounded-lg object-cover border border-white/30"
            />
          )}
        </div>
      </div>
    </div>
  );
};
