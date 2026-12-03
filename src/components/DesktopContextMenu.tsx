import React from 'react';
import {
  FilePlus,
  FolderPlus,
  Image as ImageIcon,
  Info,
  Moon,
  RefreshCw,
  SlidersHorizontal,
  Sun,
  Terminal,
} from 'lucide-react';
import { useOS } from '../context/OSContext';

interface DesktopContextMenuProps {
  x: number;
  y: number;
  onClose: () => void;
}

export const DesktopContextMenu: React.FC<DesktopContextMenuProps> = ({ x, y, onClose }) => {
  const {
    preferences,
    updatePreferences,
    openApp,
    createFolder,
    pushNotification,
  } = useOS();

  const left = Math.min(x, window.innerWidth - 230);
  const top = Math.min(y, window.innerHeight - 310);

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <div
        style={{ left, top }}
        className="fixed z-50 w-56 rounded-2xl bg-white/92 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-2xl py-1.5 text-xs text-slate-800 dark:text-slate-100"
      >
        <button
          type="button"
          onClick={() => {
            createFolder('desktop', `New Folder ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
            pushNotification('files', 'Desktop Folder Created', 'Saved inside Polar HD / Desktop.');
            openApp('files');
            onClose();
          }}
          className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-sky-500/10 text-left cursor-pointer"
        >
          <FolderPlus className="w-3.5 h-3.5 text-sky-500" />
          <span>New Desktop Folder</span>
        </button>

        <button
          type="button"
          onClick={() => {
            openApp('notes', { createNew: true });
            onClose();
          }}
          className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-sky-500/10 text-left cursor-pointer"
        >
          <FilePlus className="w-3.5 h-3.5 text-amber-500" />
          <span>New Quick Note</span>
        </button>

        <div className="my-1 border-t border-slate-200 dark:border-slate-800" />

        <button
          type="button"
          onClick={() => {
            openApp('settings', { section: 'personalization' });
            onClose();
          }}
          className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-sky-500/10 text-left cursor-pointer"
        >
          <ImageIcon className="w-3.5 h-3.5 text-sky-500" />
          <span>Change Wallpaper</span>
        </button>

        <button
          type="button"
          onClick={() => {
            updatePreferences({
              theme: preferences.theme === 'dark' ? 'light' : 'dark',
            });
            onClose();
          }}
          className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-sky-500/10 text-left cursor-pointer"
        >
          {preferences.theme === 'dark' ? (
            <Sun className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-indigo-500" />
          )}
          <span>Switch to {preferences.theme === 'dark' ? 'Light' : 'Dark'} Mode</span>
        </button>

        <button
          type="button"
          onClick={() => {
            openApp('control');
            onClose();
          }}
          className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-sky-500/10 text-left cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
          <span>Open Control Centre</span>
        </button>

        <button
          type="button"
          onClick={() => {
            openApp('terminal');
            onClose();
          }}
          className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-sky-500/10 text-left cursor-pointer"
        >
          <Terminal className="w-3.5 h-3.5 text-slate-500" />
          <span>Open POLAR Terminal</span>
        </button>

        <div className="my-1 border-t border-slate-200 dark:border-slate-800" />

        <button
          type="button"
          onClick={() => {
            pushNotification('settings', 'Desktop Refreshed', 'Workspace layout synchronized.');
            onClose();
          }}
          className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-sky-500/10 text-left cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
          <span>Refresh Desktop</span>
        </button>

        <button
          type="button"
          onClick={() => {
            openApp('settings', { section: 'about' });
            onClose();
          }}
          className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-sky-500/10 text-left cursor-pointer"
        >
          <Info className="w-3.5 h-3.5 text-sky-500" />
          <span>About POLAR OS</span>
        </button>
      </div>
    </>
  );
};
