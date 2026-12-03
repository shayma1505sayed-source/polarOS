import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FileText,
  Globe,
  Languages,
  Loader2,
  Mail,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Search,
  Send,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { MicCaptureHandle, PcmOutputScheduler, startPcmMicCapture } from '../utils/pcmAudio';
import { SimpleMarkdown } from './SimpleMarkdown';

interface TranscriptTurn {
  id: string;
  role: 'user' | 'model';
  text: string;
}

const TRANSLATE_LANGUAGES = [
  { code: 'es', label: 'Spanish (Español)' },
  { code: 'fr', label: 'French (Français)' },
  { code: 'ar', label: 'Arabic (العربية)' },
  { code: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'ja', label: 'Japanese (日本語)' },
  { code: 'de', label: 'German (Deutsch)' },
  { code: 'zh', label: 'Chinese (中文)' },
  { code: 'ko', label: 'Korean (한국어)' },
  { code: 'pt', label: 'Portuguese (Português)' },
  { code: 'it', label: 'Italian (Italiano)' },
  { code: 'ru', label: 'Russian (Русский)' },
  { code: 'tr', label: 'Turkish (Türkçe)' },
  { code: 'en', label: 'English' },
];

export const PolarLiveVoicePanel: React.FC = () => {
  const { preferences, updatePreferences } = useOS();
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live'>('idle');
  const [muted, setMuted] = useState(false);
  const [turns, setTurns] = useState<TranscriptTurn[]>([]);
  const [liveInput, setLiveInput] = useState('');
  const [liveOutput, setLiveOutput] = useState('');
  const [textNudge, setTextNudge] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const micRef = useRef<MicCaptureHandle | null>(null);
  const playerRef = useRef<PcmOutputScheduler | null>(null);
  const mutedRef = useRef(false);
  const inputAccRef = useRef('');
  const outputAccRef = useRef('');

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const stopSession = () => {
    try {
      micRef.current?.stop();
    } catch {
      // ignore
    }
    micRef.current = null;

    try {
      wsRef.current?.close();
    } catch {
      // ignore
    }
    wsRef.current = null;

    try {
      playerRef.current?.close();
    } catch {
      // ignore
    }
    playerRef.current = null;

    if (inputAccRef.current.trim()) {
      setTurns((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: inputAccRef.current.trim() }]);
      inputAccRef.current = '';
    }
    if (outputAccRef.current.trim()) {
      setTurns((prev) => [...prev, { id: `m-${Date.now()}`, role: 'model', text: outputAccRef.current.trim() }]);
      outputAccRef.current = '';
    }
    setLiveInput('');
    setLiveOutput('');
    setStatus('idle');
  };

  useEffect(() => {
    return () => {
      stopSession();
    };
  }, []);

  const startSession = async () => {
    if (status !== 'idle') return;
    setErrorMsg('');
    setStatus('connecting');
    inputAccRef.current = '';
    outputAccRef.current = '';
    setLiveInput('');
    setLiveOutput('');

    try {
      const player = new PcmOutputScheduler();
      playerRef.current = player;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({
        voice: preferences.aiVoiceName || 'Kore',
      });
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/live-voice?${params.toString()}`);
      wsRef.current = ws;

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as {
            type: string;
            data?: string;
            text?: string;
            message?: string;
          };
          if (msg.type === 'ready') {
            setStatus('live');
          } else if (msg.type === 'audio' && msg.data) {
            player.enqueue(msg.data);
          } else if (msg.type === 'interrupted') {
            player.interrupt();
          } else if (msg.type === 'input_transcript' && msg.text) {
            inputAccRef.current += msg.text;
            setLiveInput(inputAccRef.current);
          } else if (msg.type === 'output_transcript' && msg.text) {
            outputAccRef.current += msg.text;
            setLiveOutput(outputAccRef.current);
          } else if (msg.type === 'turn_complete') {
            const u = inputAccRef.current.trim();
            const m = outputAccRef.current.trim();
            if (u || m) {
              setTurns((prev) => {
                const next = [...prev];
                if (u) next.push({ id: `u-${Date.now()}-1`, role: 'user', text: u });
                if (m) next.push({ id: `m-${Date.now()}-2`, role: 'model', text: m });
                return next;
              });
            }
            inputAccRef.current = '';
            outputAccRef.current = '';
            setLiveInput('');
            setLiveOutput('');
          } else if (msg.type === 'error') {
            setErrorMsg(msg.message || 'Live voice session error.');
            stopSession();
          } else if (msg.type === 'closed') {
            stopSession();
          }
        } catch {
          // ignore malformed server frame
        }
      };

      ws.onerror = () => {
        setErrorMsg('WebSocket connection to POLAR Live Voice failed.');
        stopSession();
      };

      ws.onopen = async () => {
        try {
          const mic = await startPcmMicCapture((base64Chunk) => {
            if (!mutedRef.current && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'audio', data: base64Chunk }));
            }
          });
          micRef.current = mic;
          setStatus('live');
        } catch {
          setErrorMsg('Microphone permission is required for Live Voice.');
          stopSession();
        }
      };
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start Live Voice.');
      stopSession();
    }
  };

  const sendTextNudge = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = textNudge.trim();
    if (!txt || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'text', text: txt }));
    setTurns((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: txt }]);
    setTextNudge('');
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 p-4 sm:p-6 gap-4 overflow-hidden">
      <div className="rounded-2xl bg-gradient-to-br from-sky-500/12 via-white/80 to-slate-100/90 dark:from-sky-900/30 dark:via-slate-900/90 dark:to-slate-950 border border-sky-300/40 dark:border-slate-700 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              status === 'live'
                ? 'bg-sky-500 text-white shadow-lg shadow-sky-500/30 animate-pulse'
                : 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
            }`}
          >
            <Radio className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold">POLAR Live Voice</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real-time low-latency two-way voice with interrupt support (Gemini 3.8 Live)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={preferences.aiVoiceName}
            disabled={status !== 'idle'}
            onChange={(e) =>
              updatePreferences({ aiVoiceName: e.target.value as typeof preferences.aiVoiceName })
            }
            className="text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 disabled:opacity-60"
          >
            <option value="Kore">Voice: Kore</option>
            <option value="Zephyr">Voice: Zephyr</option>
            <option value="Puck">Voice: Puck</option>
            <option value="Charon">Voice: Charon</option>
            <option value="Fenrir">Voice: Fenrir</option>
          </select>

          {status === 'idle' ? (
            <button
              type="button"
              onClick={startSession}
              className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <Mic className="w-4 h-4" />
              <span>Start Voice Call</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setMuted((v) => !v)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer border ${
                  muted
                    ? 'bg-amber-500/15 border-amber-400 text-amber-700 dark:text-amber-300'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                }`}
              >
                {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-sky-500" />}
                <span>{muted ? 'Unmute' : 'Mute Mic'}</span>
              </button>
              <button
                type="button"
                onClick={stopSession}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" />
                <span>{status === 'connecting' ? 'Cancel' : 'End Call'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-400/30 px-4 py-2.5 text-xs text-rose-600 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      <div className="flex-1 overflow-y-auto rounded-2xl bg-white/75 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
        {turns.length === 0 && !liveInput && !liveOutput ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400 gap-2 py-10">
            <Volume2 className="w-8 h-8 text-sky-400" />
            <p className="font-medium text-slate-700 dark:text-slate-200">
              {status === 'live'
                ? 'Listening... speak naturally! You can interrupt POLAR AI anytime.'
                : 'Click "Start Voice Call" to talk naturally with POLAR AI in real time.'}
            </p>
          </div>
        ) : (
          <>
            {turns.map((t) => (
              <div key={t.id} className={`flex ${t.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    t.role === 'user'
                      ? 'bg-sky-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {t.text}
                </div>
              </div>
            ))}
            {liveInput && (
              <div className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs bg-sky-500/75 text-white italic">
                  {liveInput}
                </div>
              </div>
            )}
            {liveOutput && (
              <div className="flex justify-start">
                <div className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs bg-slate-100 dark:bg-slate-800 border border-sky-400/30">
                  {liveOutput}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {status === 'live' && (
        <form onSubmit={sendTextNudge} className="flex items-center gap-2">
          <input
            type="text"
            value={textNudge}
            onChange={(e) => setTextNudge(e.target.value)}
            placeholder="Or type a quick message into the live voice session..."
            className="flex-1 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </form>
      )}
    </div>
  );
};

export const PolarLiveTranslatePanel: React.FC = () => {
  const [targetLang, setTargetLang] = useState('es');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live'>('idle');
  const [history, setHistory] = useState<Array<{ id: string; source: string; translated: string }>>([]);
  const [liveSrc, setLiveSrc] = useState('');
  const [liveOut, setLiveOut] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const micRef = useRef<MicCaptureHandle | null>(null);
  const playerRef = useRef<PcmOutputScheduler | null>(null);
  const srcAccRef = useRef('');
  const outAccRef = useRef('');

  const stopTranslate = () => {
    try {
      micRef.current?.stop();
    } catch {
      // ignore
    }
    micRef.current = null;
    try {
      wsRef.current?.close();
    } catch {
      // ignore
    }
    wsRef.current = null;
    try {
      playerRef.current?.close();
    } catch {
      // ignore
    }
    playerRef.current = null;

    if (srcAccRef.current.trim() || outAccRef.current.trim()) {
      setHistory((prev) => [
        ...prev,
        {
          id: `tr-${Date.now()}`,
          source: srcAccRef.current.trim() || '(spoken audio)',
          translated: outAccRef.current.trim(),
        },
      ]);
      srcAccRef.current = '';
      outAccRef.current = '';
    }
    setLiveSrc('');
    setLiveOut('');
    setStatus('idle');
  };

  useEffect(() => {
    return () => {
      stopTranslate();
    };
  }, []);

  const startTranslate = async () => {
    if (status !== 'idle') return;
    setErrorMsg('');
    setStatus('connecting');
    srcAccRef.current = '';
    outAccRef.current = '';
    setLiveSrc('');
    setLiveOut('');

    try {
      const player = new PcmOutputScheduler();
      playerRef.current = player;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({ targetLang, echoTarget: 'false' });
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/live-translate?${params.toString()}`);
      wsRef.current = ws;

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as {
            type: string;
            data?: string;
            text?: string;
            message?: string;
          };
          if (msg.type === 'ready') {
            setStatus('live');
          } else if (msg.type === 'audio' && msg.data) {
            player.enqueue(msg.data);
          } else if (msg.type === 'interrupted') {
            player.interrupt();
          } else if (msg.type === 'input_transcript' && msg.text) {
            srcAccRef.current += msg.text;
            setLiveSrc(srcAccRef.current);
          } else if (msg.type === 'output_transcript' && msg.text) {
            outAccRef.current += msg.text;
            setLiveOut(outAccRef.current);
          } else if (msg.type === 'turn_complete') {
            const s = srcAccRef.current.trim();
            const o = outAccRef.current.trim();
            if (s || o) {
              setHistory((prev) => [
                ...prev,
                { id: `tr-${Date.now()}`, source: s || '(spoken input)', translated: o },
              ]);
            }
            srcAccRef.current = '';
            outAccRef.current = '';
            setLiveSrc('');
            setLiveOut('');
          } else if (msg.type === 'error') {
            setErrorMsg(msg.message || 'Live translation error.');
            stopTranslate();
          } else if (msg.type === 'closed') {
            stopTranslate();
          }
        } catch {
          // ignore
        }
      };

      ws.onerror = () => {
        setErrorMsg('WebSocket connection to Live Translate failed.');
        stopTranslate();
      };

      ws.onopen = async () => {
        try {
          const mic = await startPcmMicCapture((base64Chunk) => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'audio', data: base64Chunk }));
            }
          });
          micRef.current = mic;
          setStatus('live');
        } catch {
          setErrorMsg('Microphone permission is required for Live Translation.');
          stopTranslate();
        }
      };
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start Live Translation.');
      stopTranslate();
    }
  };

  const langLabel = TRANSLATE_LANGUAGES.find((l) => l.code === targetLang)?.label || targetLang;

  return (
    <div className="flex-1 flex flex-col min-h-0 p-4 sm:p-6 gap-4 overflow-hidden">
      <div className="rounded-2xl bg-gradient-to-br from-sky-500/12 via-white/80 to-slate-100/90 dark:from-sky-900/30 dark:via-slate-900/90 dark:to-slate-950 border border-sky-300/40 dark:border-slate-700 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              status === 'live'
                ? 'bg-sky-500 text-white shadow-lg shadow-sky-500/30 animate-pulse'
                : 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
            }`}
          >
            <Languages className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold">Live Speech-to-Speech Translation</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real-time voice interpreter across 70+ languages (Gemini 3.5 Live Translate)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={targetLang}
            disabled={status !== 'idle'}
            onChange={(e) => setTargetLang(e.target.value)}
            className="text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 disabled:opacity-60"
          >
            {TRANSLATE_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                Translate to: {l.label}
              </option>
            ))}
          </select>

          {status === 'idle' ? (
            <button
              type="button"
              onClick={startTranslate}
              className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <Mic className="w-4 h-4" />
              <span>Start Interpreter</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopTranslate}
              className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
              <span>Stop</span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-400/30 px-4 py-2.5 text-xs text-rose-600 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      <div className="flex-1 overflow-y-auto rounded-2xl bg-white/75 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
        {history.length === 0 && !liveSrc && !liveOut ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400 gap-2 py-10">
            <Globe className="w-8 h-8 text-sky-400" />
            <p className="font-medium text-slate-700 dark:text-slate-200">
              {status === 'live'
                ? `Speak in any language — POLAR OS translates aloud into ${langLabel}.`
                : `Select a target language (${langLabel}) and press "Start Interpreter" to speak.`}
            </p>
          </div>
        ) : (
          <>
            {history.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700 p-3.5 space-y-1.5 text-xs"
              >
                <div className="text-slate-500 dark:text-slate-400">Heard: {item.source}</div>
                <div className="font-semibold text-sky-700 dark:text-sky-300">
                  {langLabel}: {item.translated || '(audio spoken)'}
                </div>
              </div>
            ))}
            {(liveSrc || liveOut) && (
              <div className="rounded-2xl bg-sky-500/10 border border-sky-400/40 p-3.5 space-y-1.5 text-xs">
                {liveSrc && <div className="text-slate-600 dark:text-slate-300">Hearing: {liveSrc}</div>}
                {liveOut && (
                  <div className="font-semibold text-sky-700 dark:text-sky-300">
                    {langLabel}: {liveOut}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export const PolarDeepResearchPanel: React.FC = () => {
  const { saveNote, openApp, pushNotification } = useOS();
  const [topic, setTopic] = useState('');
  const [status, setStatus] = useState<'idle' | 'running' | 'completed' | 'failed'>('idle');
  const [interactionId, setInteractionId] = useState<string | null>(null);
  const [thoughts, setThoughts] = useState<string[]>([]);
  const [searchQueries, setSearchQueries] = useState<string[]>([]);
  const [reportText, setReportText] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState('');

  const pollTimerRef = useRef<number | null>(null);

  const clearPoll = () => {
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearPoll();
  }, []);

  const pollStatus = async (id: string) => {
    try {
      const res = await fetch(`/api/ai/deep-research/${encodeURIComponent(id)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to poll research job.');

      if (Array.isArray(data.thoughts)) setThoughts(data.thoughts);
      if (Array.isArray(data.searchQueries)) setSearchQueries(data.searchQueries);
      if (typeof data.reportText === 'string' && data.reportText) setReportText(data.reportText);
      if (Array.isArray(data.images)) setImages(data.images);

      if (data.status === 'completed') {
        clearPoll();
        setStatus('completed');
        pushNotification('ai', 'Deep Research Ready', 'Your multi-step research report has finished.');
      } else if (data.status === 'failed') {
        clearPoll();
        setStatus('failed');
        setErrorMsg(data.error || 'Deep Research failed.');
      }
    } catch (err) {
      clearPoll();
      setStatus('failed');
      setErrorMsg(err instanceof Error ? err.message : 'Research polling error.');
    }
  };

  const startResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || status === 'running') return;
    clearPoll();
    setStatus('running');
    setErrorMsg('');
    setThoughts([]);
    setSearchQueries([]);
    setReportText('');
    setImages([]);

    try {
      const res = await fetch('/api/ai/deep-research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: topic.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not launch Deep Research.');

      setInteractionId(data.interactionId);
      pollTimerRef.current = window.setInterval(() => {
        pollStatus(data.interactionId);
      }, 3500);
    } catch (err) {
      setStatus('failed');
      setErrorMsg(err instanceof Error ? err.message : 'Deep Research could not start.');
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 p-4 sm:p-6 gap-4 overflow-hidden">
      <div className="rounded-2xl bg-gradient-to-br from-sky-500/12 via-white/80 to-slate-100/90 dark:from-sky-900/30 dark:via-slate-900/90 dark:to-slate-950 border border-sky-300/40 dark:border-slate-700 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold">POLAR Deep Research</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Autonomous multi-step web research agent with citations & visualizations
              </p>
            </div>
          </div>
          {status === 'completed' && reportText && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const noteId = `note-dr-${Date.now()}`;
                  saveNote({
                    id: noteId,
                    title: `Research: ${topic.slice(0, 42)}`,
                    content: reportText,
                    folder: 'Deep Research',
                    updatedAt: Date.now(),
                  });
                  openApp('notes', { noteId });
                }}
                className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-sky-500" />
                <span>Save Note</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openApp('mail', {
                    subject: `Deep Research: ${topic.slice(0, 50)}`,
                    body: reportText,
                  })
                }
                className="px-2.5 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email</span>
              </button>
            </div>
          )}
        </div>

        <form onSubmit={startResearch} className="flex items-center gap-2">
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Enter a complex topic to research deeply (e.g., Solid-state battery breakthroughs in 2025-2026)..."
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
          <button
            type="submit"
            disabled={status === 'running' || !topic.trim()}
            className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {status === 'running' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{status === 'running' ? 'Researching...' : 'Run Deep Research'}</span>
          </button>
        </form>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-400/30 px-4 py-3 text-xs text-rose-600 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      <div className="flex-1 overflow-y-auto rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        {status === 'idle' && !reportText && (
          <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
            <BookOpen className="w-8 h-8 text-sky-400 mx-auto" />
            <p className="font-medium text-slate-700 dark:text-slate-200">
              Deep Research plans queries, reads live sources, and synthesizes an executive report.
            </p>
            <p className="text-[11px] opacity-80">
              Requires a billing-enabled Gemini API key in AI Studio Secrets (`deep-research-preview-04-2026`).
            </p>
          </div>
        )}

        {(thoughts.length > 0 || searchQueries.length > 0 || status === 'running') && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-sky-700 dark:text-sky-300">
                {status === 'running' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                )}
                <span>
                  {status === 'running'
                    ? `Research in progress${interactionId ? ` (${interactionId.slice(0, 10)}...)` : ''}`
                    : 'Research steps completed'}
                </span>
              </span>
              <span className="text-[11px] text-slate-400">
                {searchQueries.length} searches · {thoughts.length} reasoning steps
              </span>
            </div>

            {searchQueries.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {searchQueries.slice(-6).map((q, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300"
                  >
                    <Search className="w-3 h-3 text-sky-500" />
                    <span className="truncate max-w-[200px]">{q}</span>
                  </span>
                ))}
              </div>
            )}

            {thoughts.length > 0 && (
              <div className="text-[11px] text-slate-600 dark:text-slate-300 max-h-28 overflow-y-auto space-y-1 pt-1">
                {thoughts.slice(-4).map((t, i) => (
                  <div key={i} className="leading-relaxed">
                    • {t}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {images.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {images.map((src, i) => (
              <img
                key={i}
                src={src}
                alt={`Research chart ${i + 1}`}
                className="rounded-xl border border-slate-200 dark:border-slate-700 w-full object-contain bg-white"
              />
            ))}
          </div>
        )}

        {reportText && (
          <div className="prose-sm max-w-none">
            <SimpleMarkdown content={reportText} />
          </div>
        )}
      </div>
    </div>
  );
};
