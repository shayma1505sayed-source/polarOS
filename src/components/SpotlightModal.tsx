import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  BookOpen,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Languages,
  Mail,
  MapPin,
  Mic,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { AppIcon } from './AppIcon';

interface SemanticHit {
  id: string;
  title: string;
  type: string;
  score: number;
}

export const SpotlightModal: React.FC = () => {
  const {
    spotlightOpen,
    setSpotlightOpen,
    apps,
    files,
    notes,
    mails,
    photos,
    openApp,
  } = useOS();

  const [query, setQuery] = useState('');
  const [semanticHits, setSemanticHits] = useState<SemanticHit[]>([]);
  const [semanticLoading, setSemanticLoading] = useState(false);
  const [semanticError, setSemanticError] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotlightOpen((v) => !v);
      } else if (e.key === 'Escape' && spotlightOpen) {
        setSpotlightOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setSpotlightOpen, spotlightOpen]);

  if (!spotlightOpen) return null;

  const q = query.trim().toLowerCase();

  const matchedApps = apps
    .filter((a) => a.installed)
    .filter(
      (a) =>
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
    )
    .slice(0, 6);

  const matchedFiles = files
    .filter((f) => f.type === 'file')
    .filter(
      (f) =>
        q &&
        (f.name.toLowerCase().includes(q) ||
          (f.content && !f.content.startsWith('data:') && f.content.toLowerCase().includes(q)))
    )
    .slice(0, 5);

  const matchedNotes = notes
    .filter(
      (n) =>
        q &&
        (n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q))
    )
    .slice(0, 5);

  const matchedMails = mails
    .filter(
      (m) =>
        q &&
        (m.subject.toLowerCase().includes(q) ||
          m.from.toLowerCase().includes(q) ||
          m.body.toLowerCase().includes(q))
    )
    .slice(0, 4);

  const runSmartSemanticSearch = async () => {
    if (!query.trim()) return;
    setSemanticLoading(true);
    setSemanticError('');
    try {
      const items = [
        ...files
          .filter((f) => f.type === 'file' && f.content && !f.content.startsWith('data:'))
          .map((f) => ({
            id: f.id,
            title: f.name,
            text: f.content || f.name,
            type: 'file',
          })),
        ...notes.map((n) => ({
          id: n.id,
          title: n.title,
          text: n.content,
          type: 'note',
        })),
        ...mails.slice(0, 6).map((m) => ({
          id: m.id,
          title: m.subject,
          text: `${m.from}: ${m.subject}\n${m.body}`,
          type: 'mail',
        })),
        ...photos.slice(0, 5).map((p) => {
          const isDataUrl = p.src.startsWith('data:image/');
          const commaIdx = isDataUrl ? p.src.indexOf(',') : -1;
          const mimeMatch = isDataUrl ? p.src.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/) : null;
          return {
            id: p.id,
            title: p.title,
            text: `${p.title} (${p.source} photo ${p.resolution || ''})`,
            type: 'photo',
            ...(isDataUrl && commaIdx > 0 && mimeMatch
              ? {
                  imageBase64: p.src.slice(commaIdx + 1),
                  imageMimeType: mimeMatch[1],
                }
              : {}),
          };
        }),
      ];

      const res = await fetch('/api/ai/embed-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: query.trim(), items }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Semantic search failed.');
      setSemanticHits(data.results || []);
    } catch (err) {
      setSemanticError(err instanceof Error ? err.message : 'Semantic search failed.');
    } finally {
      setSemanticLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4">
      <div
        className="fixed inset-0 bg-slate-950/35 backdrop-blur-sm"
        onClick={() => setSpotlightOpen(false)}
      />
      <motion.div
        initial={{ opacity: 0, y: -12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-xl rounded-3xl bg-white/92 dark:bg-slate-900/95 backdrop-blur-2xl border border-white/60 dark:border-slate-700 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200/80 dark:border-slate-800">
          <Search className="w-5 h-5 text-sky-500 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSemanticHits([]);
              setSemanticError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim()) {
                void runSmartSemanticSearch();
              }
            }}
            placeholder="Search apps, files, notes, mail, photos, or places..."
            className="flex-1 bg-transparent text-sm sm:text-base focus:outline-none placeholder:text-slate-400"
            autoFocus
          />
          {query.trim() && (
            <button
              type="button"
              onClick={() => void runSmartSemanticSearch()}
              disabled={semanticLoading}
              className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-medium flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{semanticLoading ? 'Matching...' : 'Smart Match'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSpotlightOpen(false)}
            className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {semanticError && (
            <div className="text-xs text-rose-600 dark:text-rose-400 px-3 py-2 rounded-xl bg-rose-500/10">
              {semanticError}
            </div>
          )}

          {semanticHits.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-xs font-semibold text-sky-600 dark:text-sky-300">
                Smart Search &amp; Match (Gemini Embedding 2)
              </div>
              <div className="space-y-1">
                {semanticHits.slice(0, 5).map((hit) => (
                  <button
                    key={`${hit.type}-${hit.id}`}
                    type="button"
                    onClick={() => {
                      if (hit.type === 'note') openApp('notes', { noteId: hit.id });
                      else if (hit.type === 'mail') openApp('mail', { mailId: hit.id });
                      else if (hit.type === 'photo') openApp('gallery', { photoId: hit.id });
                      else openApp('files', { fileId: hit.id });
                    }}
                    className="w-full px-3 py-2 rounded-xl hover:bg-sky-500/10 flex items-center justify-between text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {hit.type === 'note' ? (
                        <FileText className="w-4 h-4 text-amber-500 shrink-0" />
                      ) : hit.type === 'mail' ? (
                        <Mail className="w-4 h-4 text-indigo-500 shrink-0" />
                      ) : hit.type === 'photo' ? (
                        <ImageIcon className="w-4 h-4 text-cyan-500 shrink-0" />
                      ) : (
                        <FolderOpen className="w-4 h-4 text-sky-500 shrink-0" />
                      )}
                      <span className="text-sm font-medium truncate">{hit.title}</span>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      {Math.round(hit.score * 100)}% match
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quick AI & Intelligence Mode Launchers */}
          {!q && (
            <div>
              <div className="px-2 pb-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Intelligence Quick Actions
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => openApp('ai', { initialMode: 'voice' })}
                  className="px-3 py-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 hover:bg-sky-500/15 flex items-center gap-2 text-xs font-medium cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                  <span className="truncate">Live Voice</span>
                </button>
                <button
                  type="button"
                  onClick={() => openApp('ai', { initialMode: 'translate' })}
                  className="px-3 py-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 hover:bg-sky-500/15 flex items-center gap-2 text-xs font-medium cursor-pointer"
                >
                  <Languages className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                  <span className="truncate">Translate</span>
                </button>
                <button
                  type="button"
                  onClick={() => openApp('ai', { initialMode: 'research' })}
                  className="px-3 py-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 hover:bg-sky-500/15 flex items-center gap-2 text-xs font-medium cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                  <span className="truncate">Research</span>
                </button>
                <button
                  type="button"
                  onClick={() => openApp('maps')}
                  className="px-3 py-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 hover:bg-sky-500/15 flex items-center gap-2 text-xs font-medium cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                  <span className="truncate">POLAR Maps</span>
                </button>
              </div>
            </div>
          )}

          {matchedApps.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Applications
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {matchedApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => openApp(app.id)}
                    className="px-3 py-2 rounded-xl hover:bg-sky-500/10 flex items-center gap-3 text-left cursor-pointer"
                  >
                    <AppIcon appId={app.id} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{app.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {app.category}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedNotes.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Notes
              </div>
              <div className="space-y-1">
                {matchedNotes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => openApp('notes', { noteId: n.id })}
                    className="w-full px-3 py-2 rounded-xl hover:bg-sky-500/10 flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="text-xs font-medium truncate">{n.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedMails.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Mail
              </div>
              <div className="space-y-1">
                {matchedMails.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => openApp('mail', { mailId: m.id })}
                    className="w-full px-3 py-2 rounded-xl hover:bg-sky-500/10 flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <Mail className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span className="text-xs font-medium truncate">{m.subject}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedFiles.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Files
              </div>
              <div className="space-y-1">
                {matchedFiles.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => openApp('files', { fileId: f.id })}
                    className="w-full px-3 py-2 rounded-xl hover:bg-sky-500/10 flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <FolderOpen className="w-4 h-4 text-sky-500 shrink-0" />
                    <span className="text-xs font-medium truncate">{f.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {q && (
            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openApp('ai', { initialPrompt: query.trim() })}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-500/15 text-xs font-medium flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-500" />
                <span>Ask POLAR AI: "{query.trim()}"</span>
              </button>
              <button
                type="button"
                onClick={() => openApp('browser', { initialQuery: query.trim() })}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-500/15 text-xs font-medium cursor-pointer"
              >
                Search Web in POLAR Browser
              </button>
              <button
                type="button"
                onClick={() => openApp('maps', { initialQuery: query.trim() })}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-500/15 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-sky-500" />
                <span>Find in POLAR Maps</span>
              </button>
              <button
                type="button"
                onClick={() => openApp('ai', { initialMode: 'research' })}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-500/15 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-sky-500" />
                <span>Deep Research</span>
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
