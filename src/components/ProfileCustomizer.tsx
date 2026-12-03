import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Loader2,
  LogOut,
  Mail,
  Palette,
  RefreshCw,
  Shield,
  Sparkles,
  User,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { AccentColor, ProfileThemeId } from '../types/os';
import { CreatorBadge } from './CreatorBadge';

const PROFILE_THEMES: Array<{
  id: ProfileThemeId;
  label: string;
  previewClass: string;
  subtitle: string;
}> = [
  {
    id: 'silver-ice',
    label: 'Silver & Ice Blue',
    subtitle: 'Creator signature frost',
    previewClass: 'bg-gradient-to-br from-slate-200 via-sky-100 to-cyan-200 text-slate-900',
  },
  {
    id: 'frost-white',
    label: 'Frost White',
    subtitle: 'Clean glacial daylight',
    previewClass: 'bg-gradient-to-br from-white via-slate-50 to-sky-50 text-slate-900',
  },
  {
    id: 'midnight-aurora',
    label: 'Midnight Aurora',
    subtitle: 'Deep arctic twilight',
    previewClass: 'bg-gradient-to-br from-slate-900 via-[#0d223d] to-teal-950 text-white',
  },
  {
    id: 'arctic-slate',
    label: 'Arctic Slate',
    subtitle: 'Monochrome titanium',
    previewClass: 'bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 text-slate-100',
  },
];

const PROFILE_ACCENTS: Array<{ id: AccentColor; label: string; color: string }> = [
  { id: 'ice', label: 'Ice Blue', color: '#38bdf8' },
  { id: 'arctic', label: 'Arctic Cyan', color: '#22d3ee' },
  { id: 'silver', label: 'Frost Silver', color: '#cbd5e1' },
  { id: 'aurora', label: 'Aurora Mint', color: '#34d399' },
  { id: 'indigo', label: 'Polar Indigo', color: '#818cf8' },
];

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const maxDim = 280;
        const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable for image resize.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

interface ProfileCustomizerProps {
  variant?: 'wizard' | 'settings';
  onSaved?: () => void;
}

export const ProfileCustomizer: React.FC<ProfileCustomizerProps> = ({
  variant = 'settings',
  onSaved,
}) => {
  const {
    activeProfile,
    serverProfile,
    sessionToken,
    isVerifiedCreator,
    googleUser,
    authBusy,
    signInWithGoogle,
    signOutCurrentAccount,
    updateServerProfile,
    updateProfile,
    updatePreferences,
    preferences,
    pushNotification,
  } = useOS();

  const effectiveEmail = serverProfile?.email || activeProfile.email || googleUser?.email || '';
  const effectiveEmailVerified = Boolean(
    serverProfile ? serverProfile.emailVerified : activeProfile.emailVerified
  );
  const effectiveAccountType = serverProfile?.accountType || activeProfile.accountType || 'USER';
  const effectiveRole = serverProfile?.role || activeProfile.role || 'Standard User';
  const effectiveCreatedAt = serverProfile?.createdAt || activeProfile.createdAt;

  const [displayName, setDisplayName] = useState(
    serverProfile?.displayName || activeProfile.name || ''
  );
  const [avatarUrl, setAvatarUrl] = useState(
    serverProfile?.avatarUrl || activeProfile.avatar || ''
  );
  const [bio, setBio] = useState(serverProfile?.bio || activeProfile.bio || '');
  const [profileTheme, setProfileTheme] = useState<ProfileThemeId>(
    serverProfile?.profileTheme ||
      activeProfile.profileTheme ||
      (isVerifiedCreator ? 'silver-ice' : 'frost-white')
  );
  const [profileAccent, setProfileAccent] = useState<AccentColor>(
    serverProfile?.profileAccent || activeProfile.profileAccent || preferences.accentColor || 'ice'
  );
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    setDisplayName(serverProfile?.displayName || activeProfile.name || '');
    setAvatarUrl(serverProfile?.avatarUrl || activeProfile.avatar || '');
    setBio(serverProfile?.bio || activeProfile.bio || '');
    setProfileTheme(
      serverProfile?.profileTheme ||
        activeProfile.profileTheme ||
        (isVerifiedCreator ? 'silver-ice' : 'frost-white')
    );
    setProfileAccent(
      serverProfile?.profileAccent || activeProfile.profileAccent || preferences.accentColor || 'ice'
    );
  }, [
    activeProfile.id,
    activeProfile.name,
    activeProfile.avatar,
    activeProfile.bio,
    activeProfile.profileTheme,
    activeProfile.profileAccent,
    serverProfile?.uid,
    serverProfile?.displayName,
    serverProfile?.avatarUrl,
    serverProfile?.bio,
    serverProfile?.profileTheme,
    serverProfile?.profileAccent,
    isVerifiedCreator,
    preferences.accentColor,
  ]);

  const selectedThemeMeta =
    PROFILE_THEMES.find((t) => t.id === profileTheme) || PROFILE_THEMES[0];

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaveError('');
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setAvatarUrl(dataUrl);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not process profile photo.');
    }
  };

  const handleSaveProfile = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanName = displayName.trim();
    if (!cleanName) {
      setSaveError('Display name cannot be empty.');
      return;
    }

    setSaving(true);
    setSaveError('');
    setSaveSuccess(false);

    try {
      updatePreferences({ accentColor: profileAccent });

      if (sessionToken && serverProfile) {
        await updateServerProfile({
          displayName: cleanName,
          avatarUrl,
          bio: bio.trim(),
          profileTheme,
          profileAccent,
        });
      } else {
        updateProfile(activeProfile.id, {
          name: cleanName,
          avatar: avatarUrl,
          bio: bio.trim(),
          profileTheme,
          profileAccent,
        });
      }

      setSaveSuccess(true);
      pushNotification('settings', 'Profile Saved', `${cleanName}'s profile customization updated.`);
      window.setTimeout(() => setSaveSuccess(false), 2200);
      onSaved?.();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const isWizard = variant === 'wizard';
  const surfaceCard = isWizard
    ? 'bg-white/10 border border-white/15 text-white'
    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100';
  const inputClass = isWizard
    ? 'w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400'
    : 'w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500';
  const mutedText = isWizard ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400';

  const formattedCreatedDate = effectiveCreatedAt
    ? new Date(effectiveCreatedAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Session Active';

  return (
    <form onSubmit={handleSaveProfile} className="space-y-4">
      {/* Live Profile Preview Banner */}
      <div
        className={`p-4 rounded-2xl border shadow-sm transition-all ${selectedThemeMeta.previewClass} ${
          isVerifiedCreator ? 'border-sky-300/70 shadow-sky-500/15' : 'border-white/25'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-white/70 shadow-md bg-slate-800/30 flex items-center justify-center">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={displayName || 'Profile Avatar'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-7 h-7 opacity-80" />
                )}
              </div>
              <label
                title="Upload custom profile picture"
                className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-slate-900 text-white border border-white/60 flex items-center justify-center shadow cursor-pointer hover:bg-sky-600 transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base sm:text-lg font-bold truncate">
                  {displayName || activeProfile.name}
                </h3>
                {isVerifiedCreator && <CreatorBadge compact />}
              </div>
              <div className="text-xs opacity-85 truncate">
                {effectiveRole}
                {effectiveEmail ? ` · ${effectiveEmail}` : ''}
              </div>
              {bio && <p className="text-[11px] opacity-80 mt-1 line-clamp-2">{bio}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={authBusy}
              onClick={() => signInWithGoogle()}
              className="px-2.5 py-1.5 rounded-xl bg-slate-950/15 hover:bg-slate-950/25 border border-current/15 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${authBusy ? 'animate-spin' : ''}`} />
              <span>{googleUser ? 'Switch Google' : 'Link Google'}</span>
            </button>
            {(googleUser || sessionToken) && (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => signOutCurrentAccount()}
                className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/35 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Immutable Verified Account Metadata */}
      <div className={`p-3.5 rounded-2xl grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs ${surfaceCard}`}>
        <div className="flex items-start gap-2 min-w-0">
          <Mail className="w-3.5 h-3.5 text-sky-400 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <div className={`text-[10px] uppercase tracking-wider font-semibold ${mutedText}`}>
              Account Email
            </div>
            <div className="font-medium truncate flex items-center gap-1">
              <span className="truncate">{effectiveEmail || 'Guest / Local Session'}</span>
              {effectiveEmailVerified && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              )}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2 min-w-0">
          <Shield className="w-3.5 h-3.5 text-sky-400 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <div className={`text-[10px] uppercase tracking-wider font-semibold ${mutedText}`}>
              Account Type
            </div>
            <div className="font-semibold flex items-center gap-1.5">
              <span>{effectiveAccountType}</span>
              {isVerifiedCreator && (
                <span className="text-[10px] text-sky-400 font-semibold">· Verified</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2 min-w-0">
          <Calendar className="w-3.5 h-3.5 text-sky-400 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <div className={`text-[10px] uppercase tracking-wider font-semibold ${mutedText}`}>
              Created On
            </div>
            <div className="font-medium tabular-nums">{formattedCreatedDate}</div>
          </div>
        </div>
      </div>

      {/* Editable Custom Fields */}
      <div className={`p-4 rounded-2xl space-y-3.5 ${surfaceCard}`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-semibold block">Display Name</label>
            <input
              type="text"
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your display name"
              className={inputClass}
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-sky-400" />
              <span>Profile Accent Color</span>
            </label>
            <div className="flex items-center gap-2 pt-1">
              {PROFILE_ACCENTS.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  title={acc.label}
                  onClick={() => setProfileAccent(acc.id)}
                  className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                    profileAccent === acc.id
                      ? 'border-sky-400 scale-110 ring-2 ring-sky-400/40'
                      : 'border-white/30 opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: acc.color }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-semibold block">Short Biography</label>
          <textarea
            rows={2}
            maxLength={220}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Share a short bio for your POLAR OS identity..."
            className={`${inputClass} resize-none`}
          />
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-sky-400" />
            <span>Profile Theme</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PROFILE_THEMES.map((theme) => (
              <button
                key={theme.id}
                type="button"
                onClick={() => setProfileTheme(theme.id)}
                className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                  theme.previewClass
                } ${
                  profileTheme === theme.id
                    ? 'border-sky-400 ring-2 ring-sky-400/50 shadow-md'
                    : 'border-white/20 opacity-80 hover:opacity-100'
                }`}
              >
                <div className="text-[11px] font-bold truncate">{theme.label}</div>
                <div className="text-[9px] opacity-75 truncate">{theme.subtitle}</div>
              </button>
            ))}
          </div>
        </div>

        {saveError && (
          <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <label className="text-[11px] font-medium text-sky-400 hover:text-sky-300 cursor-pointer flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5" />
            <span>Upload Custom Profile Picture</span>
            <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
          </label>

          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : saveSuccess ? (
              <Check className="w-3.5 h-3.5" />
            ) : null}
            <span>{saveSuccess ? 'Profile Saved' : 'Save Profile'}</span>
          </button>
        </div>
      </div>
    </form>
  );
};
