import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Eye,
  FileDown,
  Loader2,
  Mail,
  PanelLeft,
  Pin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { NoteItem } from '../types/os';
import { SimpleMarkdown } from '../components/SimpleMarkdown';

export const PolarNotesApp: React.FC<{ payload?: Record<string, unknown> }> = ({ payload }) => {
  const { notes, saveNote, deleteNote, createFile, preferences, pushNotification, openApp } = useOS();
  const [selectedId, setSelectedId] = useState<string>(notes[0]?.id || '');
  const [search, setSearch] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const [mobileListOpen, setMobileListOpen] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [ttsLoading, setTtsLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const filteredNotes = [...notes]
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updatedAt - a.updatedAt)
    .filter(
      (n) =>
        !search.trim() ||
        n.title.toLowerCase().includes(search.toLowerCase()) ||
        n.content.toLowerCase().includes(search.toLowerCase())
    );

  const activeNote = notes.find((n) => n.id === selectedId) || filteredNotes[0];

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  useEffect(() => {
    if (payload?.createNew) {
      handleNewNote();
    } else if (typeof payload?.noteId === 'string') {
      setSelectedId(payload.noteId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload?.createNew, payload?.noteId, payload?._ts]);

  const handleNewNote = () => {
    const note: NoteItem = {
      id: `note-${Date.now()}`,
      title: 'Untitled Note',
      content: '',
      folder: 'Personal',
      updatedAt: Date.now(),
    };
    saveNote(note);
    setSelectedId(note.id);
    setPreviewMode(false);
  };

  const handleAiPolish = async (mode: 'summarize' | 'polish') => {
    if (!activeNote || !activeNote.content.trim() || aiBusy) return;
    setAiBusy(true);
    setStatusMsg('');
    try {
      const prompt =
        mode === 'summarize'
          ? `Summarize this note concisely with key bullet points:\n\n${activeNote.content}`
          : `Improve clarity, structure, and grammar of this note while preserving its meaning:\n\n${activeNote.content}`;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-3.1-flash-lite',
          messages: [{ role: 'user', text: prompt }],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI assist failed.');
      saveNote({
        ...activeNote,
        content:
          mode === 'summarize'
            ? `${activeNote.content}\n\n---\n### AI Summary\n${data.text}`
            : data.text,
        updatedAt: Date.now(),
      });
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'AI assist failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleReadAloud = async () => {
    if (speaking) {
      audioRef.current?.pause();
      setSpeaking(false);
      return;
    }
    if (!activeNote || !activeNote.content.trim() || ttsLoading) return;
    setTtsLoading(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `${activeNote.title}. ${activeNote.content}`,
          voiceName: preferences.aiVoiceName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'TTS failed.');
      const audio = new Audio(`data:${data.mimeType};base64,${data.audioBase64}`);
      audioRef.current = audio;
      setSpeaking(true);
      audio.onended = () => setSpeaking(false);
      await audio.play();
    } catch (err) {
      setSpeaking(false);
      setStatusMsg(err instanceof Error ? err.message : 'TTS failed.');
    } finally {
      setTtsLoading(false);
    }
  };

  const exportToFiles = () => {
    if (!activeNote) return;
    createFile(
      'documents',
      `${activeNote.title.replace(/[/\\]/g, '-')}.md`,
      `# ${activeNote.title}\n\n${activeNote.content}`,
      'text/markdown'
    );
    pushNotification('files', 'Note Exported', `"${activeNote.title}" saved to Documents.`);
    setStatusMsg('Saved to Polar HD / Documents.');
  };

  const downloadNote = () => {
    if (!activeNote) return;
    const blob = new Blob([`# ${activeNote.title}\n\n${activeNote.content}`], {
      type: 'text/markdown',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${activeNote.title || 'note'}.md`;
    a.click();
  };

  const words = activeNote?.content.trim() ? activeNote.content.trim().split(/\s+/).length : 0;

  return (
    <div className="h-full flex relative bg-white/75 dark:bg-slate-950/75">
      <aside
        className={`${
          mobileListOpen ? 'flex absolute inset-y-0 left-0 z-20 w-56 shadow-2xl' : 'hidden'
        } sm:static sm:flex sm:w-56 md:w-60 border-r border-slate-200 dark:border-slate-800 bg-slate-100/95 sm:bg-slate-100/60 dark:bg-slate-900/95 sm:dark:bg-slate-900/50 p-3 flex-col backdrop-blur-xl`}
      >
        <button
          type="button"
          onClick={() => {
            handleNewNote();
            setMobileListOpen(false);
          }}
          className="w-full py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 mb-2.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Note</span>
        </button>

        <div className="relative mb-2.5">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter notes..."
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 text-xs focus:outline-none"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-1">
          {filteredNotes.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                setSelectedId(n.id);
                setMobileListOpen(false);
              }}
              className={`w-full p-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                n.id === activeNote?.id
                  ? 'bg-white dark:bg-slate-800 shadow-sm'
                  : 'hover:bg-white/60 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <div className="text-xs font-semibold truncate">{n.title || 'Untitled'}</div>
                {n.pinned && <Pin className="w-3 h-3 text-sky-500 shrink-0" />}
              </div>
              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                {n.content || 'Empty note'}
              </div>
            </button>
          ))}
        </div>
      </aside>

      {activeNote ? (
        <div className="flex-1 flex flex-col min-w-0">
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMobileListOpen((v) => !v)}
                className="sm:hidden p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 cursor-pointer"
                title="Notes List"
              >
                <PanelLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleAiPolish('summarize')}
                disabled={aiBusy}
                className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-medium flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{aiBusy ? 'Working...' : 'Summarize'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleAiPolish('polish')}
                disabled={aiBusy}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                Polish
              </button>
              <button
                type="button"
                onClick={() =>
                  openApp('ai', {
                    initialPrompt: `Help me expand or brainstorm on this note titled "${activeNote.title}":\n\n${activeNote.content}`,
                  })
                }
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium cursor-pointer"
              >
                Ask AI
              </button>
              <button
                type="button"
                onClick={handleReadAloud}
                disabled={ttsLoading}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {ttsLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-500" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-sky-500" />
                )}
                <span>{ttsLoading ? 'Loading...' : speaking ? 'Stop' : 'Read'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode((p) => !p)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 cursor-pointer ${
                  previewMode
                    ? 'bg-sky-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-800'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{previewMode ? 'Edit' : 'Preview'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  openApp('mail', {
                    subject: activeNote.title || 'Shared Note',
                    body: activeNote.content,
                  })
                }
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                title="Send via POLAR Mail"
              >
                <Mail className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  saveNote({ ...activeNote, pinned: !activeNote.pinned, updatedAt: Date.now() })
                }
                className={`p-1.5 rounded-lg cursor-pointer ${
                  activeNote.pinned ? 'text-sky-500 bg-sky-500/10' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="Pin Note"
              >
                <Pin className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={exportToFiles}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                title="Save to POLAR Files"
              >
                <FileDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={downloadNote}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                title="Download .md"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => deleteNote(activeNote.id)}
                className="p-1.5 rounded-lg hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 cursor-pointer"
                title="Delete Note"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {statusMsg && (
            <div className="px-4 py-1.5 text-xs text-sky-600 dark:text-sky-300 bg-sky-500/10">
              {statusMsg}
            </div>
          )}

          <div className="flex-1 flex flex-col p-5 overflow-y-auto">
            <input
              type="text"
              value={activeNote.title}
              onChange={(e) =>
                saveNote({ ...activeNote, title: e.target.value, updatedAt: Date.now() })
              }
              className="font-display text-xl font-bold bg-transparent focus:outline-none mb-3"
              placeholder="Note Title"
            />
            {previewMode ? (
              <SimpleMarkdown content={activeNote.content || '*Nothing written yet.*'} />
            ) : (
              <textarea
                value={activeNote.content}
                onChange={(e) =>
                  saveNote({ ...activeNote, content: e.target.value, updatedAt: Date.now() })
                }
                className="flex-1 bg-transparent resize-none text-sm leading-relaxed focus:outline-none"
                placeholder="Start typing your thoughts (Markdown supported)..."
              />
            )}
          </div>

          <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-400 flex items-center justify-between tabular-nums">
            <span>
              {words} words · {activeNote.content.length} chars
            </span>
            <span>Saved locally</span>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
          Select or create a note.
        </div>
      )}
    </div>
  );
};
