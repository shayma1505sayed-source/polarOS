import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Maximize2,
  Minimize2,
  Minus,
  PanelLeft,
  PanelRight,
  X,
} from 'lucide-react';
import { WindowState } from '../types/os';
import { useOS } from '../context/OSContext';
import { AppIcon } from './AppIcon';

interface WindowFrameProps {
  win: WindowState;
  children: React.ReactNode;
}

export const WindowFrame: React.FC<WindowFrameProps> = ({ win, children }) => {
  const {
    activeWindowId,
    focusWindow,
    closeWindow,
    minimizeWindow,
    maximizeWindow,
    moveWindow,
    resizeWindow,
    snapWindow,
  } = useOS();

  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const dragState = useRef<{
    type: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    dir?: string;
  } | null>(null);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!dragState.current) return;
      const st = dragState.current;
      const dx = e.clientX - st.startX;
      const dy = e.clientY - st.startY;

      if (st.type === 'move') {
        const nextY = Math.max(36, Math.min(window.innerHeight - 60, st.origY + dy));
        const nextX = Math.max(-st.origW + 100, Math.min(window.innerWidth - 100, st.origX + dx));
        moveWindow(win.id, nextX, nextY);
      } else if (st.type === 'resize') {
        const dir = st.dir || 'se';
        let newW = st.origW;
        let newH = st.origH;
        let newX = st.origX;
        let newY = st.origY;

        if (dir.includes('e')) newW = Math.max(340, st.origW + dx);
        if (dir.includes('s')) newH = Math.max(260, st.origH + dy);
        if (dir.includes('w')) {
          const candidateW = Math.max(340, st.origW - dx);
          newX = st.origX + (st.origW - candidateW);
          newW = candidateW;
        }
        if (dir.includes('n')) {
          const candidateH = Math.max(260, st.origH - dy);
          const candidateY = Math.max(36, st.origY + (st.origH - candidateH));
          newH = st.origH + (st.origY - candidateY);
          newY = candidateY;
        }
        resizeWindow(win.id, newW, newH, newX, newY);
      }
    };

    const onMouseUp = () => {
      dragState.current = null;
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [moveWindow, resizeWindow, win.id]);

  if (win.minimized) return null;

  const isActive = activeWindowId === win.id;
  const full = win.maximized || isMobile;

  const frameStyle: React.CSSProperties = full
    ? {
        top: 36,
        left: 0,
        right: 0,
        bottom: isMobile ? 76 : 74,
        zIndex: win.zIndex,
      }
    : {
        top: win.y,
        left: win.x,
        width: win.width,
        height: win.height,
        zIndex: win.zIndex,
      };

  const startMove = (e: React.MouseEvent) => {
    if (full || (e.target as HTMLElement).closest('button')) return;
    focusWindow(win.id);
    dragState.current = {
      type: 'move',
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
      origW: win.width,
      origH: win.height,
    };
  };

  const startResize = (dir: string) => (e: React.MouseEvent) => {
    if (full) return;
    e.stopPropagation();
    focusWindow(win.id);
    dragState.current = {
      type: 'resize',
      dir,
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
      origW: win.width,
      origH: win.height,
    };
  };

  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, y: 10 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      onMouseDown={() => focusWindow(win.id)}
      style={frameStyle}
      className={`fixed flex flex-col overflow-hidden ${
        full ? 'rounded-none md:rounded-2xl md:m-2' : 'rounded-2xl'
      } bg-white/88 dark:bg-slate-900/90 backdrop-blur-2xl border ${
        isActive
          ? 'border-sky-300/80 dark:border-sky-400/35 shadow-2xl shadow-slate-950/25'
          : 'border-white/60 dark:border-slate-700/60 shadow-xl shadow-slate-950/15'
      } text-slate-900 dark:text-slate-100`}
      aria-label={win.title}
    >
      {/* Title Bar */}
      <div
        onMouseDown={startMove}
        onDoubleClick={() => !isMobile && maximizeWindow(win.id)}
        className="h-11 px-3.5 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 bg-white/60 dark:bg-slate-900/70 shrink-0 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <AppIcon appId={win.appId} size="sm" />
          <span className="font-display text-xs sm:text-sm font-semibold truncate">
            {win.title}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isMobile && (
            <>
              <button
                type="button"
                onClick={() => snapWindow(win.id, 'left')}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Snap Left"
              >
                <PanelLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => snapWindow(win.id, 'right')}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Snap Right"
              >
                <PanelRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => minimizeWindow(win.id)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Minimize"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => maximizeWindow(win.id)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title={win.maximized ? 'Restore' : 'Maximize'}
              >
                {win.maximized ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => minimizeWindow(win.id)}
            className="md:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Minimize to Desktop"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => closeWindow(win.id)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-rose-500 transition-colors cursor-pointer"
            title="Close Window"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* App Content Viewport */}
      <div className="flex-1 min-h-0 overflow-hidden bg-slate-50/70 dark:bg-slate-950/60">
        {children}
      </div>

      {/* Resize Handles (Desktop non-maximized) */}
      {!full && (
        <>
          <div
            onMouseDown={startResize('e')}
            className="absolute top-3 right-0 bottom-3 w-1.5 cursor-ew-resize"
          />
          <div
            onMouseDown={startResize('s')}
            className="absolute bottom-0 left-3 right-3 h-1.5 cursor-ns-resize"
          />
          <div
            onMouseDown={startResize('w')}
            className="absolute top-3 left-0 bottom-3 w-1.5 cursor-ew-resize"
          />
          <div
            onMouseDown={startResize('se')}
            className="absolute bottom-0 right-0 w-3.5 h-3.5 cursor-nwse-resize"
          />
          <div
            onMouseDown={startResize('sw')}
            className="absolute bottom-0 left-0 w-3.5 h-3.5 cursor-nesw-resize"
          />
        </>
      )}
    </motion.section>
  );
};
