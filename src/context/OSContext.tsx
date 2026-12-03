import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AccentColor,
  ActivationStatus,
  AIConversation,
  AppId,
  AppManifest,
  CalendarEvent,
  ExternalAppEntry,
  GalleryPhoto,
  LauncherPreferences,
  MailMessage,
  NoteItem,
  NotificationItem,
  OSPreferences,
  ProfileThemeId,
  UserProfile,
  VerifiedUserProfile,
  VirtualNode,
  WindowState,
} from '../types/os';
import {
  DEFAULT_APPS,
  DEFAULT_EVENTS,
  DEFAULT_EXTERNAL_APPS,
  DEFAULT_FILES,
  DEFAULT_LAUNCHER_PREFS,
  DEFAULT_MAILS,
  DEFAULT_NOTES,
  DEFAULT_PHOTOS,
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILES,
  WALLPAPERS,
} from '../data/defaults';
import { playSystemChime } from '../services/soundEngine';
import {
  getCurrentGoogleIdToken,
  GoogleAccountSummary,
  signInWithGoogleAccount,
  signOutGoogleAccount,
  subscribeGoogleAuth,
} from '../services/firebaseAuth';

export interface PolarAccountSummary {
  id: string;
  name: string;
  email: string;
}

export interface ServerProfilePatch {
  displayName?: string;
  avatarUrl?: string;
  bio?: string;
  profileTheme?: ProfileThemeId;
  profileAccent?: AccentColor;
  osPreferences?: Partial<OSPreferences>;
  appSettings?: {
    launcherPrefs?: Partial<LauncherPreferences>;
    enabledExternalAppIds?: string[];
  };
  onboardingCompleted?: boolean;
  primaryOsChoice?: 'pending' | 'polar' | 'current';
}

function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveStorage<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota overflow safely
  }
}

function mergeAppsManifest(stored: AppManifest[]): AppManifest[] {
  const map = new Map(stored.map((a) => [a.id, a]));
  return DEFAULT_APPS.map((def) => {
    const existing = map.get(def.id);
    return existing ? { ...def, ...existing } : def;
  });
}

interface OSContextValue {
  booted: boolean;
  locked: boolean;
  setBooted: (v: boolean) => void;
  lockScreen: () => void;
  unlockScreen: (profileId?: string) => void;
  restartOS: () => void;

  firstSetupCompleted: boolean;
  completeFirstSetup: (primaryChoice?: 'polar' | 'current') => void;
  bootReplayMode: 'auto' | 'full';
  returnDesktopAfterBoot: boolean;
  replayWelcomeAnimation: (openSetupAfter?: boolean) => void;
  wizardRequestedStep: string | null;
  setWizardRequestedStep: React.Dispatch<React.SetStateAction<string | null>>;

  googleUser: GoogleAccountSummary | null;
  polarAccountUser: PolarAccountSummary | null;
  serverProfile: VerifiedUserProfile | null;
  sessionToken: string | null;
  isVerifiedCreator: boolean;
  lastAuthWelcome: { title: string; subtitle: string; isCreator: boolean } | null;
  authBusy: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<VerifiedUserProfile>;
  registerPolarAccount: (name: string, email: string, password: string) => Promise<void>;
  loginPolarAccount: (email: string, password: string) => Promise<void>;
  continueAsGuest: () => void;
  signOutCurrentAccount: () => Promise<void>;
  updateServerProfile: (patch: ServerProfilePatch) => Promise<VerifiedUserProfile | null>;

  profiles: UserProfile[];
  activeProfile: UserProfile;
  addProfile: (profile: Omit<UserProfile, 'id'>) => void;
  updateProfile: (id: string, patch: Partial<UserProfile>) => void;
  switchProfile: (id: string) => void;

  preferences: OSPreferences;
  updatePreferences: (patch: Partial<OSPreferences>) => void;
  activeWallpaperUrl: string;

  apps: AppManifest[];
  updateAppManifest: (id: AppId, patch: Partial<AppManifest>) => void;

  windows: WindowState[];
  activeWindowId: string | null;
  openApp: (appId: AppId, payload?: Record<string, unknown>) => void;
  closeWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  minimizeAllWindows: () => void;
  maximizeWindow: (id: string) => void;
  focusWindow: (id: string) => void;
  moveWindow: (id: string, x: number, y: number) => void;
  resizeWindow: (id: string, width: number, height: number, x?: number, y?: number) => void;
  snapWindow: (id: string, side: 'left' | 'right') => void;

  files: VirtualNode[];
  createFolder: (parentId: string, name: string) => VirtualNode;
  createFile: (parentId: string, name: string, content: string, mimeType?: string) => VirtualNode;
  renameNode: (id: string, name: string) => void;
  deleteNode: (id: string) => void;
  updateFileContent: (id: string, content: string) => void;

  notes: NoteItem[];
  saveNote: (note: NoteItem) => void;
  deleteNote: (id: string) => void;

  events: CalendarEvent[];
  addEvent: (evt: Omit<CalendarEvent, 'id'>) => void;
  deleteEvent: (id: string) => void;

  photos: GalleryPhoto[];
  addPhoto: (photo: Omit<GalleryPhoto, 'id' | 'createdAt'>) => GalleryPhoto;
  deletePhoto: (id: string) => void;

  mails: MailMessage[];
  sendMail: (mail: Omit<MailMessage, 'id' | 'timestamp' | 'folder' | 'read' | 'starred'>) => MailMessage;
  saveDraftMail: (mail: Omit<MailMessage, 'id' | 'timestamp' | 'folder' | 'read' | 'starred'>) => MailMessage;
  toggleMailStar: (id: string) => void;
  markMailRead: (id: string, read?: boolean) => void;
  moveMailToTrash: (id: string) => void;
  deleteMailForever: (id: string) => void;

  conversations: AIConversation[];
  setConversations: React.Dispatch<React.SetStateAction<AIConversation[]>>;

  notifications: NotificationItem[];
  pushNotification: (appId: AppId, title: string, body: string) => void;
  markNotificationsRead: () => void;
  clearNotifications: () => void;

  controlCentreOpen: boolean;
  setControlCentreOpen: React.Dispatch<React.SetStateAction<boolean>>;
  notificationsOpen: boolean;
  setNotificationsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  spotlightOpen: boolean;
  setSpotlightOpen: React.Dispatch<React.SetStateAction<boolean>>;
  launcherOpen: boolean;
  setLauncherOpen: React.Dispatch<React.SetStateAction<boolean>>;
  activationStatus: ActivationStatus;
  setActivationStatus: React.Dispatch<React.SetStateAction<ActivationStatus>>;
  showActivationWizard: boolean;
  setShowActivationWizard: React.Dispatch<React.SetStateAction<boolean>>;
  externalApps: ExternalAppEntry[];
  toggleExternalAppEnabled: (id: string) => void;
  toggleExternalAppFavorite: (id: string) => void;
  addExternalApp: (entry: Omit<ExternalAppEntry, 'id'>) => ExternalAppEntry;
  removeExternalApp: (id: string) => void;
  launcherPrefs: LauncherPreferences;
  updateLauncherPrefs: (patch: Partial<LauncherPreferences>) => void;
  toggleAppFavorite: (appId: string) => void;
  resetOSData: () => void;
}

const OSContext = createContext<OSContextValue | null>(null);

export const OSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [booted, setBooted] = useState(false);
  const [locked, setLocked] = useState(true);

  const [profiles, setProfiles] = useState<UserProfile[]>(() =>
    loadStorage('polar_os_profiles', DEFAULT_PROFILES)
  );
  const [activeProfileId, setActiveProfileId] = useState<string>(() =>
    loadStorage('polar_os_active_profile', 'hamdan')
  );
  const [preferences, setPreferences] = useState<OSPreferences>(() => ({
    ...DEFAULT_PREFERENCES,
    ...loadStorage('polar_os_prefs', DEFAULT_PREFERENCES),
  }));
  const [firstSetupCompleted, setFirstSetupCompleted] = useState<boolean>(() =>
    loadStorage('polar_os_first_setup_done', false)
  );
  const [bootReplayMode, setBootReplayMode] = useState<'auto' | 'full'>('auto');
  const [returnDesktopAfterBoot, setReturnDesktopAfterBoot] = useState(false);
  const [wizardRequestedStep, setWizardRequestedStep] = useState<string | null>(null);

  const [googleUser, setGoogleUser] = useState<GoogleAccountSummary | null>(null);
  const [polarAccountUser, setPolarAccountUser] = useState<PolarAccountSummary | null>(null);
  const [polarAccountToken, setPolarAccountToken] = useState<string | null>(null);
  const [serverProfile, setServerProfile] = useState<VerifiedUserProfile | null>(null);
  const [lastAuthWelcome, setLastAuthWelcome] = useState<{
    title: string;
    subtitle: string;
    isCreator: boolean;
  } | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [apps, setApps] = useState<AppManifest[]>(() =>
    mergeAppsManifest(loadStorage('polar_os_apps', DEFAULT_APPS))
  );
  const [files, setFiles] = useState<VirtualNode[]>(() =>
    loadStorage('polar_os_files', DEFAULT_FILES)
  );
  const [notes, setNotes] = useState<NoteItem[]>(() =>
    loadStorage('polar_os_notes', DEFAULT_NOTES)
  );
  const [events, setEvents] = useState<CalendarEvent[]>(() =>
    loadStorage('polar_os_events', DEFAULT_EVENTS)
  );
  const [photos, setPhotos] = useState<GalleryPhoto[]>(() =>
    loadStorage('polar_os_photos', DEFAULT_PHOTOS)
  );
  const [mails, setMails] = useState<MailMessage[]>(() =>
    loadStorage('polar_os_mails', DEFAULT_MAILS)
  );
  const [conversations, setConversations] = useState<AIConversation[]>(() =>
    loadStorage('polar_os_ai_chats', [
      {
        id: 'conv-welcome',
        title: 'Welcome to POLAR AI',
        updatedAt: Date.now(),
        messages: [
          {
            id: 'msg-1',
            role: 'model',
            text: "Hello! I'm **POLAR AI**, built into **POLAR OS 1.0** by Hamdan Sayed. Ask me anything, search the live web with **Google Search**, explain concepts in Simple or Advanced mode, or ask me to open apps like **POLAR Browser**, **Notes**, **Mail**, or **Weather**!",
            timestamp: Date.now(),
            model: 'gemini-4-hydrogen',
          },
        ],
      },
    ])
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: 'notif-welcome',
      appId: 'settings',
      title: 'POLAR OS 1.0 Ready',
      body: 'Created by Hamdan Sayed · Beyond Technology. Beyond Limits.',
      timestamp: Date.now(),
      read: false,
    },
  ]);

  const [windows, setWindows] = useState<WindowState[]>([]);
  const [activeWindowId, setActiveWindowId] = useState<string | null>(null);
  const [zCounter, setZCounter] = useState(20);

  const [controlCentreOpen, setControlCentreOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [launcherOpen, setLauncherOpen] = useState(false);

  const [activationStatus, setActivationStatus] = useState<ActivationStatus>(() =>
    loadStorage('polar_os_activation_status', 'pending')
  );
  const [showActivationWizard, setShowActivationWizard] = useState(false);
  const [externalApps, setExternalApps] = useState<ExternalAppEntry[]>(() =>
    loadStorage('polar_os_external_apps', DEFAULT_EXTERNAL_APPS)
  );
  const [launcherPrefs, setLauncherPrefs] = useState<LauncherPreferences>(() =>
    loadStorage('polar_os_launcher_prefs', DEFAULT_LAUNCHER_PREFS)
  );

  // Sync Tailwind dark class and POLAR OS accent theme
  useEffect(() => {
    document.documentElement.classList.toggle('dark', preferences.theme === 'dark');
    document.documentElement.dataset.accent = preferences.accentColor || 'ice';
  }, [preferences.theme, preferences.accentColor]);

  const applyVerifiedProfileToShell = useCallback(
    (vp: VerifiedUserProfile) => {
      setServerProfile(vp);

      const shellEntry: UserProfile = {
        id: vp.uid,
        name: vp.displayName,
        role: vp.role,
        avatar: vp.avatarUrl,
        passcode: '',
        email: vp.email,
        emailVerified: vp.emailVerified,
        authProvider: vp.authProvider,
        firebaseUid: vp.uid.startsWith('google-') ? vp.uid.slice(7) : undefined,
        accountType: vp.accountType,
        badge: vp.badge,
        bio: vp.bio,
        profileTheme: vp.profileTheme,
        profileAccent: vp.profileAccent,
        createdAt: vp.createdAt,
        creatorDashboardEnabled: vp.creatorDashboardEnabled,
      };

      setProfiles((prev) => {
        const exists = prev.some((p) => p.id === vp.uid);
        return exists
          ? prev.map((p) => (p.id === vp.uid ? { ...p, ...shellEntry } : p))
          : [shellEntry, ...prev];
      });
      setActiveProfileId(vp.uid);

      if (vp.osPreferences && Object.keys(vp.osPreferences).length > 0) {
        setPreferences((prev) => ({
          ...prev,
          ...vp.osPreferences,
          accentColor: vp.profileAccent || (vp.osPreferences.accentColor as AccentColor) || prev.accentColor,
        }));
      } else if (vp.profileAccent) {
        setPreferences((prev) => ({ ...prev, accentColor: vp.profileAccent }));
      }

      if (vp.appSettings?.launcherPrefs) {
        setLauncherPrefs((prev) => ({ ...prev, ...vp.appSettings.launcherPrefs }));
      }
      if (Array.isArray(vp.appSettings?.enabledExternalAppIds)) {
        const enabledSet = new Set(vp.appSettings.enabledExternalAppIds);
        setExternalApps((prev) => prev.map((a) => ({ ...a, enabled: enabledSet.has(a.id) })));
      }
      if (vp.primaryOsChoice === 'polar') setActivationStatus('activated');
      else if (vp.primaryOsChoice === 'current') setActivationStatus('deferred');
    },
    []
  );

  // Subscribe to real Firebase Google Auth state & verify token server-side on session restore
  useEffect(() => {
    const unsubscribe = subscribeGoogleAuth(async (user) => {
      setGoogleUser(user);
      if (!user) return;
      try {
        const idToken = await getCurrentGoogleIdToken(false);
        if (!idToken) return;
        const res = await fetch('/api/auth/google', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        });
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as {
          token: string;
          profile: VerifiedUserProfile;
          welcomeTitle: string;
          welcomeSubtitle: string;
        };
        setPolarAccountToken(data.token);
        applyVerifiedProfileToShell(data.profile);
        setLastAuthWelcome({
          title: data.welcomeTitle,
          subtitle: data.welcomeSubtitle,
          isCreator: data.profile.accountType === 'CREATOR',
        });
      } catch {
        // Ignore silent restore failure; explicit sign-in displays exact error
      }
    });
    return unsubscribe;
  }, [applyVerifiedProfileToShell]);

  // Persist to localStorage (tokens are NEVER persisted)
  useEffect(() => saveStorage('polar_os_profiles', profiles), [profiles]);
  useEffect(() => saveStorage('polar_os_active_profile', activeProfileId), [activeProfileId]);
  useEffect(() => saveStorage('polar_os_prefs', preferences), [preferences]);
  useEffect(() => saveStorage('polar_os_apps', apps), [apps]);
  useEffect(() => saveStorage('polar_os_files', files), [files]);
  useEffect(() => saveStorage('polar_os_notes', notes), [notes]);
  useEffect(() => saveStorage('polar_os_events', events), [events]);
  useEffect(() => saveStorage('polar_os_photos', photos), [photos]);
  useEffect(() => saveStorage('polar_os_mails', mails), [mails]);
  useEffect(() => saveStorage('polar_os_ai_chats', conversations), [conversations]);
  useEffect(() => saveStorage('polar_os_activation_status', activationStatus), [activationStatus]);
  useEffect(() => saveStorage('polar_os_first_setup_done', firstSetupCompleted), [firstSetupCompleted]);
  useEffect(() => saveStorage('polar_os_external_apps', externalApps), [externalApps]);
  useEffect(() => saveStorage('polar_os_launcher_prefs', launcherPrefs), [launcherPrefs]);

  const activeProfile = profiles.find((p) => p.id === activeProfileId) || profiles[0];

  const activeWallpaperUrl =
    preferences.customWallpaperUrl ||
    WALLPAPERS.find((w) => w.id === preferences.wallpaperId)?.url ||
    WALLPAPERS[0].url;

  const updatePreferences = useCallback((patch: Partial<OSPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateAppManifest = useCallback((id: AppId, patch: Partial<AppManifest>) => {
    setApps((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  }, []);

  const pushNotification = useCallback(
    (appId: AppId, title: string, body: string) => {
      if (!preferences.doNotDisturb && preferences.soundEffects) {
        playSystemChime('notify', preferences.volume / 100);
      }
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          appId,
          title,
          body,
          timestamp: Date.now(),
          read: false,
        },
        ...prev.slice(0, 29),
      ]);
    },
    [preferences.doNotDisturb, preferences.soundEffects, preferences.volume]
  );

  const openApp = useCallback(
    (appId: AppId, payload?: Record<string, unknown>) => {
      setLauncherOpen(false);
      setSpotlightOpen(false);
      setControlCentreOpen(false);
      setNotificationsOpen(false);

      if (preferences.soundEffects) {
        playSystemChime('click', preferences.volume / 100);
      }

      const manifest = apps.find((a) => a.id === appId);
      if (!manifest) return;
      if (!manifest.installed) {
        setApps((prev) => prev.map((a) => (a.id === appId ? { ...a, installed: true } : a)));
      }

      setWindows((prev) => {
        const existing = prev.find((w) => w.appId === appId);
        const nextZ = zCounter + 1;
        setZCounter(nextZ);

        if (existing) {
          setActiveWindowId(existing.id);
          return prev.map((w) =>
            w.id === existing.id
              ? {
                  ...w,
                  minimized: false,
                  zIndex: nextZ,
                  payload: payload ? { ...payload, _ts: Date.now() } : w.payload,
                }
              : w
          );
        }

        const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
        const width = Math.min(manifest.defaultWidth, vw - 48);
        const height = Math.min(manifest.defaultHeight, vh - 140);
        const offset = (prev.length % 5) * 28;
        const x = Math.max(24, Math.round((vw - width) / 2) + offset - 40);
        const y = Math.max(46, Math.round((vh - height) / 2) + offset - 30);

        const newWin: WindowState = {
          id: `win-${appId}-${Date.now()}`,
          appId,
          title: manifest.name,
          x,
          y,
          width,
          height,
          minimized: false,
          maximized: false,
          zIndex: nextZ,
          payload: payload ? { ...payload, _ts: Date.now() } : undefined,
        };
        setActiveWindowId(newWin.id);
        return [...prev, newWin];
      });
    },
    [apps, preferences.soundEffects, preferences.volume, zCounter]
  );

  const closeWindow = useCallback((id: string) => {
    setWindows((prev) => {
      const remaining = prev.filter((w) => w.id !== id);
      const top = [...remaining]
        .filter((w) => !w.minimized)
        .sort((a, b) => b.zIndex - a.zIndex)[0];
      setActiveWindowId(top ? top.id : null);
      return remaining;
    });
  }, []);

  const minimizeWindow = useCallback((id: string) => {
    setWindows((prev) => {
      const next = prev.map((w) => (w.id === id ? { ...w, minimized: true } : w));
      const top = [...next]
        .filter((w) => !w.minimized)
        .sort((a, b) => b.zIndex - a.zIndex)[0];
      setActiveWindowId(top ? top.id : null);
      return next;
    });
  }, []);

  const minimizeAllWindows = useCallback(() => {
    setLauncherOpen(false);
    setSpotlightOpen(false);
    setControlCentreOpen(false);
    setNotificationsOpen(false);
    setWindows((prev) => prev.map((w) => ({ ...w, minimized: true })));
    setActiveWindowId(null);
  }, []);

  const maximizeWindow = useCallback((id: string) => {
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, maximized: !w.maximized, minimized: false } : w))
    );
  }, []);

  const focusWindow = useCallback(
    (id: string) => {
      const nextZ = zCounter + 1;
      setZCounter(nextZ);
      setActiveWindowId(id);
      setWindows((prev) =>
        prev.map((w) => (w.id === id ? { ...w, zIndex: nextZ, minimized: false } : w))
      );
    },
    [zCounter]
  );

  const moveWindow = useCallback((id: string, x: number, y: number) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, x, y } : w)));
  }, []);

  const resizeWindow = useCallback(
    (id: string, width: number, height: number, x?: number, y?: number) => {
      setWindows((prev) =>
        prev.map((w) =>
          w.id === id
            ? {
                ...w,
                width: Math.max(320, width),
                height: Math.max(260, height),
                x: x ?? w.x,
                y: y ?? w.y,
              }
            : w
        )
      );
    },
    []
  );

  const snapWindow = useCallback((id: string, side: 'left' | 'right') => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const halfW = Math.floor((vw - 24) / 2);
    const snapH = vh - 126;
    setWindows((prev) =>
      prev.map((w) =>
        w.id === id
          ? {
              ...w,
              maximized: false,
              x: side === 'left' ? 8 : halfW + 16,
              y: 40,
              width: halfW,
              height: snapH,
            }
          : w
      )
    );
  }, []);

  // Virtual File System
  const createFolder = useCallback((parentId: string, name: string) => {
    const node: VirtualNode = {
      id: `folder-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      parentId,
      name,
      type: 'folder',
      size: 0,
      updatedAt: Date.now(),
    };
    setFiles((prev) => [...prev, node]);
    return node;
  }, []);

  const createFile = useCallback(
    (parentId: string, name: string, content: string, mimeType = 'text/plain') => {
      const node: VirtualNode = {
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        parentId,
        name,
        type: 'file',
        mimeType,
        content,
        size: content.length,
        updatedAt: Date.now(),
      };
      setFiles((prev) => [...prev, node]);
      return node;
    },
    []
  );

  const renameNode = useCallback((id: string, name: string) => {
    setFiles((prev) =>
      prev.map((n) => (n.id === id ? { ...n, name, updatedAt: Date.now() } : n))
    );
  }, []);

  const deleteNode = useCallback((id: string) => {
    setFiles((prev) => {
      const toDelete = new Set<string>([id]);
      let added = true;
      while (added) {
        added = false;
        for (const n of prev) {
          if (n.parentId && toDelete.has(n.parentId) && !toDelete.has(n.id)) {
            toDelete.add(n.id);
            added = true;
          }
        }
      }
      return prev.filter((n) => !toDelete.has(n.id));
    });
  }, []);

  const updateFileContent = useCallback((id: string, content: string) => {
    setFiles((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, content, size: content.length, updatedAt: Date.now() } : n
      )
    );
  }, []);

  // Notes
  const saveNote = useCallback((note: NoteItem) => {
    setNotes((prev) => {
      const exists = prev.some((n) => n.id === note.id);
      if (exists) return prev.map((n) => (n.id === note.id ? note : n));
      return [note, ...prev];
    });
  }, []);

  const deleteNote = useCallback((id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  }, []);

  // Calendar Events
  const addEvent = useCallback((evt: Omit<CalendarEvent, 'id'>) => {
    setEvents((prev) => [
      ...prev,
      { ...evt, id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}` },
    ]);
  }, []);

  const deleteEvent = useCallback((id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
  }, []);

  // Gallery
  const addPhoto = useCallback((photo: Omit<GalleryPhoto, 'id' | 'createdAt'>) => {
    const newPhoto: GalleryPhoto = {
      ...photo,
      id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      createdAt: Date.now(),
    };
    setPhotos((prev) => [newPhoto, ...prev]);
    return newPhoto;
  }, []);

  const deletePhoto = useCallback((id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  }, []);

  // Mail
  const sendMail = useCallback(
    (mail: Omit<MailMessage, 'id' | 'timestamp' | 'folder' | 'read' | 'starred'>) => {
      const msg: MailMessage = {
        ...mail,
        id: `mail-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        folder: 'sent',
        timestamp: Date.now(),
        read: true,
        starred: false,
      };
      setMails((prev) => [msg, ...prev]);
      return msg;
    },
    []
  );

  const saveDraftMail = useCallback(
    (mail: Omit<MailMessage, 'id' | 'timestamp' | 'folder' | 'read' | 'starred'>) => {
      const msg: MailMessage = {
        ...mail,
        id: `mail-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        folder: 'drafts',
        timestamp: Date.now(),
        read: true,
        starred: false,
      };
      setMails((prev) => [msg, ...prev]);
      return msg;
    },
    []
  );

  const toggleMailStar = useCallback((id: string) => {
    setMails((prev) => prev.map((m) => (m.id === id ? { ...m, starred: !m.starred } : m)));
  }, []);

  const markMailRead = useCallback((id: string, read = true) => {
    setMails((prev) => prev.map((m) => (m.id === id ? { ...m, read } : m)));
  }, []);

  const moveMailToTrash = useCallback((id: string) => {
    setMails((prev) => prev.map((m) => (m.id === id ? { ...m, folder: 'trash' } : m)));
  }, []);

  const deleteMailForever = useCallback((id: string) => {
    setMails((prev) => prev.filter((m) => m.id !== id));
  }, []);

  // Profiles
  const addProfile = useCallback((profile: Omit<UserProfile, 'id'>) => {
    const id = `user-${Date.now()}`;
    setProfiles((prev) => [...prev, { ...profile, id }]);
  }, []);

  const updateProfile = useCallback((id: string, patch: Partial<UserProfile>) => {
    setProfiles((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }, []);

  const switchProfile = useCallback((id: string) => {
    setActiveProfileId(id);
  }, []);

  const lockScreen = useCallback(() => {
    setControlCentreOpen(false);
    setNotificationsOpen(false);
    setSpotlightOpen(false);
    setLauncherOpen(false);
    setLocked(true);
  }, []);

  const unlockScreen = useCallback(
    (profileId?: string) => {
      if (profileId) setActiveProfileId(profileId);
      if (preferences.soundEffects) {
        playSystemChime('boot', preferences.volume / 100);
      }
      setLocked(false);
    },
    [preferences.soundEffects, preferences.volume]
  );

  const restartOS = useCallback(() => {
    setWindows([]);
    setLocked(true);
    setBootReplayMode('auto');
    setReturnDesktopAfterBoot(false);
    setBooted(false);
  }, []);

  const replayWelcomeAnimation = useCallback((openSetupAfter = false) => {
    setControlCentreOpen(false);
    setNotificationsOpen(false);
    setSpotlightOpen(false);
    setLauncherOpen(false);
    setBootReplayMode('full');
    if (openSetupAfter) {
      setReturnDesktopAfterBoot(false);
      setWizardRequestedStep('account');
      setShowActivationWizard(true);
    } else {
      setReturnDesktopAfterBoot(true);
      setShowActivationWizard(false);
    }
    setBooted(false);
  }, []);

  const isVerifiedCreator = Boolean(
    serverProfile &&
      serverProfile.accountType === 'CREATOR' &&
      serverProfile.creatorDashboardEnabled === true &&
      serverProfile.emailVerified === true &&
      serverProfile.email.toLowerCase() === 'shayma1505sayed@gmail.com'
  );

  const updateServerProfile = useCallback(
    async (patch: ServerProfilePatch): Promise<VerifiedUserProfile | null> => {
      if (!polarAccountToken) return null;

      const sendPatch = async (token: string) =>
        fetch('/api/profile', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(patch),
        });

      let res = await sendPatch(polarAccountToken);

      // Handle expired backend session cleanly by re-verifying fresh Firebase Google ID token
      if (res.status === 401 && googleUser) {
        const freshIdToken = await getCurrentGoogleIdToken(true);
        if (freshIdToken) {
          const authRes = await fetch('/api/auth/google', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken: freshIdToken }),
          });
          if (authRes.ok) {
            const authData = (await authRes.json()) as { token: string };
            setPolarAccountToken(authData.token);
            res = await sendPatch(authData.token);
          }
        }
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error((errData as { error?: string }).error || 'Could not update profile.');
      }

      const data = (await res.json()) as { profile: VerifiedUserProfile };
      applyVerifiedProfileToShell(data.profile);
      return data.profile;
    },
    [applyVerifiedProfileToShell, googleUser, polarAccountToken]
  );

  const completeFirstSetup = useCallback(
    (primaryChoice?: 'polar' | 'current') => {
      setFirstSetupCompleted(true);
      if (primaryChoice === 'polar') setActivationStatus('activated');
      else if (primaryChoice === 'current') setActivationStatus('deferred');
      else setActivationStatus((prev) => (prev === 'pending' ? 'activated' : prev));
      setShowActivationWizard(false);
      setWizardRequestedStep(null);
      setBootReplayMode('auto');
      setReturnDesktopAfterBoot(false);

      if (polarAccountToken) {
        updateServerProfile({
          onboardingCompleted: true,
          primaryOsChoice: primaryChoice || (activationStatus === 'deferred' ? 'current' : 'polar'),
          osPreferences: preferences,
          appSettings: {
            launcherPrefs,
            enabledExternalAppIds: externalApps.filter((e) => e.enabled).map((e) => e.id),
          },
        }).catch(() => {});
      }
    },
    [
      activationStatus,
      externalApps,
      launcherPrefs,
      polarAccountToken,
      preferences,
      updateServerProfile,
    ]
  );

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInWithGoogle = useCallback(async (): Promise<VerifiedUserProfile> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const { summary, idToken } = await signInWithGoogleAccount(true);
      setGoogleUser(summary);

      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        await signOutGoogleAccount().catch(() => {});
        setGoogleUser(null);
        throw new Error(data.error || 'Backend Google verification failed.');
      }

      setPolarAccountToken(data.token);
      setPolarAccountUser(null);
      applyVerifiedProfileToShell(data.profile);
      setLastAuthWelcome({
        title: data.welcomeTitle,
        subtitle: data.welcomeSubtitle,
        isCreator: data.profile.accountType === 'CREATOR',
      });
      return data.profile as VerifiedUserProfile;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(msg);
      throw err;
    } finally {
      setAuthBusy(false);
    }
  }, [applyVerifiedProfileToShell]);

  const registerPolarAccount = useCallback(
    async (name: string, email: string, password: string) => {
      setAuthBusy(true);
      setAuthError(null);
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not create POLAR account.');
        }
        setPolarAccountToken(data.token);
        setPolarAccountUser(data.user);
        if (data.profile) {
          applyVerifiedProfileToShell(data.profile);
          setLastAuthWelcome({
            title: 'Welcome to POLAR OS!',
            subtitle: 'Your personal digital experience is ready.',
            isCreator: false,
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Registration failed.';
        setAuthError(msg);
        throw err;
      } finally {
        setAuthBusy(false);
      }
    },
    [applyVerifiedProfileToShell]
  );

  const loginPolarAccount = useCallback(
    async (email: string, password: string) => {
      setAuthBusy(true);
      setAuthError(null);
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Invalid email or password.');
        }
        setPolarAccountToken(data.token);
        setPolarAccountUser(data.user);
        if (data.profile) {
          applyVerifiedProfileToShell(data.profile);
          setLastAuthWelcome({
            title: 'Welcome to POLAR OS!',
            subtitle: 'Your personal digital experience is ready.',
            isCreator: false,
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Sign in failed.';
        setAuthError(msg);
        throw err;
      } finally {
        setAuthBusy(false);
      }
    },
    [applyVerifiedProfileToShell]
  );

  const continueAsGuest = useCallback(() => {
    setAuthError(null);
    setServerProfile(null);
    setPolarAccountToken(null);
    setPolarAccountUser(null);
    setLastAuthWelcome({
      title: 'Welcome to POLAR OS!',
      subtitle: 'Your personal digital experience is ready.',
      isCreator: false,
    });
    setActiveProfileId('guest');
  }, []);

  const signOutCurrentAccount = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      if (googleUser) {
        await signOutGoogleAccount();
        setGoogleUser(null);
      }
      if (polarAccountToken) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${polarAccountToken}` },
        }).catch(() => {});
      }
      setPolarAccountToken(null);
      setPolarAccountUser(null);
      setServerProfile(null);
      setLastAuthWelcome(null);
      setProfiles((prev) => prev.filter((p) => p.authProvider !== 'google'));
      setActiveProfileId('hamdan');
    } finally {
      setAuthBusy(false);
    }
  }, [googleUser, polarAccountToken]);

  const markNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const toggleExternalAppEnabled = useCallback((id: string) => {
    setExternalApps((prev) => prev.map((e) => (e.id === id ? { ...e, enabled: !e.enabled } : e)));
  }, []);

  const toggleExternalAppFavorite = useCallback((id: string) => {
    setExternalApps((prev) => prev.map((e) => (e.id === id ? { ...e, favorite: !e.favorite } : e)));
  }, []);

  const addExternalApp = useCallback((entry: Omit<ExternalAppEntry, 'id'>) => {
    const item: ExternalAppEntry = { ...entry, id: `ext-user-${Date.now()}` };
    setExternalApps((prev) => [item, ...prev]);
    return item;
  }, []);

  const removeExternalApp = useCallback((id: string) => {
    setExternalApps((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const updateLauncherPrefs = useCallback((patch: Partial<LauncherPreferences>) => {
    setLauncherPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleAppFavorite = useCallback((appId: string) => {
    setLauncherPrefs((prev) => {
      const exists = prev.favoriteAppIds.includes(appId);
      return {
        ...prev,
        favoriteAppIds: exists
          ? prev.favoriteAppIds.filter((id) => id !== appId)
          : [...prev.favoriteAppIds, appId],
      };
    });
  }, []);

  // Support PWA shortcut launches like /?app=ai
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const shortcutApp = params.get('app') as AppId | null;
    if (shortcutApp && apps.some((a) => a.id === shortcutApp)) {
      setBooted(true);
      setLocked(false);
      openApp(shortcutApp);
      window.history.replaceState({}, '', window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetOSData = useCallback(() => {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith('polar_os_'));
    keys.forEach((k) => localStorage.removeItem(k));
    setPreferences(DEFAULT_PREFERENCES);
    setApps(DEFAULT_APPS);
    setFiles(DEFAULT_FILES);
    setNotes(DEFAULT_NOTES);
    setEvents(DEFAULT_EVENTS);
    setPhotos(DEFAULT_PHOTOS);
    setMails(DEFAULT_MAILS);
    setProfiles(DEFAULT_PROFILES);
    setExternalApps(DEFAULT_EXTERNAL_APPS);
    setLauncherPrefs(DEFAULT_LAUNCHER_PREFS);
    setActivationStatus('pending');
    setFirstSetupCompleted(false);
    setPolarAccountToken(null);
    setPolarAccountUser(null);
    setActiveProfileId('hamdan');
    pushNotification('settings', 'System Preferences Reset', 'POLAR OS defaults have been restored.');
  }, [pushNotification]);

  return (
    <OSContext.Provider
      value={{
        booted,
        locked,
        setBooted,
        lockScreen,
        unlockScreen,
        restartOS,
        firstSetupCompleted,
        completeFirstSetup,
        bootReplayMode,
        returnDesktopAfterBoot,
        replayWelcomeAnimation,
        wizardRequestedStep,
        setWizardRequestedStep,
        googleUser,
        polarAccountUser,
        serverProfile,
        sessionToken: polarAccountToken,
        isVerifiedCreator,
        lastAuthWelcome,
        authBusy,
        authError,
        clearAuthError,
        signInWithGoogle,
        registerPolarAccount,
        loginPolarAccount,
        continueAsGuest,
        signOutCurrentAccount,
        updateServerProfile,
        profiles,
        activeProfile,
        addProfile,
        updateProfile,
        switchProfile,
        preferences,
        updatePreferences,
        activeWallpaperUrl,
        apps,
        updateAppManifest,
        windows,
        activeWindowId,
        openApp,
        closeWindow,
        minimizeWindow,
        minimizeAllWindows,
        maximizeWindow,
        focusWindow,
        moveWindow,
        resizeWindow,
        snapWindow,
        files,
        createFolder,
        createFile,
        renameNode,
        deleteNode,
        updateFileContent,
        notes,
        saveNote,
        deleteNote,
        events,
        addEvent,
        deleteEvent,
        photos,
        addPhoto,
        deletePhoto,
        mails,
        sendMail,
        saveDraftMail,
        toggleMailStar,
        markMailRead,
        moveMailToTrash,
        deleteMailForever,
        conversations,
        setConversations,
        notifications,
        pushNotification,
        markNotificationsRead,
        clearNotifications,
        controlCentreOpen,
        setControlCentreOpen,
        notificationsOpen,
        setNotificationsOpen,
        spotlightOpen,
        setSpotlightOpen,
        launcherOpen,
        setLauncherOpen,
        activationStatus,
        setActivationStatus,
        showActivationWizard,
        setShowActivationWizard,
        externalApps,
        toggleExternalAppEnabled,
        toggleExternalAppFavorite,
        addExternalApp,
        removeExternalApp,
        launcherPrefs,
        updateLauncherPrefs,
        toggleAppFavorite,
        resetOSData,
      }}
    >
      {children}
    </OSContext.Provider>
  );
};

export function useOS() {
  const ctx = useContext(OSContext);
  if (!ctx) throw new Error('useOS must be used inside OSProvider');
  return ctx;
}
