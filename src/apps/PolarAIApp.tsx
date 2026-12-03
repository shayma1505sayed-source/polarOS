import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Globe,
  History,
  Languages,
  Loader2,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { AIActionRecord, AIMessage, AppId } from '../types/os';
import { SimpleMarkdown } from '../components/SimpleMarkdown';
import {
  PolarDeepResearchPanel,
  PolarLiveTranslatePanel,
  PolarLiveVoicePanel,
} from '../components/PolarAIModes';

interface PolarAIAppProps {
  payload?: Record<string, unknown>;
}

interface PendingAttachment {
  name: string;
  mimeType: string;
  data: string;
}

const VALID_APP_IDS: AppId[] = [
  'ai',
  'browser',
  'maps',
  'settings',
  'files',
  'gallery',
  'music',
  'weather',
  'notes',
  'calculator',
  'clock',
  'calendar',
  'store',
  'mail',
  'terminal',
  'camera',
  'control',
  'worlds',
];

const STARTER_PROMPTS = [
  'Summarize today’s top tech headlines',
  'Explain quantum computing simply',
  'Open POLAR Browser and search NASA Artemis mission',
  'Find cozy coffee shops near me',
];

export const PolarAIApp: React.FC<PolarAIAppProps> = ({ payload }) => {
  const {
    conversations,
    setConversations,
    preferences,
    updatePreferences,
    openApp,
    saveNote,
    addEvent,
    pushNotification,
  } = useOS();

  const [aiMode, setAiMode] = useState<'chat' | 'voice' | 'translate' | 'research'>('chat');
  const [activeConvId, setActiveConvId] = useState<string>(conversations[0]?.id || 'conv-welcome');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [useSearch, setUseSearch] = useState(true);
  const [useMaps, setUseMaps] = useState(false);
  const [responseStyle, setResponseStyle] = useState<'simple' | 'balanced' | 'advanced'>('balanced');
  const [thinkingLevel, setThinkingLevel] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('LOW');
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [listening, setListening] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [ttsLoadingId, setTtsLoadingId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  const activeConv = conversations.find((c) => c.id === activeConvId) || conversations[0];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConv?.messages.length, loading]);

  useEffect(() => {
    const initialPrompt = payload?.initialPrompt;
    if (typeof initialPrompt === 'string' && initialPrompt.trim()) {
      setAiMode('chat');
      setInput(initialPrompt);
    }
    const initialMode = payload?.initialMode;
    if (
      initialMode === 'chat' ||
      initialMode === 'voice' ||
      initialMode === 'translate' ||
      initialMode === 'research'
    ) {
      setAiMode(initialMode);
    }
  }, [payload?.initialPrompt, payload?.initialMode, payload?._ts]);

  useEffect(() => {
    return () => {
      activeAudioRef.current?.pause();
    };
  }, []);

  const executeOsActions = (
    rawActions: Array<{ name: string; args: Record<string, unknown> }>
  ): AIActionRecord[] => {
    const executed: AIActionRecord[] = [];
    for (const act of rawActions) {
      if (act.name === 'open_polar_browser') {
        const q = typeof act.args.queryOrUrl === 'string' ? act.args.queryOrUrl.trim() : '';
        if (q) {
          openApp('browser', /^https?:\/\//i.test(q) ? { initialUrl: q } : { initialQuery: q });
          executed.push({ name: act.name, label: `Opened POLAR Browser: "${q}"` });
        }
      } else if (act.name === 'open_polar_app') {
        const rawId = typeof act.args.appId === 'string' ? act.args.appId.toLowerCase().trim() : '';
        if (VALID_APP_IDS.includes(rawId as AppId)) {
          openApp(rawId as AppId);
          executed.push({ name: act.name, label: `Launched POLAR ${rawId.toUpperCase()}` });
        }
      } else if (act.name === 'open_polar_maps') {
        const q = typeof act.args.query === 'string' ? act.args.query.trim() : '';
        if (q) {
          openApp('maps', { initialQuery: q });
          executed.push({ name: act.name, label: `Opened POLAR Maps: "${q}"` });
        }
      } else if (act.name === 'update_os_appearance') {
        const patch: Partial<typeof preferences> = {};
        if (act.args.theme === 'light' || act.args.theme === 'dark') {
          patch.theme = act.args.theme;
        }
        if (
          act.args.wallpaperId === 'glacier' ||
          act.args.wallpaperId === 'frost' ||
          act.args.wallpaperId === 'aurora'
        ) {
          patch.wallpaperId = act.args.wallpaperId;
          patch.customWallpaperUrl = undefined;
        }
        if (Object.keys(patch).length > 0) {
          updatePreferences(patch);
          executed.push({
            name: act.name,
            label: `Updated OS appearance (${[patch.theme, patch.wallpaperId].filter(Boolean).join(', ')})`,
          });
        }
      } else if (act.name === 'create_polar_note') {
        const title = typeof act.args.title === 'string' ? act.args.title : 'AI Note';
        const content = typeof act.args.content === 'string' ? act.args.content : '';
        const noteId = `note-ai-${Date.now()}`;
        saveNote({
          id: noteId,
          title,
          content,
          folder: 'POLAR AI',
          updatedAt: Date.now(),
        });
        pushNotification('notes', 'Note Created by POLAR AI', `"${title}" saved to POLAR Notes.`);
        executed.push({ name: act.name, label: `Saved Note: "${title}"` });
      } else if (act.name === 'compose_polar_mail') {
        const to = typeof act.args.to === 'string' ? act.args.to : '';
        const subject = typeof act.args.subject === 'string' ? act.args.subject : '';
        const body = typeof act.args.body === 'string' ? act.args.body : '';
        openApp('mail', { composeTo: to, subject, body });
        executed.push({ name: act.name, label: `Drafted email in POLAR Mail` });
      } else if (act.name === 'create_calendar_event') {
        const title = typeof act.args.title === 'string' ? act.args.title : 'AI Scheduled Event';
        const today = new Date().toISOString().slice(0, 10);
        const date = typeof act.args.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(act.args.date)
          ? act.args.date
          : today;
        const time = typeof act.args.time === 'string' ? act.args.time : '10:00';
        addEvent({ title, date, time, category: 'work' });
        pushNotification('calendar', 'Event Scheduled', `"${title}" added for ${date} at ${time}.`);
        executed.push({ name: act.name, label: `Scheduled: "${title}" (${date})` });
      }
    }
    return executed;
  };

  const startNewConversation = () => {
    const id = `conv-${Date.now()}`;
    setConversations((prev) => [
      {
        id,
        title: 'New Conversation',
        updatedAt: Date.now(),
        messages: [
          {
            id: `msg-${Date.now()}`,
            role: 'model',
            text: "Fresh POLAR AI session ready. Ask general questions, write code, translate text, search live with Google Search, or ask me to open any POLAR OS app.",
            timestamp: Date.now(),
            model: preferences.aiDefaultModel,
          },
        ],
      },
      ...prev,
    ]);
    setActiveConvId(id);
    setMobileHistoryOpen(false);
    setErrorMsg('');
  };

  const deleteConversation = (id: string) => {
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (next.length === 0) {
        const fresh = {
          id: `conv-${Date.now()}`,
          title: 'New Conversation',
          updatedAt: Date.now(),
          messages: [],
        };
        setActiveConvId(fresh.id);
        return [fresh];
      }
      if (activeConvId === id) {
        setActiveConvId(next[0].id);
      }
      return next;
    });
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const filesList = Array.from(e.target.files || []);
    for (const f of filesList) {
      if (f.size > 12 * 1024 * 1024) {
        setErrorMsg(`"${f.name}" exceeds 12MB inline limit.`);
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        const base64 = res.includes(',') ? res.split(',')[1] : res;
        const mimeType =
          f.type ||
          (f.name.endsWith('.pdf')
            ? 'application/pdf'
            : f.name.endsWith('.docx')
            ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            : f.name.endsWith('.xlsx')
            ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            : f.name.endsWith('.pptx')
            ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
            : 'text/plain');
        setAttachments((prev) => [...prev, { name: f.name, mimeType, data: base64 }]);
      };
      reader.readAsDataURL(f);
    }
    e.target.value = '';
  };

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setErrorMsg('Voice input is not supported in this browser. Type your message instead.');
      return;
    }

    if (listening) {
      setListening(false);
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SpeechRec as any)();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => {
      setListening(false);
      setErrorMsg('Microphone access was blocked or unavailable.');
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.start();
  };

  const handleCopy = async (msg: AIMessage) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId((curr) => (curr === msg.id ? null : curr)), 1800);
    } catch {
      setErrorMsg('Clipboard access was denied by the browser.');
    }
  };

  const handleSpeak = async (msg: AIMessage) => {
    if (speakingMsgId === msg.id) {
      activeAudioRef.current?.pause();
      setSpeakingMsgId(null);
      return;
    }
    activeAudioRef.current?.pause();
    setTtsLoadingId(msg.id);
    setErrorMsg('');
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: msg.text.replace(/[*_`#]/g, ''),
          voiceName: preferences.aiVoiceName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'TTS failed');
      const audio = new Audio(`data:${data.mimeType};base64,${data.audioBase64}`);
      activeAudioRef.current = audio;
      setSpeakingMsgId(msg.id);
      audio.onended = () => setSpeakingMsgId(null);
      await audio.play();
    } catch (err) {
      setSpeakingMsgId(null);
      setErrorMsg(err instanceof Error ? err.message : 'TTS playback failed.');
    } finally {
      setTtsLoadingId(null);
    }
  };

  const requestCompletion = async (
    historyToSubmit: AIMessage[],
    pendingAttachments: PendingAttachment[] = []
  ) => {
    if (!activeConv) return;
    setLoading(true);
    setErrorMsg('');

    const replyId = `msg-${Date.now() + 1}`;
    let streamText = '';
    let addedPlaceholder = false;

    const upsertStreamingReply = (reply: AIMessage) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConv.id
            ? { ...c, updatedAt: Date.now(), messages: [...historyToSubmit, reply] }
            : c
        )
      );
    };

    try {
      let latLng: { latitude: number; longitude: number } | undefined;
      if (useMaps && navigator.geolocation) {
        latLng = await new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) =>
              resolve({
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
              }),
            () => resolve(undefined),
            { timeout: 2200 }
          );
        });
      }

      const res = await fetch('/api/ai/chat-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyToSubmit.map((m) => ({ role: m.role, text: m.text })),
          model: preferences.aiDefaultModel,
          useSearch: useMaps ? false : useSearch,
          useMaps,
          latLng,
          thinkingLevel,
          responseStyle,
          enableOsActions: true,
          systemInstruction: preferences.aiSystemPersona,
          attachments: pendingAttachments,
        }),
      });

      if (!res.ok || !res.body) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error((errJson as { error?: string }).error || 'POLAR AI request failed.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });
        const events = sseBuffer.split('\n\n');
        sseBuffer = events.pop() || '';

        for (const evt of events) {
          const line = evt
            .split('\n')
            .find((l) => l.startsWith('data: '));
          if (!line) continue;
          const payloadJson = JSON.parse(line.slice(6)) as {
            type: 'delta' | 'done' | 'error';
            text?: string;
            model?: string;
            webSources?: Array<{ title: string; uri: string }>;
            mapPlaces?: Array<{ title: string; uri: string; snippets: string[] }>;
            actions?: Array<{ name: string; args: Record<string, unknown> }>;
            searchedWeb?: boolean;
            error?: string;
          };

          if (payloadJson.type === 'delta' && payloadJson.text) {
            streamText += payloadJson.text;
            addedPlaceholder = true;
            upsertStreamingReply({
              id: replyId,
              role: 'model',
              text: streamText,
              timestamp: Date.now(),
              model: preferences.aiDefaultModel,
              searchedWeb: useSearch && !useMaps,
            });
          } else if (payloadJson.type === 'done') {
            const executedActions = Array.isArray(payloadJson.actions)
              ? executeOsActions(payloadJson.actions)
              : [];
            upsertStreamingReply({
              id: replyId,
              role: 'model',
              text: payloadJson.text || streamText || 'No response received.',
              timestamp: Date.now(),
              model: payloadJson.model,
              webSources: payloadJson.webSources || [],
              mapPlaces: payloadJson.mapPlaces || [],
              actions: executedActions,
              searchedWeb: Boolean(payloadJson.searchedWeb),
            });
            addedPlaceholder = true;
          } else if (payloadJson.type === 'error') {
            throw new Error(payloadJson.error || 'POLAR AI stream failed.');
          }
        }
      }

      if (!addedPlaceholder) {
        throw new Error('No response received from POLAR AI.');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Connection error: ${err.message}`
          : 'Connection error: Unable to reach POLAR AI service.'
      );
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async (e?: React.FormEvent, overridePrompt?: string) => {
    e?.preventDefault();
    const prompt = (overridePrompt ?? input).trim();
    if ((!prompt && attachments.length === 0) || loading || !activeConv) return;

    const userMsg: AIMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      text: prompt || `Analyze attached file(s): ${attachments.map((a) => a.name).join(', ')}`,
      timestamp: Date.now(),
      attachmentNames: attachments.map((a) => a.name),
    };

    const currentAttachments = [...attachments];
    if (!overridePrompt) setInput('');
    setAttachments([]);

    const updatedMessages = [...activeConv.messages, userMsg];
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConv.id
          ? {
              ...c,
              title:
                c.title === 'New Conversation' || c.title === 'Welcome to POLAR AI'
                  ? userMsg.text.slice(0, 34)
                  : c.title,
              updatedAt: Date.now(),
              messages: updatedMessages,
            }
          : c
      )
    );

    await requestCompletion(updatedMessages, currentAttachments);
  };

  const regenerateFrom = async (modelMsgId: string) => {
    if (loading || !activeConv) return;
    const idx = activeConv.messages.findIndex((m) => m.id === modelMsgId);
    if (idx <= 0) return;
    const truncated = activeConv.messages.slice(0, idx);
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConv.id ? { ...c, messages: truncated, updatedAt: Date.now() } : c
      )
    );
    await requestCompletion(truncated);
  };

  return (
    <div className="h-full flex relative bg-white/60 dark:bg-slate-950/60">
      {/* Desktop & Optional Mobile History Sidebar */}
      <aside
        className={`${
          mobileHistoryOpen
            ? 'flex absolute inset-y-0 left-0 z-20 w-64 shadow-2xl'
            : 'hidden'
        } sm:static sm:flex w-60 flex-col border-r border-slate-200/80 dark:border-slate-800 bg-slate-100/95 sm:bg-slate-100/60 dark:bg-slate-900/95 sm:dark:bg-slate-900/50 p-3 backdrop-blur-xl`}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <button
            type="button"
            onClick={startNewConversation}
            className="flex-1 py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Chat</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileHistoryOpen(false)}
            className="sm:hidden p-2 rounded-xl bg-white dark:bg-slate-800 text-slate-500 cursor-pointer"
            aria-label="Close history"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1">
          {conversations.map((conv) => (
            <div
              key={conv.id}
              className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs cursor-pointer transition-colors ${
                conv.id === activeConv?.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm font-medium'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-slate-800/60'
              }`}
              onClick={() => {
                setActiveConvId(conv.id);
                setMobileHistoryOpen(false);
              }}
            >
              <span className="truncate flex-1">{conv.title}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteConversation(conv.id);
                }}
                className="opacity-70 sm:opacity-0 group-hover:opacity-100 p-1 hover:text-rose-500 transition-opacity cursor-pointer"
                aria-label="Delete conversation"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setShowPrefs((v) => !v);
            setMobileHistoryOpen(false);
          }}
          className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 cursor-pointer"
        >
          <Settings2 className="w-4 h-4" />
          <span>AI Preferences</span>
        </button>
      </aside>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Intelligence Mode Switcher + Chat Controls */}
        <div className="px-3 sm:px-4 py-2 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-white/60 dark:bg-slate-900/50">
          <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 overflow-x-auto">
            <button
              type="button"
              onClick={() => setAiMode('chat')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                aiMode === 'chat'
                  ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Chat</span>
            </button>
            <button
              type="button"
              onClick={() => setAiMode('voice')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                aiMode === 'voice'
                  ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Live Voice</span>
            </button>
            <button
              type="button"
              onClick={() => setAiMode('translate')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                aiMode === 'translate'
                  ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Languages className="w-3.5 h-3.5" />
              <span>Live Translate</span>
            </button>
            <button
              type="button"
              onClick={() => setAiMode('research')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                aiMode === 'research'
                  ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Deep Research</span>
            </button>
          </div>

          {aiMode === 'chat' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMobileHistoryOpen(true)}
                className="sm:hidden p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer"
                title="Chat History"
              >
                <History className="w-4 h-4" />
              </button>
              <select
                value={preferences.aiDefaultModel}
                onChange={(e) =>
                  updatePreferences({
                    aiDefaultModel: e.target.value as typeof preferences.aiDefaultModel,
                  })
                }
                className="text-xs font-medium bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 focus:outline-none max-w-[140px] sm:max-w-none"
              >
                <option value="gemini-4-hydrogen">Gemini 4 Hydrogen</option>
                <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite</option>
                <option value="gemini-4-neon">Gemini 4 Neon (Paid Key)</option>
                <option value="gemini-4-carbon">Gemini 4 Carbon (Paid Key)</option>
              </select>

              <select
                value={thinkingLevel}
                onChange={(e) => setThinkingLevel(e.target.value as 'LOW' | 'MEDIUM' | 'HIGH')}
                className="text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 focus:outline-none"
                title="Response Speed & Reasoning"
              >
                <option value="LOW">Fast</option>
                <option value="MEDIUM">Standard</option>
                <option value="HIGH">Deep</option>
              </select>

              <select
                value={responseStyle}
                onChange={(e) => setResponseStyle(e.target.value as typeof responseStyle)}
                className="hidden md:block text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 focus:outline-none"
                title="Explanation Language Level"
              >
                <option value="simple">Simple</option>
                <option value="balanced">Balanced</option>
                <option value="advanced">Advanced</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  setUseSearch((v) => !v);
                  if (!useSearch) setUseMaps(false);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border cursor-pointer transition-colors ${
                  useSearch && !useMaps
                    ? 'bg-sky-500/15 border-sky-400 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
                title="Toggle live Google Search grounding"
              >
                <Globe className="w-3.5 h-3.5" />
                <span className="hidden xs:inline">Web Search</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setUseMaps((v) => !v);
                  if (!useMaps) setUseSearch(false);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border cursor-pointer transition-colors ${
                  useMaps
                    ? 'bg-sky-500/15 border-sky-400 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
                title="Toggle Google Maps grounding"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Maps</span>
              </button>
            </div>
          )}
        </div>

        {/* AI Preferences Panel */}
        {showPrefs && (
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-sky-50/70 dark:bg-slate-900/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">POLAR AI Preferences</span>
              <button
                type="button"
                onClick={() => setShowPrefs(false)}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Done
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  TTS Narration Voice
                </label>
                <select
                  value={preferences.aiVoiceName}
                  onChange={(e) =>
                    updatePreferences({
                      aiVoiceName: e.target.value as typeof preferences.aiVoiceName,
                    })
                  }
                  className="w-full text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5"
                >
                  <option value="Kore">Kore (Clear & Calm)</option>
                  <option value="Puck">Puck (Bright)</option>
                  <option value="Charon">Charon (Deep)</option>
                  <option value="Fenrir">Fenrir (Crisp)</option>
                  <option value="Zephyr">Zephyr (Warm)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Assistant Persona
                </label>
                <input
                  type="text"
                  value={preferences.aiSystemPersona}
                  onChange={(e) => updatePreferences({ aiSystemPersona: e.target.value })}
                  className="w-full text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5"
                />
              </div>
            </div>
          </div>
        )}

        {aiMode === 'voice' ? (
          <PolarLiveVoicePanel />
        ) : aiMode === 'translate' ? (
          <PolarLiveTranslatePanel />
        ) : aiMode === 'research' ? (
          <PolarDeepResearchPanel />
        ) : (
        <>
        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {activeConv?.messages.map((msg, msgIndex) => {
            const precedingUserMsg =
              msg.role === 'model' && msgIndex > 0
                ? activeConv.messages[msgIndex - 1]?.role === 'user'
                  ? activeConv.messages[msgIndex - 1]?.text
                  : undefined
                : undefined;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm ${
                    msg.role === 'user'
                      ? 'bg-sky-500 text-white shadow-sm whitespace-pre-wrap leading-relaxed'
                      : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-100 shadow-sm'
                  }`}
                >
                  {msg.attachmentNames && msg.attachmentNames.length > 0 && (
                    <div className="text-[11px] opacity-85 mb-1.5 font-mono">
                      Attached: {msg.attachmentNames.join(', ')}
                    </div>
                  )}

                  {msg.role === 'model' && msg.searchedWeb && (
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 mb-2 rounded-md bg-sky-500/12 text-sky-700 dark:text-sky-300 text-[10px] font-semibold">
                      <Globe className="w-3 h-3" />
                      <span>AI Explanation · Grounded via Google Search</span>
                    </div>
                  )}

                  {msg.role === 'user' ? (
                    <div>{msg.text}</div>
                  ) : (
                    <SimpleMarkdown content={msg.text} />
                  )}

                  {/* OS Actions Executed */}
                  {msg.actions && msg.actions.length > 0 && (
                    <div className="mt-3 pt-2 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap gap-1.5">
                      {msg.actions.map((act, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/12 border border-sky-400/30 text-[11px] font-medium text-sky-700 dark:text-sky-300"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>{act.label}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Distinct Google Search Results Section */}
                  {msg.webSources && msg.webSources.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-sky-500" />
                          <span>Google Search Results ({msg.webSources.length})</span>
                        </span>
                        {precedingUserMsg && (
                          <button
                            type="button"
                            onClick={() => openApp('browser', { initialQuery: precedingUserMsg })}
                            className="text-sky-600 dark:text-sky-300 hover:underline cursor-pointer"
                          >
                            Open Search in POLAR Browser
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 gap-1.5">
                        {msg.webSources.slice(0, 5).map((s, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700 text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => openApp('browser', { initialUrl: s.uri })}
                              className="truncate text-left font-medium text-sky-600 dark:text-sky-300 hover:underline cursor-pointer flex-1"
                              title="Open inside POLAR Browser"
                            >
                              {idx + 1}. {s.title}
                            </button>
                            <a
                              href={s.uri}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1 text-slate-400 hover:text-sky-500 shrink-0"
                              title="Open External Link"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Grounded Google Maps Places */}
                  {msg.mapPlaces && msg.mapPlaces.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <span>Google Maps Places</span>
                        <button
                          type="button"
                          onClick={() =>
                            openApp('maps', {
                              initialQuery: msg.mapPlaces?.[0]?.title || precedingUserMsg || '',
                            })
                          }
                          className="text-sky-600 dark:text-sky-300 hover:underline cursor-pointer"
                        >
                          Open in POLAR Maps
                        </button>
                      </div>
                      {msg.mapPlaces.map((p, idx) => (
                        <div key={idx} className="text-xs">
                          <a
                            href={p.uri}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-sky-600 dark:text-sky-300 hover:underline"
                          >
                            <MapPin className="w-3 h-3" />
                            <span>{p.title}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          {p.snippets[0] && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              "{p.snippets[0]}"
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {msg.role === 'model' && (
                  <div className="flex flex-wrap items-center gap-3 mt-1 px-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{msg.model || 'gemini-4-hydrogen'}</span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(msg)}
                      className="inline-flex items-center gap-1 hover:text-sky-600 dark:hover:text-sky-300 cursor-pointer"
                    >
                      {copiedMsgId === msg.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-500" />
                          <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                    {msgIndex > 0 && (
                      <button
                        type="button"
                        onClick={() => regenerateFrom(msg.id)}
                        disabled={loading}
                        className="inline-flex items-center gap-1 hover:text-sky-600 dark:hover:text-sky-300 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Regenerate</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSpeak(msg)}
                      disabled={ttsLoadingId === msg.id}
                      className="inline-flex items-center gap-1 hover:text-sky-600 dark:hover:text-sky-300 cursor-pointer disabled:opacity-50"
                    >
                      {ttsLoadingId === msg.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Volume2 className="w-3 h-3" />
                      )}
                      <span>
                        {ttsLoadingId === msg.id
                          ? 'Loading Voice...'
                          : speakingMsgId === msg.id
                          ? 'Stop'
                          : 'Read Aloud'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {activeConv && activeConv.messages.length <= 1 && !loading && (
            <div className="flex flex-wrap gap-2 pt-2">
              {STARTER_PROMPTS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => sendMessage(undefined, sp)}
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-400 text-xs text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
                >
                  {sp}
                </button>
              ))}
            </div>
          )}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-2">
              <div className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-bounce" />
                <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-bounce [animation-delay:120ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-bounce [animation-delay:240ms]" />
              </div>
              <span>
                {useSearch && !useMaps
                  ? 'Searching Google & reasoning...'
                  : 'POLAR AI is thinking...'}
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-300 flex items-center justify-between gap-2">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg('')}
                className="p-1 hover:bg-rose-500/15 rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Attachments Preview */}
        {attachments.length > 0 && (
          <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2 bg-slate-100/60 dark:bg-slate-900/60">
            {attachments.map((att, i) => (
              <div
                key={i}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              >
                <span className="truncate max-w-[160px]">{att.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                  className="text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => sendMessage(e)}
          className="p-3 border-t border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 flex items-center gap-2"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.xlsx,.pptx,.txt,.md,image/*"
            onChange={handleFilePick}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
            title="Attach PDF, Word, Excel, PowerPoint, or Image"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleVoiceInput}
            className={`p-2 rounded-xl cursor-pointer transition-colors ${
              listening
                ? 'bg-rose-500 text-white'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
            title="Voice Input"
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask POLAR AI, search Google, or control POLAR OS..."
            className="flex-1 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />

          <button
            type="submit"
            disabled={loading || (!input.trim() && attachments.length === 0)}
            className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
        </>
        )}
      </div>
    </div>
  );
};
