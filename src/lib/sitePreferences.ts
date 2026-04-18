import { useEffect, useState } from 'react';

export interface SitePreferences {
  notificationSoundsEnabled: boolean;
  siteMusicEnabled: boolean;
  inboxScriptsEnabled: boolean;
  liveToastEnabled: boolean;
}

const STORAGE_KEY = 'site_preferences_v1';

const defaultPreferences: SitePreferences = {
  notificationSoundsEnabled: true,
  siteMusicEnabled: true,
  inboxScriptsEnabled: true,
  liveToastEnabled: true,
};

const normalizePreferences = (value: Partial<SitePreferences> | null | undefined): SitePreferences => ({
  notificationSoundsEnabled: value?.notificationSoundsEnabled ?? defaultPreferences.notificationSoundsEnabled,
  siteMusicEnabled: value?.siteMusicEnabled ?? defaultPreferences.siteMusicEnabled,
  inboxScriptsEnabled: value?.inboxScriptsEnabled ?? defaultPreferences.inboxScriptsEnabled,
  liveToastEnabled: value?.liveToastEnabled ?? defaultPreferences.liveToastEnabled,
});

export const readSitePreferences = (): SitePreferences => {
  if (typeof window === 'undefined') return defaultPreferences;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultPreferences;
    return normalizePreferences(JSON.parse(raw) as Partial<SitePreferences>);
  } catch {
    return defaultPreferences;
  }
};

export const writeSitePreferences = (value: Partial<SitePreferences>) => {
  if (typeof window === 'undefined') return defaultPreferences;
  const next = normalizePreferences({ ...readSitePreferences(), ...value });
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent('site-preferences-change', { detail: next }));
  return next;
};

export const useSitePreferences = () => {
  const [preferences, setPreferences] = useState<SitePreferences>(() => readSitePreferences());

  useEffect(() => {
    const handleChange = (event?: Event) => {
      const detail = (event as CustomEvent<SitePreferences> | undefined)?.detail;
      setPreferences(detail || readSitePreferences());
    };
    window.addEventListener('storage', handleChange);
    window.addEventListener('site-preferences-change', handleChange as EventListener);
    return () => {
      window.removeEventListener('storage', handleChange);
      window.removeEventListener('site-preferences-change', handleChange as EventListener);
    };
  }, []);

  const updatePreferences = (value: Partial<SitePreferences>) => {
    const next = writeSitePreferences(value);
    setPreferences(next);
    return next;
  };

  return { preferences, updatePreferences };
};

export const playInboxSound = (variant: 'notification' | 'message' = 'notification') => {
  if (typeof window === 'undefined') return;
  const prefs = readSitePreferences();
  if (!prefs.notificationSoundsEnabled) return;
  const AudioContextCtor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) return;
  const context = new AudioContextCtor();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = variant === 'message' ? 'triangle' : 'sine';
  oscillator.frequency.value = variant === 'message' ? 760 : 920;
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + (variant === 'message' ? 0.28 : 0.18));
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + (variant === 'message' ? 0.32 : 0.22));
  window.setTimeout(() => {
    void context.close().catch(() => undefined);
  }, 400);
};

