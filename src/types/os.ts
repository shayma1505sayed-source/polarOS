export type AppId =
  | 'ai'
  | 'browser'
  | 'settings'
  | 'files'
  | 'gallery'
  | 'music'
  | 'weather'
  | 'notes'
  | 'calculator'
  | 'clock'
  | 'calendar'
  | 'store'
  | 'mail'
  | 'terminal'
  | 'camera'
  | 'control'
  | 'worlds'
  | 'maps';

export interface AppManifest {
  id: AppId;
  name: string;
  shortName: string;
  description: string;
  category: 'Intelligence' | 'Productivity' | 'Media' | 'System' | 'Utilities';
  defaultWidth: number;
  defaultHeight: number;
  pinnedDesktop: boolean;
  pinnedDock: boolean;
  installed: boolean;
  requiresExternalApi?: string;
  requiresPermission?: string;
}

export interface WindowState {
  id: string;
  appId: AppId;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  minimized: boolean;
  maximized: boolean;
  zIndex: number;
  payload?: Record<string, unknown>;
}

export interface VirtualNode {
  id: string;
  parentId: string | null;
  name: string;
  type: 'folder' | 'file';
  mimeType?: string;
  content?: string; // text or dataURL/base64
  size: number;
  updatedAt: number;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  folder: string;
  updatedAt: number;
  pinned?: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  category: 'work' | 'personal' | 'system';
  notes?: string;
}

export interface GalleryPhoto {
  id: string;
  title: string;
  src: string;
  createdAt: number;
  source: 'built-in' | 'camera' | 'ai-studio' | 'upload';
  resolution?: string;
}

export interface MailMessage {
  id: string;
  folder: 'inbox' | 'sent' | 'drafts' | 'trash';
  from: string;
  fromEmail: string;
  to: string;
  subject: string;
  body: string;
  timestamp: number;
  read: boolean;
  starred: boolean;
}

export interface AIActionRecord {
  name: string;
  label: string;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  model?: string;
  attachmentNames?: string[];
  webSources?: Array<{ title: string; uri: string }>;
  mapPlaces?: Array<{ title: string; uri: string; snippets: string[] }>;
  actions?: AIActionRecord[];
  searchedWeb?: boolean;
}

export interface AIConversation {
  id: string;
  title: string;
  updatedAt: number;
  messages: AIMessage[];
}

export type AccentColor = 'ice' | 'arctic' | 'silver' | 'aurora' | 'indigo';
export type ClockFormat = '12h' | '24h';
export type AccountType = 'CREATOR' | 'USER' | 'GUEST';
export type ProfileThemeId = 'silver-ice' | 'frost-white' | 'midnight-aurora' | 'arctic-slate';

export interface VerifiedUserProfile {
  uid: string;
  email: string;
  emailVerified: boolean;
  authProvider: 'google' | 'polar-account';
  accountType: 'CREATOR' | 'USER';
  badge: 'Official Creator' | null;
  role: string;
  creatorDashboardEnabled: boolean;
  displayName: string;
  avatarUrl: string;
  bio: string;
  profileTheme: ProfileThemeId;
  profileAccent: AccentColor;
  osPreferences: Partial<OSPreferences>;
  appSettings: {
    launcherPrefs?: Partial<LauncherPreferences>;
    enabledExternalAppIds?: string[];
  };
  onboardingCompleted: boolean;
  primaryOsChoice: 'pending' | 'polar' | 'current';
  createdAt: number;
  updatedAt: number;
}

export interface UserProfile {
  id: string;
  name: string;
  role: string;
  avatar: string;
  passcode: string; // empty string means no passcode required
  email?: string;
  emailVerified?: boolean;
  authProvider?: 'local' | 'google' | 'polar-account' | 'guest';
  firebaseUid?: string;
  accountType?: AccountType;
  badge?: 'Official Creator' | null;
  bio?: string;
  profileTheme?: ProfileThemeId;
  profileAccent?: AccentColor;
  createdAt?: number;
  creatorDashboardEnabled?: boolean;
}

export interface NotificationItem {
  id: string;
  appId: AppId;
  title: string;
  body: string;
  timestamp: number;
  read: boolean;
}

export interface WallpaperOption {
  id: string;
  name: string;
  url: string;
  themeHint: 'light' | 'dark';
}

export interface OSPreferences {
  theme: 'light' | 'dark';
  wallpaperId: string;
  customWallpaperUrl?: string;
  brightness: number; // 50..115
  nightShift: boolean;
  volume: number; // 0..100
  soundEffects: boolean;
  wifiEnabled: boolean;
  bluetoothEnabled: boolean;
  airplaneMode: boolean;
  doNotDisturb: boolean;
  language: 'en' | 'ar' | 'es' | 'fr' | 'ja';
  accentColor: AccentColor;
  clockFormat: ClockFormat;
  accentIntensity: 'subtle' | 'vivid';
  glassBlur: boolean;
  aiVoiceName: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  aiSystemPersona: string;
  aiDefaultModel: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite' | 'gemini-4-neon' | 'gemini-4-carbon';
  aiWebSearchEnabled: boolean;
  browserHomepageMode: 'search' | 'quick-links' | 'minimal';
  dockSize: 'compact' | 'standard' | 'large';
  showDesktopIcons: boolean;
}

export type ActivationStatus = 'pending' | 'activated' | 'deferred';

export interface ExternalAppEntry {
  id: string;
  name: string;
  description: string;
  launchUrl: string;
  iconKey: 'phone' | 'messages' | 'mail' | 'maps' | 'calendar' | 'drive' | 'video' | 'music' | 'code' | 'globe' | 'custom';
  faviconUrl?: string;
  category: 'Communication' | 'Navigation' | 'Media' | 'Productivity' | 'Utilities';
  sourceType: 'system-intent' | 'installed-web' | 'user-linked';
  packageHint?: string;
  favorite?: boolean;
  enabled: boolean;
}

export interface LauncherPreferences {
  density: 'compact' | 'standard' | 'comfortable';
  favoritesFirst: boolean;
  showDeviceApps: boolean;
  favoriteAppIds: string[];
}
