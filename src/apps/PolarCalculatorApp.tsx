import React, { useCallback, useEffect, useState } from 'react';
import { Delete, History } from 'lucide-react';
import { useOS } from '../context/OSContext';

export const PolarCalculatorApp: React.FC = () => {
  const { windows, activeWindowId } = useOS();
  const [display, setDisplay] = useState('0');
  const [expression, setExpression] = useState('');
  const [scientific, setScientific] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  const isCalculatorActive =
    windows.find((w) => w.id === activeWindowId)?.appId === 'calculator';

  const append = useCallback((val: string) => {
    setDisplay((prev) => (prev === '0' || prev === 'Error' ? val : prev + val));
  }, []);

  const evaluate = useCallback(() => {
    try {
      const sanitized = display
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/%/g, '/100')
        .replace(/π/g, `(${Math.PI})`)
        .replace(/\be\b/g, `(${Math.E})`)
        .replace(/√\(/g, 'Math.sqrt(')
        .replace(/sin\(/g, 'Math.sin(')
        .replace(/cos\(/g, 'Math.cos(')
        .replace(/tan\(/g, 'Math.tan(')
        .replace(/log\(/g, 'Math.log10(')
        .replace(/ln\(/g, 'Math.log(')
        .replace(/\^/g, '**');

      // eslint-disable-next-line no-new-func
      const result = Function(`"use strict"; return (${sanitized})`)();
      if (typeof result !== 'number' || Number.isNaN(result) || !Number.isFinite(result)) {
        setDisplay('Error');
        return;
      }
      const rounded = Number(result.toPrecision(12)).toString();
      setHistory((prev) => [`${display} = ${rounded}`, ...prev.slice(0, 14)]);
      setExpression(display);
      setDisplay(rounded);
    } catch {
      setDisplay('Error');
    }
  }, [display]);

  useEffect(() => {
    if (!isCalculatorActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (/^[0-9.()]$/.test(e.key)) {
        e.preventDefault();
        append(e.key);
      } else if (e.key === '+') {
        e.preventDefault();
        append('+');
      } else if (e.key === '-') {
        e.preventDefault();
        append('-');
      } else if (e.key === '*') {
        e.preventDefault();
        append('×');
      } else if (e.key === '/') {
        e.preventDefault();
        append('÷');
      } else if (e.key === '%') {
        e.preventDefault();
        append('%');
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        evaluate();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setDisplay((d) => (d.length <= 1 || d === 'Error' ? '0' : d.slice(0, -1)));
      } else if (e.key === 'Escape' || e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setDisplay('0');
        setExpression('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCalculatorActive, append, evaluate]);

  const buttons = [
    ['C', '(', ')', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '-'],
    ['1', '2', '3', '+'],
    ['0', '.', 'DEL', '='],
  ];

  const sciButtons = ['sin(', 'cos(', 'tan(', '√(', 'log(', 'ln(', '^', 'π', '%', '±'];

  return (
    <div className="h-full flex flex-col p-4 bg-white/80 dark:bg-slate-950/85 relative">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScientific((s) => !s)}
            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium cursor-pointer"
          >
            {scientific ? 'Scientific' : 'Standard'}
          </button>
          <button
            type="button"
            onClick={() => setShowHistory((h) => !h)}
            className={`px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1 cursor-pointer ${
              showHistory
                ? 'bg-sky-500 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Tape</span>
          </button>
        </div>
        {history[0] && (
          <button
            type="button"
            onClick={() => setDisplay(history[0].split(' = ')[1] || '0')}
            className="text-[11px] font-mono text-slate-400 hover:text-sky-500 truncate max-w-[160px] cursor-pointer"
            title="Click to recall last result"
          >
            {history[0]}
          </button>
        )}
      </div>

      {/* Display */}
      <div className="rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 text-right mb-3">
        <div className="text-xs font-mono text-slate-400 h-4 truncate">{expression}</div>
        <div className="font-mono text-3xl font-bold tabular-nums truncate mt-1">{display}</div>
      </div>

      {showHistory && (
        <div className="mb-3 max-h-28 overflow-y-auto rounded-xl bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 space-y-1">
          {history.length === 0 ? (
            <div className="text-[11px] text-slate-400 text-center py-2">No history yet</div>
          ) : (
            history.map((h, i) => {
              const [exprPart, resPart] = h.split(' = ');
              return (
                <button
                  key={`${h}-${i}`}
                  type="button"
                  onClick={() => {
                    setExpression(exprPart);
                    setDisplay(resPart || '0');
                    setShowHistory(false);
                  }}
                  className="w-full text-right px-2 py-1 rounded-lg hover:bg-white dark:hover:bg-slate-800 font-mono text-xs cursor-pointer"
                >
                  {h}
                </button>
              );
            })
          )}
        </div>
      )}

      {scientific && (
        <div className="grid grid-cols-5 gap-1.5 mb-2">
          {sciButtons.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => {
                if (b === '±') {
                  setDisplay((prev) =>
                    prev === '0' || prev === 'Error'
                      ? prev
                      : prev.startsWith('-')
                      ? prev.slice(1)
                      : `-${prev}`
                  );
                } else {
                  append(b);
                }
              }}
              className="py-1.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 font-mono text-xs font-semibold cursor-pointer"
            >
              {b.replace('(', '')}
            </button>
          ))}
        </div>
      )}

      {/* Keypad */}
      <div className="flex-1 grid grid-rows-5 gap-2">
        {buttons.map((row, rIdx) => (
          <div key={rIdx} className="grid grid-cols-4 gap-2">
            {row.map((btn) => {
              const isOp = ['÷', '×', '-', '+', '='].includes(btn);
              return (
                <button
                  key={btn}
                  type="button"
                  onClick={() => {
                    if (btn === 'C') {
                      setDisplay('0');
                      setExpression('');
                    } else if (btn === 'DEL') {
                      setDisplay((d) => (d.length <= 1 || d === 'Error' ? '0' : d.slice(0, -1)));
                    } else if (btn === '=') {
                      evaluate();
                    } else {
                      append(btn);
                    }
                  }}
                  className={`rounded-2xl font-mono text-base font-semibold flex items-center justify-center transition-colors cursor-pointer ${
                    btn === '='
                      ? 'bg-sky-500 hover:bg-sky-600 text-white'
                      : isOp
                      ? 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300'
                      : 'bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {btn === 'DEL' ? <Delete className="w-4 h-4" /> : btn}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
