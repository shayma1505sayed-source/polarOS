import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Download,
  Edit3,
  File,
  FilePlus,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Mail,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { VirtualNode } from '../types/os';
import { SimpleMarkdown } from '../components/SimpleMarkdown';

export const PolarFilesApp: React.FC<{ payload?: Record<string, unknown> }> = ({ payload }) => {
  const {
    files,
    createFolder,
    createFile,
    renameNode,
    deleteNode,
    updateFileContent,
    updatePreferences,
    pushNotification,
    saveNote,
    openApp,
  } = useOS();

  const [currentFolderId, setCurrentFolderId] = useState<string>('documents');
  const [selectedId, setSelectedId] = useState<string | null>(
    typeof payload?.fileId === 'string' ? payload.fileId : null
  );

  useEffect(() => {
    if (typeof payload?.fileId === 'string') {
      setSelectedId(payload.fileId);
    }
  }, [payload?.fileId, payload?._ts]);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [aiAnalysis, setAiAnalysis] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [semanticResults, setSemanticResults] = useState<Array<{ id: string; title: string; score: number }>>([]);
  const [searchingSemantic, setSearchingSemantic] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const uploadRef = useRef<HTMLInputElement>(null);

  const rootFolders = files.filter((f) => f.type === 'folder' && f.parentId === 'root');
  const currentFolder = files.find((f) => f.id === currentFolderId);

  // Build breadcrumbs up to root
  const breadcrumbs: VirtualNode[] = [];
  let cursor = currentFolder;
  while (cursor) {
    breadcrumbs.unshift(cursor);
    cursor = cursor.parentId ? files.find((f) => f.id === cursor?.parentId) : undefined;
  }

  const currentChildren = files.filter((f) =>
    searchQuery.trim()
      ? f.type === 'file' && f.name.toLowerCase().includes(searchQuery.toLowerCase())
      : f.parentId === currentFolderId
  );

  const selectedFile: VirtualNode | undefined = files.find((f) => f.id === selectedId);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    for (const f of picked) {
      if (f.size > 8 * 1024 * 1024) {
        setErrorMsg(`"${f.name}" is larger than 8MB browser storage limit.`);
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const created = createFile(currentFolderId, f.name, result, f.type || 'application/octet-stream');
        setSelectedId(created.id);
        pushNotification('files', 'File Imported', `${f.name} saved to POLAR Files.`);
      };
      if (f.type.startsWith('text/') || f.name.endsWith('.md') || f.name.endsWith('.json')) {
        reader.readAsText(f);
      } else {
        reader.readAsDataURL(f);
      }
    }
    e.target.value = '';
  };

  const downloadFile = (file: VirtualNode) => {
    const content = file.content || '';
    const href =
      content.startsWith('data:') || content.startsWith('/src/')
        ? content
        : URL.createObjectURL(new Blob([content], { type: file.mimeType || 'text/plain' }));
    const a = document.createElement('a');
    a.href = href;
    a.download = file.name;
    a.click();
  };

  const analyzeSelectedFile = async () => {
    if (!selectedFile || selectedFile.type !== 'file') return;
    setAnalyzing(true);
    setAiAnalysis('');
    setErrorMsg('');

    try {
      const content = selectedFile.content || '';
      const isDataUrl = content.startsWith('data:');
      const base64Data = isDataUrl ? content.split(',')[1] : undefined;
      const mimeType =
        selectedFile.mimeType ||
        (selectedFile.name.endsWith('.pdf')
          ? 'application/pdf'
          : selectedFile.name.endsWith('.docx')
          ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          : selectedFile.name.endsWith('.xlsx')
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : selectedFile.name.endsWith('.pptx')
          ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
          : 'text/plain');

      const res = await fetch('/api/ai/analyze-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: selectedFile.name,
          mimeType,
          base64Data,
          textContent: isDataUrl ? undefined : content,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed.');
      setAiAnalysis(data.analysis || '');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'File analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const runSemanticFileSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearchingSemantic(true);
    setErrorMsg('');
    try {
      const textFiles = files
        .filter((f) => f.type === 'file')
        .map((f) => ({
          id: f.id,
          title: f.name,
          text: f.content && !f.content.startsWith('data:') ? f.content : f.name,
          type: 'file',
        }));
      const res = await fetch('/api/ai/embed-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery.trim(), items: textFiles }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Semantic search failed.');
      setSemanticResults(data.results || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Semantic search failed.');
    } finally {
      setSearchingSemantic(false);
    }
  };

  return (
    <div className="h-full flex bg-white/65 dark:bg-slate-950/65">
      {/* Sidebar Volumes */}
      <aside className="hidden sm:flex w-48 flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/50 p-3 space-y-1">
        <div className="text-[11px] font-semibold text-slate-400 px-2 pb-1">Polar HD</div>
        {rootFolders.map((folder) => (
          <button
            key={folder.id}
            type="button"
            onClick={() => {
              setCurrentFolderId(folder.id);
              setSearchQuery('');
              setSemanticResults([]);
            }}
            className={`w-full px-2.5 py-2 rounded-xl text-xs flex items-center gap-2 cursor-pointer transition-colors ${
              currentFolderId === folder.id && !searchQuery
                ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800'
            }`}
          >
            <Folder className="w-4 h-4 text-sky-500" />
            <span className="truncate">{folder.name}</span>
          </button>
        ))}
      </aside>

      {/* Center File Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Folder Switcher */}
        <div className="sm:hidden px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto bg-slate-100/70 dark:bg-slate-900/70">
          {rootFolders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              onClick={() => {
                setCurrentFolderId(folder.id);
                setSearchQuery('');
              }}
              className={`px-2.5 py-1 rounded-lg text-xs whitespace-nowrap cursor-pointer ${
                currentFolderId === folder.id
                  ? 'bg-sky-500 text-white font-medium'
                  : 'bg-white dark:bg-slate-800'
              }`}
            >
              {folder.name}
            </button>
          ))}
        </div>

        {/* Toolbar */}
        <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {currentFolder?.parentId && (
              <button
                type="button"
                onClick={() => setCurrentFolderId(currentFolder.parentId!)}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                title="Back to parent folder"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const name = `Folder ${files.filter((f) => f.type === 'folder').length}`;
                createFolder(currentFolderId, name);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5 text-sky-500" />
              <span>Folder</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const created = createFile(
                  currentFolderId,
                  `Untitled-${Date.now().toString().slice(-4)}.txt`,
                  'New document created in POLAR Files.'
                );
                setSelectedId(created.id);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <FilePlus className="w-3.5 h-3.5 text-sky-500" />
              <span>New File</span>
            </button>
            <input
              ref={uploadRef}
              type="file"
              multiple
              accept=".pdf,.docx,.xlsx,.pptx,.txt,.md,.json,image/*"
              onChange={handleUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => uploadRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSemanticResults([]);
                }}
                placeholder="Search files..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs w-32 sm:w-44 focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </div>
            {searchQuery.trim() && (
              <button
                type="button"
                onClick={runSemanticFileSearch}
                disabled={searchingSemantic}
                className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-medium flex items-center gap-1 cursor-pointer"
                title="Rank files by meaning with Gemini Embedding 2"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{searchingSemantic ? '...' : 'Smart'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Breadcrumb strip */}
        {!searchQuery && (
          <div className="px-4 py-1.5 border-b border-slate-200/60 dark:border-slate-800/60 flex items-center gap-1 text-[11px] text-slate-500 overflow-x-auto">
            {breadcrumbs.map((b, i) => (
              <React.Fragment key={b.id}>
                {i > 0 && <span>/</span>}
                <button
                  type="button"
                  onClick={() => setCurrentFolderId(b.id)}
                  className="hover:text-sky-600 dark:hover:text-sky-300 cursor-pointer whitespace-nowrap"
                >
                  {b.name}
                </button>
              </React.Fragment>
            ))}
          </div>
        )}

        {errorMsg && (
          <div className="mx-3.5 mt-2 px-3 py-2 rounded-xl bg-rose-500/10 text-xs text-rose-600 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <div className="flex-1 flex flex-col md:flex-row min-h-0">
          {/* File list */}
          <div className="flex-1 overflow-y-auto p-3.5">
            {semanticResults.length > 0 && (
              <div className="mb-4 space-y-1.5">
                <div className="text-xs font-semibold text-sky-600 dark:text-sky-300">
                  Semantic Relevance (Gemini Embedding 2)
                </div>
                {semanticResults.slice(0, 5).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedId(r.id)}
                    className="w-full px-3 py-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 flex items-center justify-between text-xs cursor-pointer"
                  >
                    <span className="font-medium truncate">{r.title}</span>
                    <span className="font-mono tabular-nums text-sky-700 dark:text-sky-300">
                      {Math.round(r.score * 100)}%
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {currentChildren.map((node) => {
                const isImage = node.mimeType?.startsWith('image/');
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => {
                      if (node.type === 'folder') {
                        setCurrentFolderId(node.id);
                        setSelectedId(null);
                      } else {
                        setSelectedId(node.id);
                        setAiAnalysis('');
                      }
                    }}
                    className={`p-3 rounded-2xl border text-left flex flex-col items-center text-center gap-2 transition-colors cursor-pointer ${
                      selectedId === node.id
                        ? 'bg-sky-500/15 border-sky-400'
                        : 'bg-white/80 dark:bg-slate-900/80 border-slate-200/80 dark:border-slate-800 hover:border-sky-300'
                    }`}
                  >
                    {node.type === 'folder' ? (
                      <Folder className="w-10 h-10 text-sky-500" />
                    ) : isImage ? (
                      <ImageIcon className="w-10 h-10 text-teal-500" />
                    ) : (
                      <File className="w-10 h-10 text-slate-400" />
                    )}
                    <div className="w-full">
                      <div className="text-xs font-medium truncate">{node.name}</div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        {node.type === 'folder'
                          ? 'Folder'
                          : `${Math.max(1, Math.round(node.size / 1024))} KB`}
                      </div>
                    </div>
                  </button>
                );
              })}
              {currentChildren.length === 0 && (
                <div className="col-span-full py-12 text-center text-xs text-slate-400">
                  This folder is empty. Create or upload a file to get started.
                </div>
              )}
            </div>
          </div>

          {/* Inspector & AI Document Analyzer */}
          {selectedFile && selectedFile.type === 'file' && (
            <div className="w-full md:w-80 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 p-4 flex flex-col gap-3 overflow-y-auto max-h-[50%] md:max-h-none">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  {renamingId === selectedFile.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (renameValue.trim()) renameNode(selectedFile.id, renameValue.trim());
                        setRenamingId(null);
                      }}
                    >
                      <input
                        type="text"
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onBlur={() => setRenamingId(null)}
                        className="w-full px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                        autoFocus
                      />
                    </form>
                  ) : (
                    <h4 className="text-xs font-semibold truncate">{selectedFile.name}</h4>
                  )}
                  <p className="text-[11px] text-slate-400">
                    {selectedFile.mimeType || 'Document'}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(selectedFile.id);
                      setRenameValue(selectedFile.name);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-sky-500 cursor-pointer"
                    title="Rename"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadFile(selectedFile)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-sky-500 cursor-pointer"
                    title="Download"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteNode(selectedFile.id);
                      setSelectedId(null);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    title="Delete file"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {selectedFile.mimeType?.startsWith('image/') && selectedFile.content ? (
                <div className="space-y-2">
                  <img
                    src={selectedFile.content}
                    alt={selectedFile.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover rounded-xl border border-slate-200 dark:border-slate-800"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        openApp('gallery', {
                          photoTitle: selectedFile.name,
                          photoSrc: selectedFile.content,
                        })
                      }
                      className="py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium cursor-pointer"
                    >
                      Open in Gallery
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updatePreferences({ customWallpaperUrl: selectedFile.content });
                        pushNotification(
                          'settings',
                          'Wallpaper Updated',
                          `"${selectedFile.name}" set as desktop wallpaper.`
                        );
                      }}
                      className="py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium cursor-pointer"
                    >
                      Set Wallpaper
                    </button>
                  </div>
                </div>
              ) : selectedFile.content && !selectedFile.content.startsWith('data:') ? (
                <div className="space-y-2">
                  <textarea
                    value={selectedFile.content}
                    onChange={(e) => updateFileContent(selectedFile.id, e.target.value)}
                    rows={6}
                    className="w-full rounded-xl bg-slate-100 dark:bg-slate-800 p-2.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-sky-400"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const noteId = `note-from-${selectedFile.id}`;
                        saveNote({
                          id: noteId,
                          title: selectedFile.name,
                          content: selectedFile.content || '',
                          folder: 'Files',
                          updatedAt: Date.now(),
                        });
                        openApp('notes', { noteId });
                      }}
                      className="py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium cursor-pointer"
                    >
                      Open in Notes
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openApp('mail', {
                          subject: selectedFile.name,
                          body: selectedFile.content || '',
                        })
                      }
                      className="py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Mail className="w-3 h-3" />
                      <span>Send Mail</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-500 dark:text-slate-300">
                  Document ready for AI analysis (.pdf, .docx, .xlsx, .pptx).
                </div>
              )}

              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={analyzeSelectedFile}
                  disabled={analyzing}
                  className="flex-1 py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{analyzing ? 'Analyzing...' : 'Analyze with AI'}</span>
                </button>
                {selectedFile.content && !selectedFile.content.startsWith('data:') && (
                  <button
                    type="button"
                    onClick={() =>
                      openApp('ai', {
                        initialPrompt: `Help me work with this file "${selectedFile.name}":\n\n${selectedFile.content}`,
                      })
                    }
                    className="py-2 px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium cursor-pointer"
                    title="Send to POLAR AI"
                  >
                    Ask AI
                  </button>
                )}
              </div>

              {aiAnalysis && (
                <div className="rounded-xl bg-sky-50 dark:bg-slate-800/80 border border-sky-200/70 dark:border-slate-700 p-3">
                  <SimpleMarkdown content={aiAnalysis} className="text-xs" />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
