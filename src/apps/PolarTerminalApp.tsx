import React, { useEffect, useRef, useState } from 'react';
import { useOS } from '../context/OSContext';
import { AppId } from '../types/os';

interface TerminalLine {
  id: string;
  type: 'cmd' | 'out' | 'err';
  text: string;
}

const COMMAND_LIST = [
  'help',
  'polarfetch',
  'ls',
  'pwd',
  'cd',
  'cat',
  'mkdir',
  'touch',
  'echo',
  'rm',
  'theme',
  'open',
  'weather',
  'search',
  'calc',
  'ai',
  'date',
  'whoami',
  'clear',
];

export const PolarTerminalApp: React.FC = () => {
  const {
    files,
    createFolder,
    createFile,
    updateFileContent,
    deleteNode,
    activeProfile,
    preferences,
    updatePreferences,
    openApp,
    apps,
  } = useOS();

  const [cwdId, setCwdId] = useState('documents');
  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [lines, setLines] = useState<TerminalLine[]>([
    {
      id: 'init-1',
      type: 'out',
      text: 'POLAR OS 1.0 Shell — Created by Hamdan Sayed. Type "help" for commands or press Tab to autocomplete.',
    },
  ]);

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lines]);

  const cwdNode = files.find((f) => f.id === cwdId);

  const appendOut = (text: string, type: 'out' | 'err' = 'out') => {
    setLines((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, type, text },
    ]);
  };

  const handleAutocomplete = () => {
    const trimmed = input.trimStart();
    if (!trimmed) return;
    const parts = trimmed.split(/\s+/);
    if (parts.length === 1) {
      const match = COMMAND_LIST.find((c) => c.startsWith(parts[0].toLowerCase()));
      if (match) setInput(match + ' ');
      return;
    }
    const last = parts[parts.length - 1].toLowerCase();
    const cmd = parts[0].toLowerCase();
    if (cmd === 'open') {
      const appMatch = apps.find(
        (a) => a.id.startsWith(last) || a.shortName.toLowerCase().startsWith(last)
      );
      if (appMatch) {
        parts[parts.length - 1] = appMatch.id;
        setInput(parts.join(' '));
      }
      return;
    }
    const fileMatch = files.find(
      (f) => f.parentId === cwdId && f.name.toLowerCase().startsWith(last)
    );
    if (fileMatch) {
      parts[parts.length - 1] = fileMatch.name;
      setInput(parts.join(' '));
    }
  };

  const runCommand = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    setLines((prev) => [
      ...prev,
      {
        id: `${Date.now()}-cmd`,
        type: 'cmd',
        text: `${activeProfile.name.toLowerCase().replace(/\s+/g, '')}@polar:${cwdNode?.name || '/'}$ ${trimmed}`,
      },
    ]);
    setCmdHistory((prev) => [trimmed, ...prev]);
    setHistIdx(-1);

    const [cmd, ...args] = trimmed.split(/\s+/);
    const argStr = args.join(' ');

    switch (cmd.toLowerCase()) {
      case 'help':
        appendOut(
          [
            'Available POLAR Terminal Commands:',
            '  help                 Show this command reference',
            '  polarfetch           Display POLAR OS system summary',
            '  ls                   List files and folders in current directory',
            '  pwd                  Print current directory',
            '  cd <folder|..>       Change directory',
            '  cat <filename>       Read file contents',
            '  mkdir <name>         Create a new folder',
            '  touch <name>         Create an empty text file',
            '  echo <text> [> file] Print text or write to a file',
            '  rm <name>            Delete file or folder',
            '  theme <light|dark>   Switch OS appearance mode',
            '  open <app>           Launch an app (e.g. open browser, open weather)',
            '  weather <city>       Fetch live weather inside terminal',
            '  search <query>       Search Google inside POLAR Browser',
            '  calc <expr>          Evaluate a math expression',
            '  ai <prompt>          Ask POLAR AI directly in terminal',
            '  date                 Show current system date & time',
            '  whoami               Show active OS user profile',
            '  clear                Clear terminal output',
          ].join('\n')
        );
        break;

      case 'clear':
        setLines([]);
        break;

      case 'date':
        appendOut(new Date().toString());
        break;

      case 'whoami':
        appendOut(`${activeProfile.name} (${activeProfile.role})`);
        break;

      case 'pwd':
        appendOut(`/Polar HD/${cwdNode?.name || ''}`);
        break;

      case 'ls': {
        const children = files.filter((f) => f.parentId === cwdId);
        if (children.length === 0) appendOut('(empty directory)');
        else
          appendOut(
            children
              .map((c) => `${c.type === 'folder' ? '[DIR] ' : '      '}${c.name}`)
              .join('\n')
          );
        break;
      }

      case 'cd': {
        if (!argStr || argStr === '/') {
          setCwdId('root');
          break;
        }
        if (argStr === '..') {
          if (cwdNode?.parentId) setCwdId(cwdNode.parentId);
          break;
        }
        const match = files.find(
          (f) =>
            f.parentId === cwdId &&
            f.type === 'folder' &&
            f.name.toLowerCase() === argStr.toLowerCase()
        );
        if (!match) appendOut(`cd: no such directory: ${argStr}`, 'err');
        else setCwdId(match.id);
        break;
      }

      case 'cat': {
        const match = files.find(
          (f) =>
            f.parentId === cwdId &&
            f.type === 'file' &&
            f.name.toLowerCase() === argStr.toLowerCase()
        );
        if (!match) appendOut(`cat: file not found: ${argStr}`, 'err');
        else if (match.content?.startsWith('data:') || match.content?.startsWith('/src/')) {
          appendOut(`[Binary asset: ${match.name}]`);
        } else {
          appendOut(match.content || '(empty)');
        }
        break;
      }

      case 'mkdir':
        if (!argStr) appendOut('mkdir: missing folder name', 'err');
        else {
          createFolder(cwdId, argStr);
          appendOut(`Created directory "${argStr}"`);
        }
        break;

      case 'touch':
        if (!argStr) appendOut('touch: missing file name', 'err');
        else {
          createFile(cwdId, argStr, '');
          appendOut(`Created file "${argStr}"`);
        }
        break;

      case 'echo': {
        const redirIdx = argStr.indexOf(' > ');
        if (redirIdx !== -1) {
          const text = argStr.slice(0, redirIdx).trim();
          const filename = argStr.slice(redirIdx + 3).trim();
          if (!filename) {
            appendOut('echo: missing target filename', 'err');
            break;
          }
          const existing = files.find(
            (f) => f.parentId === cwdId && f.type === 'file' && f.name === filename
          );
          if (existing) updateFileContent(existing.id, text);
          else createFile(cwdId, filename, text);
          appendOut(`Wrote ${text.length} bytes to ${filename}`);
        } else {
          appendOut(argStr);
        }
        break;
      }

      case 'rm': {
        const match = files.find(
          (f) => f.parentId === cwdId && f.name.toLowerCase() === argStr.toLowerCase()
        );
        if (!match) appendOut(`rm: not found: ${argStr}`, 'err');
        else {
          deleteNode(match.id);
          appendOut(`Removed "${match.name}"`);
        }
        break;
      }

      case 'theme':
        if (argStr === 'dark' || argStr === 'light') {
          updatePreferences({ theme: argStr });
          appendOut(`Switched theme to ${argStr} mode.`);
        } else {
          appendOut('Usage: theme light | dark', 'err');
        }
        break;

      case 'open': {
        const found = apps.find(
          (a) =>
            a.id === argStr.toLowerCase() ||
            a.shortName.toLowerCase() === argStr.toLowerCase() ||
            a.name.toLowerCase() === argStr.toLowerCase()
        );
        if (!found) appendOut(`open: unknown app "${argStr}"`, 'err');
        else {
          openApp(found.id as AppId);
          appendOut(`Launched ${found.name}.`);
        }
        break;
      }

      case 'search':
        if (!argStr) appendOut('Usage: search <query>', 'err');
        else {
          openApp('browser', { query: argStr });
          appendOut(`Searching Google in POLAR Browser for "${argStr}"...`);
        }
        break;

      case 'calc':
        if (!argStr) {
          appendOut('Usage: calc <expression> (e.g. calc (12 + 8) * 3)', 'err');
          break;
        }
        try {
          const clean = argStr.replace(/[^0-9+\-*/().%\s^]/g, '').replace(/\^/g, '**');
          // eslint-disable-next-line no-new-func
          const val = Function(`"use strict"; return (${clean})`)();
          appendOut(String(val));
        } catch {
          appendOut('calc: invalid mathematical expression', 'err');
        }
        break;

      case 'weather': {
        const city = argStr || 'Reykjavik';
        appendOut(`Fetching weather for ${city}...`);
        try {
          const res = await fetch(`/api/weather?city=${encodeURIComponent(city)}`);
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Weather error');
          appendOut(
            `${data.city}: ${data.current.temperature_2m}°C (Feels like ${data.current.apparent_temperature}°C) · Wind ${data.current.wind_speed_10m} km/h · Humidity ${data.current.relative_humidity_2m}%`
          );
        } catch (err) {
          appendOut(err instanceof Error ? err.message : 'Unable to fetch weather.', 'err');
        }
        break;
      }

      case 'polarfetch':
        appendOut(
          [
            '   .--.   .--.      OS: POLAR OS 1.0',
            '  (    \\_/    )     Creator: Hamdan Sayed',
            '   \\  o   o  /      Tagline: Beyond Technology. Beyond Limits.',
            '    |   ^   |       Theme: ' + preferences.theme.toUpperCase(),
            '    \\  \\_/  /       User: ' + activeProfile.name,
            '     `-----`        Volume: ' + files.length + ' nodes stored',
          ].join('\n')
        );
        break;

      case 'ai': {
        if (!argStr) {
          appendOut('Usage: ai <your question>', 'err');
          break;
        }
        appendOut('Querying POLAR AI...');
        try {
          const res = await fetch('/api/ai/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: 'gemini-4-hydrogen',
              messages: [{ role: 'user', text: argStr }],
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error);
          appendOut(data.text || '');
        } catch (err) {
          appendOut(err instanceof Error ? err.message : 'AI request failed.', 'err');
        }
        break;
      }

      default:
        appendOut(`Command not found: ${cmd}. Type "help" for commands.`, 'err');
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-950 text-sky-100 font-mono text-xs p-4">
      <div className="flex-1 overflow-y-auto space-y-2 whitespace-pre-wrap">
        {lines.map((line) => (
          <div
            key={line.id}
            className={
              line.type === 'cmd'
                ? 'text-sky-300 font-semibold'
                : line.type === 'err'
                ? 'text-rose-400'
                : 'text-slate-200'
            }
          >
            {line.text}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const v = input;
          setInput('');
          runCommand(v);
        }}
        className="mt-3 pt-3 border-t border-slate-800 flex items-center gap-2"
      >
        <span className="text-sky-400 shrink-0">{cwdNode?.name || '/'}$</span>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Tab') {
              e.preventDefault();
              handleAutocomplete();
            } else if (e.key === 'ArrowUp' && cmdHistory.length > 0) {
              e.preventDefault();
              const next = Math.min(cmdHistory.length - 1, histIdx + 1);
              setHistIdx(next);
              setInput(cmdHistory[next]);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              if (histIdx <= 0) {
                setHistIdx(-1);
                setInput('');
              } else {
                const next = histIdx - 1;
                setHistIdx(next);
                setInput(cmdHistory[next]);
              }
            }
          }}
          placeholder="Type a command (try polarfetch, weather Tokyo, calc 9*9, ai hello)..."
          className="flex-1 bg-transparent focus:outline-none text-white placeholder:text-slate-600"
          autoFocus
        />
      </form>
    </div>
  );
};
