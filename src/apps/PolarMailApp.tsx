import React, { useEffect, useState } from 'react';
import {
  FileText,
  Forward,
  Inbox,
  Loader2,
  Mail,
  PenSquare,
  Reply,
  Search,
  Send,
  Sparkles,
  Star,
  Trash2,
  X,
  ArrowLeft,
  ExternalLink,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { MailMessage } from '../types/os';

type FolderFilter = 'inbox' | 'starred' | 'sent' | 'drafts' | 'trash';

export const PolarMailApp: React.FC<{ payload?: Record<string, unknown> }> = ({ payload }) => {
  const {
    mails,
    activeProfile,
    sendMail,
    saveDraftMail,
    toggleMailStar,
    markMailRead,
    moveMailToTrash,
    deleteMailForever,
    saveNote,
    openApp,
    pushNotification,
  } = useOS();

  const [folder, setFolder] = useState<FolderFilter>('inbox');
  const [selectedId, setSelectedId] = useState<string | null>(mails.find((m) => m.folder === 'inbox')?.id || null);
  const [search, setSearch] = useState('');
  const [composing, setComposing] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [aiDrafting, setAiDrafting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Handle cross-app deep-links (e.g., from POLAR AI, POLAR Notes)
  useEffect(() => {
    if (
      typeof payload?.composeTo === 'string' ||
      typeof payload?.subject === 'string' ||
      typeof payload?.body === 'string'
    ) {
      setComposing(true);
      setComposeTo(typeof payload.composeTo === 'string' ? payload.composeTo : '');
      setComposeSubject(typeof payload.subject === 'string' ? payload.subject : '');
      setComposeBody(typeof payload.body === 'string' ? payload.body : '');
      setStatusMsg('');
      setErrorMsg('');
    }
  }, [payload?.composeTo, payload?.subject, payload?.body, payload?._ts]);

  const filteredMails = mails
    .filter((m) => {
      if (folder === 'starred') return m.starred && m.folder !== 'trash';
      return m.folder === folder;
    })
    .filter((m) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        m.subject.toLowerCase().includes(q) ||
        m.from.toLowerCase().includes(q) ||
        m.to.toLowerCase().includes(q) ||
        m.body.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.timestamp - a.timestamp);

  const selectedMail: MailMessage | undefined =
    mails.find((m) => m.id === selectedId) || filteredMails[0];

  const unreadInbox = mails.filter((m) => m.folder === 'inbox' && !m.read).length;
  const starredCount = mails.filter((m) => m.starred && m.folder !== 'trash').length;
  const draftsCount = mails.filter((m) => m.folder === 'drafts').length;
  const trashCount = mails.filter((m) => m.folder === 'trash').length;

  const senderEmail = activeProfile.email || `${activeProfile.name.toLowerCase().replace(/\s+/g, '.')}@polaros.dev`;

  const handleSelectMail = (mail: MailMessage) => {
    setSelectedId(mail.id);
    setComposing(false);
    if (!mail.read) {
      markMailRead(mail.id, true);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim() || !composeSubject.trim()) {
      setErrorMsg('Please enter both a recipient email and a subject.');
      return;
    }
    const created = sendMail({
      from: activeProfile.name,
      fromEmail: senderEmail,
      to: composeTo.trim(),
      subject: composeSubject.trim(),
      body: composeBody,
    });
    pushNotification('mail', 'Email Sent', `Sent "${created.subject}" to ${created.to}.`);
    setStatusMsg(`Message sent to ${created.to}.`);
    setComposing(false);
    setFolder('sent');
    setSelectedId(created.id);
    setErrorMsg('');
  };

  const handleSaveDraft = () => {
    const created = saveDraftMail({
      from: activeProfile.name,
      fromEmail: senderEmail,
      to: composeTo.trim() || 'undisclosed@polaros.dev',
      subject: composeSubject.trim() || '(No Subject)',
      body: composeBody,
    });
    setStatusMsg('Saved to Drafts.');
    setComposing(false);
    setFolder('drafts');
    setSelectedId(created.id);
  };

  const handleAiPolish = async () => {
    if (aiDrafting) return;
    if (!composeSubject.trim() && !composeBody.trim()) {
      setErrorMsg('Enter a brief topic or rough draft so POLAR AI can write or polish it.');
      return;
    }
    setAiDrafting(true);
    setErrorMsg('');
    try {
      const prompt = composeBody.trim()
        ? `Rewrite and polish this email professionally while keeping its core meaning. Output only the email body text.\n\nSubject: ${composeSubject}\nDraft:\n${composeBody}`
        : `Write a clear, concise, professional email body for the subject: "${composeSubject}". Output only the email body text.`;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-3.1-flash-lite',
          messages: [{ role: 'user', text: prompt }],
          useSearch: false,
          enableOsActions: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI drafting failed.');
      setComposeBody(data.text || composeBody);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach POLAR AI.');
    } finally {
      setAiDrafting(false);
    }
  };

  const renderBodyWithBrowserLinks = (body: string) => {
    const parts = body.split(/(https?:\/\/[^\s]+)/g);
    return parts.map((part, idx) => {
      if (/^https?:\/\/[^\s]+$/.test(part)) {
        return (
          <button
            key={idx}
            type="button"
            onClick={() => openApp('browser', { initialUrl: part })}
            className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-300 hover:underline font-medium cursor-pointer"
          >
            <span>{part}</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  const folders: Array<{ id: FolderFilter; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'inbox', label: 'Inbox', icon: <Inbox className="w-4 h-4" />, badge: unreadInbox },
    { id: 'starred', label: 'Starred', icon: <Star className="w-4 h-4" />, badge: starredCount },
    { id: 'sent', label: 'Sent', icon: <Send className="w-4 h-4" /> },
    { id: 'drafts', label: 'Drafts', icon: <FileText className="w-4 h-4" />, badge: draftsCount },
    { id: 'trash', label: 'Trash', icon: <Trash2 className="w-4 h-4" />, badge: trashCount },
  ];

  return (
    <div className="h-full flex flex-col sm:flex-row bg-white/75 dark:bg-slate-950/75">
      {/* Sidebar Folders (Desktop) */}
      <aside className="hidden md:flex w-48 flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/50 p-3">
        <button
          type="button"
          onClick={() => {
            setComposing(true);
            setComposeTo('');
            setComposeSubject('');
            setComposeBody('');
            setErrorMsg('');
          }}
          className="w-full py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 mb-3 shadow-sm cursor-pointer"
        >
          <PenSquare className="w-4 h-4" />
          <span>Compose</span>
        </button>

        <div className="space-y-1 flex-1">
          {folders.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFolder(f.id);
                setComposing(false);
              }}
              className={`w-full px-3 py-2 rounded-xl text-xs flex items-center justify-between cursor-pointer transition-colors ${
                folder === f.id && !composing
                  ? 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-300 font-semibold shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800/60'
              }`}
            >
              <span className="flex items-center gap-2">
                {f.icon}
                <span>{f.label}</span>
              </span>
              {f.badge ? (
                <span className="px-1.5 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-300 text-[10px] font-bold tabular-nums">
                  {f.badge}
                </span>
              ) : null}
            </button>
          ))}
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-400 truncate">
          {senderEmail}
        </div>
      </aside>

      {/* Message List Column */}
      <div
        className={`${
          composing || (selectedMail && 'hidden sm:flex') || 'flex'
        } sm:w-72 border-r border-slate-200 dark:border-slate-800 flex-col bg-white/40 dark:bg-slate-900/30`}
      >
        {/* Mobile Folder Tabs + Compose */}
        <div className="md:hidden px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto bg-slate-100/70 dark:bg-slate-900/60">
          <button
            type="button"
            onClick={() => {
              setComposing(true);
              setComposeTo('');
              setComposeSubject('');
              setComposeBody('');
            }}
            className="px-2.5 py-1.5 rounded-lg bg-sky-500 text-white text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <PenSquare className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
          {folders.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFolder(f.id);
                setSelectedId(null);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs shrink-0 cursor-pointer ${
                folder === f.id
                  ? 'bg-white dark:bg-slate-800 font-semibold text-sky-600 dark:text-sky-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {f.label}
              {f.badge ? ` (${f.badge})` : ''}
            </button>
          ))}
        </div>

        <div className="p-2.5 border-b border-slate-200 dark:border-slate-800">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${folder}...`}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-200/60 dark:divide-slate-800/60">
          {filteredMails.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handleSelectMail(m)}
              className={`w-full p-3 text-left transition-colors cursor-pointer ${
                selectedMail?.id === m.id && !composing
                  ? 'bg-sky-500/12 border-l-2 border-l-sky-500'
                  : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {!m.read && <span className="w-2 h-2 rounded-full bg-sky-500 shrink-0" />}
                  <span className={`text-xs truncate ${!m.read ? 'font-bold' : 'font-semibold'}`}>
                    {m.folder === 'sent' ? `To: ${m.to}` : m.from}
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                  {new Date(m.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                </span>
              </div>
              <div className="text-xs font-medium truncate mt-0.5">{m.subject}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {m.body}
              </div>
            </button>
          ))}
          {filteredMails.length === 0 && (
            <div className="py-12 text-center text-xs text-slate-400">
              No messages in {folder}.
            </div>
          )}
        </div>
      </div>

      {/* Right Reading / Compose Pane */}
      <div className="flex-1 flex flex-col min-w-0">
        {statusMsg && (
          <div className="px-4 py-1.5 bg-sky-500/12 border-b border-sky-400/20 text-xs text-sky-700 dark:text-sky-300 flex items-center justify-between">
            <span>{statusMsg}</span>
            <button type="button" onClick={() => setStatusMsg('')} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {composing ? (
          <form onSubmit={handleSend} className="flex-1 flex flex-col p-4 sm:p-5 space-y-3 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-sky-500" />
                <span className="text-sm font-semibold">New Message</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAiPolish}
                  disabled={aiDrafting}
                  className="px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {aiDrafting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{aiDrafting ? 'Writing...' : 'AI Draft / Polish'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setComposing(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  title="Close Composer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs text-rose-600 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            <input
              type="email"
              value={composeTo}
              onChange={(e) => setComposeTo(e.target.value)}
              placeholder="To (e.g., team@polaros.dev)"
              className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <input
              type="text"
              value={composeSubject}
              onChange={(e) => setComposeSubject(e.target.value)}
              placeholder="Subject"
              className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <textarea
              value={composeBody}
              onChange={(e) => setComposeBody(e.target.value)}
              placeholder="Write your email or enter a subject and click AI Draft / Polish..."
              className="flex-1 min-h-[180px] p-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-sky-400"
            />

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleSaveDraft}
                className="px-3.5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-medium cursor-pointer"
              >
                Save Draft
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Email</span>
              </button>
            </div>
          </form>
        ) : selectedMail ? (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Reader Action Toolbar */}
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-white/60 dark:bg-slate-900/50">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="sm:hidden p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 cursor-pointer"
                  title="Back to List"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setComposing(true);
                    setComposeTo(selectedMail.fromEmail);
                    setComposeSubject(`Re: ${selectedMail.subject}`);
                    setComposeBody(`\n\n--- On ${new Date(selectedMail.timestamp).toLocaleString()}, ${selectedMail.from} wrote:\n${selectedMail.body}`);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Reply className="w-3.5 h-3.5" />
                  <span>Reply</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setComposing(true);
                    setComposeTo('');
                    setComposeSubject(`Fwd: ${selectedMail.subject}`);
                    setComposeBody(`--- Forwarded Message ---\nFrom: ${selectedMail.from}\n\n${selectedMail.body}`);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Forward className="w-3.5 h-3.5" />
                  <span>Forward</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const noteId = `note-mail-${selectedMail.id}`;
                    saveNote({
                      id: noteId,
                      title: selectedMail.subject,
                      content: `From: ${selectedMail.from} <${selectedMail.fromEmail}>\n\n${selectedMail.body}`,
                      folder: 'Mail',
                      updatedAt: Date.now(),
                    });
                    openApp('notes', { noteId });
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Save to Notes</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openApp('ai', {
                      initialPrompt: `Summarize this email and suggest a polite reply:\n\nSubject: ${selectedMail.subject}\nFrom: ${selectedMail.from}\n\n${selectedMail.body}`,
                    })
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-sky-500" />
                  <span>Ask AI</span>
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => toggleMailStar(selectedMail.id)}
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    selectedMail.starred ? 'text-amber-500 bg-amber-500/10' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  title="Star"
                >
                  <Star className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedMail.folder === 'trash') {
                      deleteMailForever(selectedMail.id);
                    } else {
                      moveMailToTrash(selectedMail.id);
                    }
                    setSelectedId(null);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                  title={selectedMail.folder === 'trash' ? 'Delete Forever' : 'Move to Trash'}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Email Content */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold">{selectedMail.subject}</h2>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {selectedMail.from}
                    </span>{' '}
                    &lt;{selectedMail.fromEmail}&gt; → <span className="font-medium">{selectedMail.to}</span>
                  </div>
                  <span className="tabular-nums">
                    {new Date(selectedMail.timestamp).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="text-sm leading-relaxed whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                {renderBodyWithBrowserLinks(selectedMail.body)}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-xs text-slate-400 gap-2">
            <Mail className="w-8 h-8 opacity-40" />
            <span>Select a message or compose a new email.</span>
          </div>
        )}
      </div>
    </div>
  );
};
