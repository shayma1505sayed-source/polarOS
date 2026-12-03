import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ExternalLink,
  FileText,
  Globe,
  Home,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { SimpleMarkdown } from '../components/SimpleMarkdown';

interface BrowserTab {
  id: string;
  title: string;
  queryOrUrl: string;
  content: string;
  sources: Array<{ title: string; uri: string }>;
  loading: boolean;
  error?: string;
  history: string[];
  historyIndex: number;
  viewMode: 'ai' | 'iframe';
}

interface BookmarkItem {
  label: string;
  query: string;
}

const DEFAULT_BOOKMARKS: BookmarkItem[] = [
  { label: 'Arctic Science News', query: 'Latest arctic climate and polar research news' },
  { label: 'Google AI Updates', query: 'Google Gemini AI latest features and capabilities' },
  { label: 'Space Exploration', query: 'NASA and ESA space exploration mission updates' },
  { label: 'Wikipedia: Arctic', query: 'https://en.wikipedia.org/wiki/Arctic' },
];

function loadBookmarks(): BookmarkItem[] {
  try {
    const raw = localStorage.getItem('polar_os_browser_bookmarks');
    if (raw) return JSON.parse(raw) as BookmarkItem[];
  } catch {
    // ignore parse failure
  }
  return DEFAULT_BOOKMARKS;
}

export const PolarBrowserApp: React.FC<{ payload?: Record<string, unknown> }> = ({ payload }) => {
  const { saveNote, openApp, pushNotification } = useOS();

  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(loadBookmarks);
  const [tabs, setTabs] = useState<BrowserTab[]>([
    {
      id: 'tab-1',
      title: 'POLAR Start',
      queryOrUrl: '',
      content: '',
      sources: [],
      loading: false,
      history: [],
      historyIndex: -1,
      viewMode: 'ai',
    },
  ]);
  const [activeTabId, setActiveTabId] = useState('tab-1');
  const [address, setAddress] = useState('');
  const [homeQuery, setHomeQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  useEffect(() => {
    try {
      localStorage.setItem('polar_os_browser_bookmarks', JSON.stringify(bookmarks));
    } catch {
      // ignore storage errors
    }
  }, [bookmarks]);

  const navigate = async (rawInput: string, targetTabId = activeTab.id, pushHistory = true) => {
    const q = rawInput.trim();
    if (!q) return;

    setShowSuggestions(false);
    setAddress(q);
    const isUrl = /^https?:\/\//i.test(q);

    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== targetTabId) return t;
        const nextHistory = pushHistory
          ? [...t.history.slice(0, t.historyIndex + 1), q]
          : t.history;
        const nextIdx = pushHistory ? nextHistory.length - 1 : t.historyIndex;
        return {
          ...t,
          title: isUrl ? q.replace(/^https?:\/\//i, '').slice(0, 22) : q.slice(0, 22),
          queryOrUrl: q,
          loading: true,
          error: undefined,
          history: nextHistory,
          historyIndex: nextIdx,
          viewMode: 'ai',
        };
      })
    );

    try {
      const res = await fetch('/api/browser/explore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isUrl ? { url: q } : { query: q }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load page.');

      setTabs((prev) =>
        prev.map((t) =>
          t.id === targetTabId
            ? {
                ...t,
                title: isUrl ? new URL(q).hostname : q.slice(0, 22),
                content: data.content || '',
                sources: data.sources || [],
                loading: false,
              }
            : t
        )
      );
    } catch (err) {
      setTabs((prev) =>
        prev.map((t) =>
          t.id === targetTabId
            ? {
                ...t,
                loading: false,
                error: err instanceof Error ? err.message : 'Failed to browse.',
              }
            : t
        )
      );
    }
  };

  useEffect(() => {
    const target =
      typeof payload?.initialUrl === 'string' && payload.initialUrl.trim()
        ? payload.initialUrl
        : typeof payload?.initialQuery === 'string' && payload.initialQuery.trim()
        ? payload.initialQuery
        : null;
    if (target) {
      navigate(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload?.initialQuery, payload?.initialUrl, payload?._ts]);

  const goHome = () => {
    setAddress('');
    setHomeQuery('');
    setShowSuggestions(false);
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? {
              ...t,
              title: 'POLAR Start',
              queryOrUrl: '',
              content: '',
              sources: [],
              error: undefined,
              loading: false,
              viewMode: 'ai',
            }
          : t
      )
    );
  };

  const canBack = activeTab.historyIndex > 0;
  const canForward = activeTab.historyIndex < activeTab.history.length - 1;

  const goBack = () => {
    if (!canBack) return;
    const prevIdx = activeTab.historyIndex - 1;
    const target = activeTab.history[prevIdx];
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, historyIndex: prevIdx } : t))
    );
    navigate(target, activeTab.id, false);
  };

  const goForward = () => {
    if (!canForward) return;
    const nextIdx = activeTab.historyIndex + 1;
    const target = activeTab.history[nextIdx];
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, historyIndex: nextIdx } : t))
    );
    navigate(target, activeTab.id, false);
  };

  const addTab = () => {
    const id = `tab-${Date.now()}`;
    setTabs((prev) => [
      ...prev,
      {
        id,
        title: 'New Tab',
        queryOrUrl: '',
        content: '',
        sources: [],
        loading: false,
        history: [],
        historyIndex: -1,
        viewMode: 'ai',
      },
    ]);
    setActiveTabId(id);
    setAddress('');
  };

  const closeTab = (id: string) => {
    if (tabs.length === 1) {
      goHome();
      return;
    }
    const next = tabs.filter((t) => t.id !== id);
    setTabs(next);
    if (activeTabId === id) {
      setActiveTabId(next[0].id);
      setAddress(next[0].queryOrUrl);
    }
  };

  const isBookmarked =
    Boolean(activeTab.queryOrUrl) &&
    bookmarks.some((b) => b.query.toLowerCase() === activeTab.queryOrUrl.toLowerCase());

  const toggleBookmark = () => {
    const q = activeTab.queryOrUrl.trim();
    if (!q) return;
    if (isBookmarked) {
      setBookmarks((prev) => prev.filter((b) => b.query.toLowerCase() !== q.toLowerCase()));
    } else {
      const label = activeTab.title || q.slice(0, 24);
      setBookmarks((prev) => [{ label, query: q }, ...prev]);
      pushNotification('browser', 'Bookmark Saved', `Added "${label}" to POLAR Browser.`);
    }
  };

  const getSuggestions = (q: string): string[] => {
    const trimmed = q.trim();
    if (!trimmed) return [];
    const items = new Set<string>();
    for (const h of activeTab.history) {
      if (h.toLowerCase().includes(trimmed.toLowerCase()) && h !== trimmed) items.add(h);
    }
    for (const b of bookmarks) {
      if (
        b.label.toLowerCase().includes(trimmed.toLowerCase()) ||
        b.query.toLowerCase().includes(trimmed.toLowerCase())
      ) {
        items.add(b.query);
      }
    }
    if (!/^https?:\/\//i.test(trimmed)) {
      items.add(`${trimmed} latest updates`);
      items.add(`${trimmed} official website`);
      items.add(`${trimmed} overview`);
    }
    return Array.from(items).slice(0, 5);
  };

  const isCurrentUrl = /^https?:\/\//i.test(activeTab.queryOrUrl);
  const addressSuggestions = getSuggestions(address);
  const homeSuggestions = getSuggestions(homeQuery);

  return (
    <div className="h-full flex flex-col bg-white/75 dark:bg-slate-950/75">
      {/* Tab Strip */}
      <div className="flex items-center gap-1 px-2.5 pt-2 bg-slate-100/80 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            onClick={() => {
              setActiveTabId(tab.id);
              setAddress(tab.queryOrUrl);
            }}
            className={`group flex items-center gap-2 px-3 py-1.5 rounded-t-xl text-xs cursor-pointer max-w-[170px] shrink-0 transition-colors ${
              tab.id === activeTab.id
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-medium border-t border-x border-slate-200 dark:border-slate-800'
                : 'text-slate-500 hover:bg-white/50 dark:hover:bg-slate-800/50'
            }`}
          >
            <Globe className="w-3.5 h-3.5 text-sky-500 shrink-0" />
            <span className="truncate flex-1">{tab.title}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                closeTab(tab.id);
              }}
              className="opacity-60 hover:opacity-100 hover:text-rose-500 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addTab}
          className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 cursor-pointer shrink-0"
          title="New Tab"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Address & Navigation Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate(address);
        }}
        className="flex items-center gap-1.5 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 relative"
      >
        <button
          type="button"
          onClick={goBack}
          disabled={!canBack}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 disabled:opacity-35 cursor-pointer"
          title="Back"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={goForward}
          disabled={!canForward}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 disabled:opacity-35 cursor-pointer"
          title="Forward"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => activeTab.queryOrUrl && navigate(activeTab.queryOrUrl, activeTab.id, false)}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          title="Refresh"
        >
          <RotateCw className={`w-4 h-4 ${activeTab.loading ? 'animate-spin text-sky-500' : ''}`} />
        </button>
        <button
          type="button"
          onClick={goHome}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          title="Browser Home"
        >
          <Home className="w-4 h-4" />
        </button>

        <div className="flex-1 relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={address}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 160)}
            onChange={(e) => {
              setAddress(e.target.value);
              setShowSuggestions(true);
            }}
            placeholder="Search Google or enter https:// URL..."
            className="w-full pl-9 pr-9 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
          {activeTab.queryOrUrl && (
            <button
              type="button"
              onClick={toggleBookmark}
              className={`absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer ${
                isBookmarked ? 'text-amber-500' : 'text-slate-400 hover:text-sky-500'
              }`}
              title={isBookmarked ? 'Remove Bookmark' : 'Bookmark Page'}
            >
              <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-amber-500' : ''}`} />
            </button>
          )}

          {showSuggestions && addressSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
              {addressSuggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onMouseDown={() => navigate(s)}
                  className="w-full px-3 py-2 text-left text-xs hover:bg-sky-500/10 flex items-center gap-2 cursor-pointer"
                >
                  <Search className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="truncate">{s}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {isCurrentUrl && (
          <div className="hidden sm:flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px]">
            <button
              type="button"
              onClick={() =>
                setTabs((prev) =>
                  prev.map((t) => (t.id === activeTab.id ? { ...t, viewMode: 'ai' } : t))
                )
              }
              className={`px-2 py-1 rounded-md cursor-pointer ${
                activeTab.viewMode === 'ai' ? 'bg-white dark:bg-slate-700 font-medium shadow-sm' : ''
              }`}
            >
              Reader View
            </button>
            <button
              type="button"
              onClick={() =>
                setTabs((prev) =>
                  prev.map((t) => (t.id === activeTab.id ? { ...t, viewMode: 'iframe' } : t))
                )
              }
              className={`px-2 py-1 rounded-md cursor-pointer ${
                activeTab.viewMode === 'iframe'
                  ? 'bg-white dark:bg-slate-700 font-medium shadow-sm'
                  : ''
              }`}
            >
              Live Frame
            </button>
          </div>
        )}

        <button
          type="submit"
          className="px-3.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold cursor-pointer"
        >
          Search
        </button>
      </form>

      {/* Bookmarks Bar */}
      <div className="px-3 py-1.5 border-b border-slate-200/70 dark:border-slate-800/70 flex items-center gap-3 overflow-x-auto text-xs bg-slate-50/80 dark:bg-slate-900/50">
        <span className="flex items-center gap-1 text-slate-400 shrink-0">
          <Bookmark className="w-3 h-3" />
          Bookmarks:
        </span>
        {bookmarks.map((b) => (
          <button
            key={b.query}
            type="button"
            onClick={() => navigate(b.query)}
            className="text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {b.label}
          </button>
        ))}
      </div>

      {/* Viewport */}
      {isCurrentUrl && activeTab.viewMode === 'iframe' ? (
        <div className="flex-1 flex flex-col bg-white">
          <div className="px-3 py-1.5 bg-slate-100 text-[11px] text-slate-600 flex items-center justify-between border-b border-slate-200">
            <span>Note: Some websites restrict embedded frames. Switch to Reader View if blank.</span>
            <a
              href={activeTab.queryOrUrl}
              target="_blank"
              rel="noreferrer"
              className="text-sky-600 hover:underline flex items-center gap-1"
            >
              <span>Open Externally</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <iframe
            src={activeTab.queryOrUrl}
            title={activeTab.title}
            className="flex-1 w-full border-0"
          />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-5 sm:p-8">
          {activeTab.loading ? (
            <div className="max-w-2xl mx-auto py-16 text-center space-y-3">
              <Globe className="w-8 h-8 text-sky-500 mx-auto animate-pulse" />
              <p className="text-sm font-medium">Searching Google & loading results...</p>
            </div>
          ) : activeTab.error ? (
            <div className="max-w-2xl mx-auto rounded-2xl bg-rose-500/10 border border-rose-400/30 p-4 text-xs text-rose-600 dark:text-rose-300">
              {activeTab.error}
            </div>
          ) : !activeTab.content ? (
            <div className="max-w-2xl mx-auto py-6 text-center space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold mb-1">POLAR Browser</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Real Google Search grounding, AI overview, and in-browser website viewing
                </p>
              </div>

              {/* Homepage Google Search Box */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  navigate(homeQuery);
                }}
                className="relative max-w-xl mx-auto"
              >
                <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg">
                  <Search className="w-4 h-4 text-sky-500 ml-3 shrink-0" />
                  <input
                    type="text"
                    value={homeQuery}
                    onChange={(e) => setHomeQuery(e.target.value)}
                    placeholder="Search Google or enter https:// URL..."
                    className="flex-1 py-2 bg-transparent text-sm focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Google Search
                  </button>
                </div>

                {homeSuggestions.length > 0 && (
                  <div className="mt-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg text-left overflow-hidden">
                    {homeSuggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => navigate(s)}
                        className="w-full px-3.5 py-2 text-xs hover:bg-sky-500/10 flex items-center gap-2 cursor-pointer"
                      >
                        <Search className="w-3.5 h-3.5 text-slate-400" />
                        <span className="truncate">{s}</span>
                      </button>
                    ))}
                  </div>
                )}
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                {bookmarks.map((b) => (
                  <div
                    key={b.query}
                    className="group p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-400 transition-colors flex items-start justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => navigate(b.query)}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="text-sm font-semibold mb-1 truncate">{b.label}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                        {b.query}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBookmarks((prev) => prev.filter((item) => item.query !== b.query))
                      }
                      className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                      title="Remove Bookmark"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <article className="max-w-3xl mx-auto space-y-5">
              {/* Page Cross-App Action Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-400 truncate max-w-md">{activeTab.queryOrUrl}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const noteId = `note-web-${Date.now()}`;
                      saveNote({
                        id: noteId,
                        title: `Web: ${activeTab.title}`,
                        content: `Source: ${activeTab.queryOrUrl}\n\n${activeTab.content}`,
                        folder: 'Browser',
                        updatedAt: Date.now(),
                      });
                      openApp('notes', { noteId });
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-sky-500" />
                    <span>Save to Notes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openApp('ai', {
                        initialPrompt: `Help me explore "${activeTab.queryOrUrl}" deeper. Summarize key takeaways and ask follow-up questions.`,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Ask POLAR AI</span>
                  </button>
                  {isCurrentUrl && (
                    <a
                      href={activeTab.queryOrUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-sky-600 dark:text-sky-300 hover:underline inline-flex items-center gap-1"
                    >
                      <span>Visit Site</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>

              {/* Google Search Results Section (Distinct from AI Overview) */}
              {activeTab.sources.length > 0 && (
                <div className="rounded-2xl bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-4">
                  <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2.5 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-sky-500" />
                    <span>Google Search Results ({activeTab.sources.length})</span>
                  </h3>
                  <div className="space-y-2">
                    {activeTab.sources.map((s, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => navigate(s.uri)}
                          className="text-left flex-1 min-w-0 cursor-pointer group"
                        >
                          <div className="font-semibold text-sky-600 dark:text-sky-300 group-hover:underline truncate">
                            {idx + 1}. {s.title}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">{s.uri}</div>
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => navigate(s.uri)}
                            className="px-2 py-1 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 font-medium cursor-pointer"
                          >
                            Open
                          </button>
                          <a
                            href={s.uri}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 text-slate-400 hover:text-sky-500"
                            title="Open Externally"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* AI-Generated Overview */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm">
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 mb-3 rounded-md bg-sky-500/12 text-sky-700 dark:text-sky-300 text-[10px] font-semibold">
                  <Sparkles className="w-3 h-3" />
                  <span>{isCurrentUrl ? 'Page Summary (Reader View)' : 'AI Search Summary'}</span>
                </div>
                <SimpleMarkdown content={activeTab.content} />
              </div>
            </article>
          )}
        </div>
      )}
    </div>
  );
};
