import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { GoogleSignInButton } from '../components/PolarLogo';
import {
  createGoogleTask,
  deleteGoogleTask,
  fetchTaskLists,
  fetchTasks,
  getCurrentGoogleUser,
  getGoogleAccessToken,
  GoogleTaskItem,
  GoogleTaskList,
  initGoogleAuth,
  signInWithGoogleTasks,
  signOutGoogleTasks,
  updateGoogleTaskStatus,
} from '../services/googleTasks';

interface LocalTaskItem {
  id: string;
  title: string;
  dueDate: string;
  completed: boolean;
}

export const PolarCalendarApp: React.FC = () => {
  const { events, addEvent, deleteEvent } = useOS();

  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(today.toISOString().slice(0, 10));

  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('09:00');
  const [newCategory, setNewCategory] = useState<'work' | 'personal'>('work');

  // Task panel tab: local offline tasks OR real Google Tasks sync
  const [taskTab, setTaskTab] = useState<'local' | 'google'>('local');

  // Local offline tasks persisted in localStorage
  const [localTasks, setLocalTasks] = useState<LocalTaskItem[]>(() => {
    try {
      const raw = localStorage.getItem('polar_os_local_tasks');
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore storage read errors
    }
    return [
      {
        id: 'lt-1',
        title: 'Explore POLAR OS 1.0 built-in applications',
        dueDate: today.toISOString().slice(0, 10),
        completed: false,
      },
      {
        id: 'lt-2',
        title: 'Review weekly schedule & notes',
        dueDate: today.toISOString().slice(0, 10),
        completed: true,
      },
    ];
  });
  const [newLocalTask, setNewLocalTask] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem('polar_os_local_tasks', JSON.stringify(localTasks));
    } catch {
      // Ignore storage write errors
    }
  }, [localTasks]);

  // Google Tasks state
  const [needsAuth, setNeedsAuth] = useState(!getGoogleAccessToken());
  const [authLoading, setAuthLoading] = useState(false);
  const [googleEmail, setGoogleEmail] = useState<string | null>(
    getCurrentGoogleUser()?.email || null
  );
  const [taskLists, setTaskLists] = useState<GoogleTaskList[]>([]);
  const [activeListId, setActiveListId] = useState<string>('');
  const [tasks, setTasks] = useState<GoogleTaskItem[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [tasksError, setTasksError] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');

  // Mandatory explicit confirmation dialog state before deleting a Google Task
  const [pendingDeleteTask, setPendingDeleteTask] = useState<GoogleTaskItem | null>(null);

  const loadTasksData = useCallback(async (preferredListId?: string) => {
    setTasksLoading(true);
    setTasksError('');
    try {
      const lists = await fetchTaskLists();
      setTaskLists(lists);
      const listId = preferredListId || lists[0]?.id || '';
      setActiveListId(listId);
      if (listId) {
        const items = await fetchTasks(listId);
        setTasks(items);
      } else {
        setTasks([]);
      }
      setNeedsAuth(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load Google Tasks.';
      if (msg === 'AUTH_REQUIRED') {
        setNeedsAuth(true);
      } else {
        setTasksError(msg);
      }
    } finally {
      setTasksLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = initGoogleAuth(
      (user) => {
        setGoogleEmail(user.email);
        setNeedsAuth(false);
        setTaskTab('google');
        loadTasksData();
      },
      () => {
        setNeedsAuth(true);
      }
    );
    if (getGoogleAccessToken()) {
      setTaskTab('google');
      loadTasksData();
    }
    return () => unsub();
  }, [loadTasksData]);

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setTasksError('');
    try {
      const res = await signInWithGoogleTasks();
      if (res) {
        setGoogleEmail(res.user.email);
        setNeedsAuth(false);
        setTaskTab('google');
        await loadTasksData();
      }
    } catch (err) {
      setTasksError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || !activeListId) return;
    setTasksError('');
    try {
      await createGoogleTask(activeListId, newTaskTitle.trim(), undefined, selectedDate);
      setNewTaskTitle('');
      await loadTasksData(activeListId);
    } catch (err) {
      setTasksError(err instanceof Error ? err.message : 'Could not create task.');
    }
  };

  const handleToggleTask = async (task: GoogleTaskItem) => {
    if (!activeListId) return;
    try {
      await updateGoogleTaskStatus(activeListId, task.id, task.status !== 'completed');
      await loadTasksData(activeListId);
    } catch (err) {
      setTasksError(err instanceof Error ? err.message : 'Could not update task.');
    }
  };

  const confirmDeleteTask = async () => {
    if (!pendingDeleteTask || !activeListId) return;
    const target = pendingDeleteTask;
    setPendingDeleteTask(null);
    try {
      await deleteGoogleTask(activeListId, target.id);
      await loadTasksData(activeListId);
    } catch (err) {
      setTasksError(err instanceof Error ? err.message : 'Could not delete task.');
    }
  };

  // Calendar grid computation
  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString([], {
    month: 'long',
    year: 'numeric',
  });

  const dayEvents = events
    .filter((e) => e.date === selectedDate)
    .sort((a, b) => a.time.localeCompare(b.time));

  const upcomingEvents = [...events]
    .filter((e) => e.date >= today.toISOString().slice(0, 10))
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
    .slice(0, 4);

  return (
    <div className="h-full flex flex-col lg:flex-row bg-white/75 dark:bg-slate-950/75 overflow-y-auto lg:overflow-hidden">
      {/* Left: Monthly Calendar + Local Events */}
      <div className="flex-1 p-5 flex flex-col min-w-0 lg:overflow-y-auto border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-bold">{monthLabel}</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 0) {
                  setViewYear((y) => y - 1);
                  setViewMonth(11);
                } else setViewMonth((m) => m - 1);
              }}
              className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setViewYear(today.getFullYear());
                setViewMonth(today.getMonth());
                setSelectedDate(today.toISOString().slice(0, 10));
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 11) {
                  setViewYear((y) => y + 1);
                  setViewMonth(0);
                } else setViewMonth((m) => m + 1);
              }}
              className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400 mb-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 mb-5">
          {Array.from({ length: firstDay }).map((_, idx) => (
            <div key={`empty-${idx}`} />
          ))}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const day = idx + 1;
            const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const hasEvents = events.some((e) => e.date === dateStr);
            const isSelected = dateStr === selectedDate;
            const isToday = dateStr === today.toISOString().slice(0, 10);

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => setSelectedDate(dateStr)}
                className={`h-10 rounded-xl text-xs font-medium tabular-nums flex flex-col items-center justify-center transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-sky-500 text-white shadow-sm'
                    : isToday
                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span>{day}</span>
                {hasEvents && (
                  <span
                    className={`w-1 h-1 rounded-full mt-0.5 ${
                      isSelected ? 'bg-white' : 'bg-sky-500'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Date Events */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-slate-500">Events on {selectedDate}</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newTitle.trim()) return;
              addEvent({
                title: newTitle.trim(),
                date: selectedDate,
                time: newTime,
                category: newCategory,
              });
              setNewTitle('');
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New event title..."
              className="flex-1 min-w-[140px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
            />
            <input
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as 'work' | 'personal')}
              className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
            >
              <option value="work">Work</option>
              <option value="personal">Personal</option>
            </select>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>

          <div className="space-y-1.5">
            {dayEvents.length === 0 ? (
              <p className="text-xs text-slate-400">No events scheduled for this day.</p>
            ) : (
              dayEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-sky-600 dark:text-sky-300 shrink-0">
                      {evt.time}
                    </span>
                    <span className="font-medium truncate">{evt.title}</span>
                    <span className="text-[10px] uppercase text-slate-400 shrink-0">
                      {evt.category}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteEvent(evt.id)}
                    className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                    title="Delete event"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          {upcomingEvents.length > 0 && (
            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
              <div className="text-[11px] font-semibold text-slate-400 mb-1.5">Upcoming</div>
              <div className="flex flex-wrap gap-1.5">
                {upcomingEvents.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setSelectedDate(u.date)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] hover:bg-sky-500/15 cursor-pointer"
                  >
                    {u.date.slice(5)} · {u.title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right: Tasks Panel (Local Offline + Google Tasks Sync) */}
      <div className="w-full lg:w-88 p-5 flex flex-col bg-slate-50/70 dark:bg-slate-900/50 lg:overflow-y-auto">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 mb-4">
          <button
            type="button"
            onClick={() => setTaskTab('local')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              taskTab === 'local'
                ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-900 dark:text-white'
                : 'text-slate-500'
            }`}
          >
            Local Tasks
          </button>
          <button
            type="button"
            onClick={() => setTaskTab('google')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              taskTab === 'google'
                ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-900 dark:text-white'
                : 'text-slate-500'
            }`}
          >
            Google Tasks
          </button>
        </div>

        {taskTab === 'local' ? (
          <div className="flex-1 flex flex-col gap-3">
            <div>
              <h3 className="font-display text-sm font-bold">POLAR Local Tasks</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Saved offline in your browser · Linked to {selectedDate}
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newLocalTask.trim()) return;
                setLocalTasks((prev) => [
                  {
                    id: `lt-${Date.now()}`,
                    title: newLocalTask.trim(),
                    dueDate: selectedDate,
                    completed: false,
                  },
                  ...prev,
                ]);
                setNewLocalTask('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newLocalTask}
                onChange={(e) => setNewLocalTask(e.target.value)}
                placeholder="Add task..."
                className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold cursor-pointer"
              >
                Add
              </button>
            </form>

            <div className="flex-1 space-y-1.5 overflow-y-auto">
              {localTasks.map((lt) => (
                <div
                  key={lt.id}
                  className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setLocalTasks((prev) =>
                        prev.map((item) =>
                          item.id === lt.id ? { ...item, completed: !item.completed } : item
                        )
                      )
                    }
                    className="flex items-center gap-2 text-left flex-1 min-w-0 cursor-pointer"
                  >
                    {lt.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-sky-500 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className={`truncate ${lt.completed ? 'line-through text-slate-400' : ''}`}>
                        {lt.title}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">{lt.dueDate}</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLocalTasks((prev) => prev.filter((item) => item.id !== lt.id))
                    }
                    className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                    title="Delete task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {localTasks.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-6">No local tasks yet.</p>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-display text-sm font-bold">Google Tasks</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {googleEmail ? googleEmail : 'Sync your real Google to-do lists'}
                </p>
              </div>
              {!needsAuth && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => loadTasksData(activeListId)}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    title="Refresh Tasks"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${tasksLoading ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await signOutGoogleTasks();
                      setNeedsAuth(true);
                      setTasks([]);
                      setGoogleEmail(null);
                    }}
                    className="p-1.5 rounded-lg hover:bg-rose-500/10 text-slate-500 hover:text-rose-500 cursor-pointer"
                    title="Sign out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {tasksError && (
              <div className="mb-3 p-2.5 rounded-xl bg-rose-500/10 text-xs text-rose-600 dark:text-rose-300">
                {tasksError}
              </div>
            )}

            {needsAuth ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-8 space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-xs leading-relaxed">
                  Sign in with Google to view, create, complete, and manage your Google Tasks
                  directly inside POLAR Calendar.
                </p>
                <GoogleSignInButton onClick={handleGoogleLogin} loading={authLoading} />
              </div>
            ) : (
              <div className="flex-1 flex flex-col gap-3">
                {taskLists.length > 0 && (
                  <select
                    value={activeListId}
                    onChange={(e) => loadTasksData(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium"
                  >
                    {taskLists.map((list) => (
                      <option key={list.id} value={list.id}>
                        {list.title}
                      </option>
                    ))}
                  </select>
                )}

                <form onSubmit={handleAddTask} className="flex gap-2">
                  <input
                    type="text"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="Add Google Task..."
                    className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Add
                  </button>
                </form>

                <div className="flex-1 space-y-1.5 overflow-y-auto">
                  {tasks.map((task) => {
                    const done = task.status === 'completed';
                    return (
                      <div
                        key={task.id}
                        className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleTask(task)}
                          className="flex items-center gap-2 text-left flex-1 min-w-0 cursor-pointer"
                        >
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-sky-500 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span className={`truncate ${done ? 'line-through text-slate-400' : ''}`}>
                            {task.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteTask(task)}
                          className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                          title="Delete Google Task"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                  {!tasksLoading && tasks.length === 0 && (
                    <p className="text-xs text-slate-400 text-center py-6">
                      No tasks in this list.
                    </p>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Explicit Confirmation Dialog for Destructive Google Task Deletion */}
      {pendingDeleteTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4">
            <h4 className="font-display text-base font-bold">Delete Google Task?</h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <strong>"{pendingDeleteTask.title}"</strong> from your Google Tasks list? This action
              cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteTask(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteTask}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold cursor-pointer"
              >
                Delete Task
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
