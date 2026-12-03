import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Crown,
  Loader2,
  Megaphone,
  RefreshCw,
  Send,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { CreatorBadge } from './CreatorBadge';

interface DashboardResponse {
  creator: {
    displayName: string;
    email: string;
    badge: string;
    role: string;
  };
  stats: {
    totalProfiles: number;
    verifiedGoogleUsers: number;
    primaryPolarCount: number;
    uptimeSeconds: number;
  };
  profiles: Array<{
    uid: string;
    displayName: string;
    email: string;
    accountType: 'CREATOR' | 'USER';
    badge: string | null;
    primaryOsChoice: string;
    onboardingCompleted: boolean;
    createdAt: number;
  }>;
  announcements: Array<{
    id: string;
    title: string;
    message: string;
    authorName: string;
    createdAt: number;
  }>;
}

export const CreatorDashboardPanel: React.FC = () => {
  const { isVerifiedCreator, sessionToken, serverProfile, pushNotification } = useOS();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dispatchTitle, setDispatchTitle] = useState('');
  const [dispatchMessage, setDispatchMessage] = useState('');
  const [publishing, setPublishing] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!sessionToken || !isVerifiedCreator) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/creator/dashboard', {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Creator verification failed on server.');
      }
      setData(json as DashboardResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Creator Dashboard.');
    } finally {
      setLoading(false);
    }
  }, [isVerifiedCreator, sessionToken]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (!isVerifiedCreator) {
    return (
      <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-400/30 text-center space-y-2 max-w-xl">
        <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto" />
        <h3 className="font-display text-base font-bold text-rose-700 dark:text-rose-200">
          Creator Dashboard Locked
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Creator Dashboard privileges require server-side Google authentication with the verified
          Official Creator account. Standard user accounts cannot elevate into this view.
        </p>
      </div>
    );
  }

  const handlePublishDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionToken || !dispatchTitle.trim() || !dispatchMessage.trim()) return;
    setPublishing(true);
    setError('');
    try {
      const res = await fetch('/api/creator/announcement', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          title: dispatchTitle.trim(),
          message: dispatchMessage.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Could not publish dispatch.');
      }
      setDispatchTitle('');
      setDispatchMessage('');
      pushNotification('settings', 'Creator Dispatch Published', json.announcement.title);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish dispatch.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-5 max-w-2xl">
      {/* Silver & Ice Blue Creator Studio Header */}
      <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-200 via-sky-100 to-cyan-200 text-slate-900 border border-sky-300/80 shadow-lg flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Crown className="w-5 h-5 text-sky-700" />
            <h2 className="font-display text-xl font-extrabold tracking-tight">
              POLAR OS Creator Dashboard
            </h2>
            <CreatorBadge />
          </div>
          <p className="text-xs text-slate-700 font-medium">
            Welcome back, {serverProfile?.displayName || 'Shayma Sayed'} · Verified Google Identity (
            {serverProfile?.email})
          </p>
        </div>

        <button
          type="button"
          onClick={loadDashboard}
          disabled={loading}
          className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-slate-800 disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-600 dark:text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !data ? (
        <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
          <span>Verifying Creator telemetry...</span>
        </div>
      ) : data ? (
        <>
          {/* Live Telemetry Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-slate-500 dark:text-slate-400">Total Profiles</div>
              <div className="text-2xl font-bold tabular-nums mt-1">{data.stats.totalProfiles}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-slate-500 dark:text-slate-400">Verified Google</div>
              <div className="text-2xl font-bold tabular-nums mt-1 text-sky-500">
                {data.stats.verifiedGoogleUsers}
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-slate-500 dark:text-slate-400">Primary POLAR OS</div>
              <div className="text-2xl font-bold tabular-nums mt-1 text-emerald-500">
                {data.stats.primaryPolarCount}
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-slate-500 dark:text-slate-400">Server Uptime</div>
              <div className="text-2xl font-bold tabular-nums mt-1">{data.stats.uptimeSeconds}s</div>
            </div>
          </div>

          {/* Publish Ecosystem Announcement */}
          <form
            onSubmit={handlePublishDispatch}
            className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Megaphone className="w-4 h-4 text-sky-500" />
              <span>Publish Ecosystem Dispatch</span>
            </div>
            <input
              type="text"
              required
              maxLength={90}
              value={dispatchTitle}
              onChange={(e) => setDispatchTitle(e.target.value)}
              placeholder="Dispatch headline (e.g., POLAR OS 1.0 Frost Release)"
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs"
            />
            <textarea
              rows={2}
              required
              maxLength={400}
              value={dispatchMessage}
              onChange={(e) => setDispatchMessage(e.target.value)}
              placeholder="Write a system announcement from Official Creator..."
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs resize-none"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={publishing}
                className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {publishing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Publish Dispatch</span>
              </button>
            </div>
          </form>

          {/* Verified User Directory */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Users className="w-4 h-4 text-sky-500" />
              <span>POLAR OS Account Directory</span>
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {data.profiles.map((prof) => (
                <div
                  key={prof.uid}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold flex items-center gap-1.5">
                      <span className="truncate">{prof.displayName}</span>
                      {prof.accountType === 'CREATOR' && <CreatorBadge compact />}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {prof.email} · {prof.accountType}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-semibold">
                    {prof.onboardingCompleted && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{prof.primaryOsChoice === 'polar' ? 'Primary OS' : 'Standard'}</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};
