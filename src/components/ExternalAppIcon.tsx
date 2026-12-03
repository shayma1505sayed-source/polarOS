import React, { useState } from 'react';
import {
  Calendar,
  Code2,
  FolderOpen,
  Globe,
  Mail,
  MapPin,
  MessageSquare,
  Music,
  Phone,
  Play,
} from 'lucide-react';
import { ExternalAppEntry } from '../types/os';

interface ExternalAppIconProps {
  entry: ExternalAppEntry;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const ExternalAppIcon: React.FC<ExternalAppIconProps> = ({ entry, size = 'md' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-7 h-7 rounded-lg'
      : size === 'md'
      ? 'w-11 h-11 rounded-xl'
      : size === 'lg'
      ? 'w-13 h-13 rounded-2xl'
      : 'w-15 h-15 rounded-2xl';

  const iconDims =
    size === 'sm' ? 'w-3.5 h-3.5' : size === 'md' ? 'w-5 h-5' : 'w-6 h-6';

  const renderFallbackIcon = () => {
    switch (entry.iconKey) {
      case 'phone':
        return <Phone className={iconDims} />;
      case 'messages':
        return <MessageSquare className={iconDims} />;
      case 'mail':
        return <Mail className={iconDims} />;
      case 'maps':
        return <MapPin className={iconDims} />;
      case 'calendar':
        return <Calendar className={iconDims} />;
      case 'drive':
        return <FolderOpen className={iconDims} />;
      case 'video':
        return <Play className={iconDims} />;
      case 'music':
        return <Music className={iconDims} />;
      case 'code':
        return <Code2 className={iconDims} />;
      default:
        return <Globe className={iconDims} />;
    }
  };

  return (
    <div
      className={`${dims} relative flex items-center justify-center shrink-0 overflow-hidden bg-gradient-to-br from-white via-slate-100 to-sky-100 dark:from-slate-800 dark:via-slate-850 dark:to-slate-900 border border-slate-300/80 dark:border-sky-300/20 shadow-md text-sky-600 dark:text-sky-300`}
    >
      {entry.faviconUrl && !imgFailed ? (
        <img
          src={entry.faviconUrl}
          alt={entry.name}
          onError={() => setImgFailed(true)}
          referrerPolicy="no-referrer"
          className="w-3/5 h-3/5 object-contain"
        />
      ) : (
        renderFallbackIcon()
      )}
    </div>
  );
};
