import { useCallback, useEffect, useState } from 'react';

export type DetectedOSType = 'Android' | 'iOS' | 'macOS' | 'Windows' | 'ChromeOS' | 'Linux' | 'Unknown';
export type FormFactor = 'Phone' | 'Tablet' | 'Desktop';
export type PermissionStatusValue = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface RelatedInstalledApp {
  id?: string;
  platform: string;
  url?: string;
  version?: string;
}

export interface DeviceInfo {
  osType: DetectedOSType;
  formFactor: FormFactor;
  browserEngine: string;
  cpuCores: number;
  deviceMemoryGb: number | null;
  screenResolution: string;
  supportsStandalone: boolean;
  isStandalone: boolean;
  supportsFullscreen: boolean;
  isFullscreen: boolean;
  supportsNotifications: boolean;
  supportsProtocolHandler: boolean;
  batteryLevel: number | null;
  batteryCharging: boolean | null;
}

function detectPlatform(): Omit<DeviceInfo, 'isFullscreen' | 'batteryLevel' | 'batteryCharging'> {
  if (typeof window === 'undefined') {
    return {
      osType: 'Unknown',
      formFactor: 'Desktop',
      browserEngine: 'Unknown',
      cpuCores: 4,
      deviceMemoryGb: null,
      screenResolution: '1280x720',
      supportsStandalone: false,
      isStandalone: false,
      supportsFullscreen: false,
      supportsNotifications: false,
      supportsProtocolHandler: false,
    };
  }

  const ua = navigator.userAgent;
  const platform = navigator.platform || '';

  let osType: DetectedOSType = 'Unknown';
  if (/android/i.test(ua)) osType = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua) || (platform === 'MacIntel' && navigator.maxTouchPoints > 1))
    osType = 'iOS';
  else if (/CrOS/i.test(ua)) osType = 'ChromeOS';
  else if (/Win/i.test(platform) || /Windows/i.test(ua)) osType = 'Windows';
  else if (/Mac/i.test(platform) || /Macintosh/i.test(ua)) osType = 'macOS';
  else if (/Linux/i.test(platform) || /Linux/i.test(ua)) osType = 'Linux';

  let formFactor: FormFactor = 'Desktop';
  if (osType === 'Android' || osType === 'iOS') {
    formFactor = Math.min(window.innerWidth, window.innerHeight) >= 600 ? 'Tablet' : 'Phone';
  }

  let browserEngine = 'Web Browser';
  if (/Edg\//i.test(ua)) browserEngine = 'Microsoft Edge';
  else if (/Chrome\//i.test(ua) && !/Edg/i.test(ua)) browserEngine = 'Chrome / Chromium';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browserEngine = 'Apple Safari';
  else if (/Firefox\//i.test(ua)) browserEngine = 'Mozilla Firefox';

  const nav = navigator as unknown as {
    deviceMemory?: number;
    standalone?: boolean;
    registerProtocolHandler?: unknown;
  };

  return {
    osType,
    formFactor,
    browserEngine,
    cpuCores: navigator.hardwareConcurrency || 4,
    deviceMemoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    screenResolution: `${window.screen.width} × ${window.screen.height}`,
    supportsStandalone:
      'serviceWorker' in navigator && (osType !== 'iOS' || browserEngine === 'Apple Safari'),
    isStandalone:
      window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true,
    supportsFullscreen: Boolean(document.documentElement?.requestFullscreen),
    supportsNotifications: typeof Notification !== 'undefined',
    supportsProtocolHandler: typeof nav.registerProtocolHandler === 'function',
  };
}

export function useDeviceIntegration() {
  const [info, setInfo] = useState<DeviceInfo>(() => ({
    ...detectPlatform(),
    isFullscreen: typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false,
    batteryLevel: null,
    batteryCharging: null,
  }));

  const [permissions, setPermissions] = useState<{
    notifications: PermissionStatusValue;
    geolocation: PermissionStatusValue;
    camera: PermissionStatusValue;
    microphone: PermissionStatusValue;
  }>({
    notifications: 'prompt',
    geolocation: 'prompt',
    camera: 'prompt',
    microphone: 'prompt',
  });

  const [relatedApps, setRelatedApps] = useState<RelatedInstalledApp[]>([]);
  const [relatedAppsSupported, setRelatedAppsSupported] = useState(false);

  const refreshPermissions = useCallback(async () => {
    const next = {
      notifications: (typeof Notification !== 'undefined'
        ? Notification.permission === 'default'
          ? 'prompt'
          : Notification.permission
        : 'unsupported') as PermissionStatusValue,
      geolocation: 'prompt' as PermissionStatusValue,
      camera: 'prompt' as PermissionStatusValue,
      microphone: 'prompt' as PermissionStatusValue,
    };

    if (navigator.permissions?.query) {
      const checks: Array<['geolocation' | 'camera' | 'microphone', PermissionName]> = [
        ['geolocation', 'geolocation'],
        ['camera', 'camera' as PermissionName],
        ['microphone', 'microphone' as PermissionName],
      ];
      await Promise.allSettled(
        checks.map(async ([key, name]) => {
          try {
            const status = await navigator.permissions.query({ name });
            next[key] = status.state as PermissionStatusValue;
          } catch {
            // Browser does not expose this query name
          }
        })
      );
    }

    setPermissions(next);
  }, []);

  const checkRelatedApps = useCallback(async () => {
    const nav = navigator as unknown as {
      getInstalledRelatedApps?: () => Promise<RelatedInstalledApp[]>;
    };
    if (typeof nav.getInstalledRelatedApps === 'function') {
      setRelatedAppsSupported(true);
      try {
        const list = await nav.getInstalledRelatedApps();
        setRelatedApps(Array.isArray(list) ? list : []);
      } catch {
        setRelatedApps([]);
      }
    } else {
      setRelatedAppsSupported(false);
    }
  }, []);

  useEffect(() => {
    refreshPermissions();
    checkRelatedApps();

    const onFsChange = () => {
      setInfo((prev) => ({ ...prev, isFullscreen: Boolean(document.fullscreenElement) }));
    };
    document.addEventListener('fullscreenchange', onFsChange);

    const nav = navigator as unknown as {
      getBattery?: () => Promise<{ level: number; charging: boolean }>;
    };
    if (typeof nav.getBattery === 'function') {
      nav
        .getBattery()
        .then((bat) => {
          setInfo((prev) => ({
            ...prev,
            batteryLevel: Math.round(bat.level * 100),
            batteryCharging: bat.charging,
          }));
        })
        .catch(() => {});
    }

    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [checkRelatedApps, refreshPermissions]);

  const requestNotifications = async (): Promise<PermissionStatusValue> => {
    if (typeof Notification === 'undefined') return 'unsupported';
    try {
      const result = await Notification.requestPermission();
      await refreshPermissions();
      return (result === 'default' ? 'prompt' : result) as PermissionStatusValue;
    } catch {
      return 'denied';
    }
  };

  const requestGeolocation = async (): Promise<PermissionStatusValue> => {
    if (!navigator.geolocation) return 'unsupported';
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async () => {
          await refreshPermissions();
          resolve('granted');
        },
        async (err) => {
          await refreshPermissions();
          resolve(err.code === err.PERMISSION_DENIED ? 'denied' : 'prompt');
        },
        { timeout: 6000 }
      );
    });
  };

  const requestMediaPermission = async (kind: 'camera' | 'microphone'): Promise<PermissionStatusValue> => {
    if (!navigator.mediaDevices?.getUserMedia) return 'unsupported';
    try {
      const stream = await navigator.mediaDevices.getUserMedia(
        kind === 'camera' ? { video: true } : { audio: true }
      );
      stream.getTracks().forEach((t) => t.stop());
      await refreshPermissions();
      return 'granted';
    } catch {
      await refreshPermissions();
      return 'denied';
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      return true;
    } catch {
      return false;
    }
  };

  return {
    info,
    permissions,
    relatedApps,
    relatedAppsSupported,
    refreshPermissions,
    checkRelatedApps,
    requestNotifications,
    requestGeolocation,
    requestMediaPermission,
    toggleFullscreen,
  };
}
