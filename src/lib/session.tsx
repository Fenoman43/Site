import { createContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from './api';
import type { UserProfile, Follow, TierSetting } from '../types';
import { getHighestQualifiedTier, normalizeRoles } from './roles';

const DEFAULT_TIERS: TierSetting[] = [
  { id: 'tier-uye', slug: 'uye', label: 'Uye', minSeries: 0, minChapters: 0, sortOrder: 1, roles: ['üye'] },
  { id: 'tier-kidemli', slug: 'kidemli', label: 'Kidemli', minSeries: 20, minChapters: 500, sortOrder: 2, roles: ['üye', 'kıdemli'] },
  { id: 'tier-usta', slug: 'usta', label: 'Usta', minSeries: 100, minChapters: 3000, sortOrder: 3, roles: ['üye', 'usta'] },
  { id: 'tier-buyuk-usta', slug: 'buyuk-usta', label: 'Buyuk Usta', minSeries: 250, minChapters: 8000, sortOrder: 4, roles: ['üye', 'usta'] },
];

type SessionContextValue = {
  user: UserProfile | null;
  loading: boolean;
  login: (payload: { email: string; password: string; captchaToken?: string }) => Promise<UserProfile>;
  register: (payload: { email: string; password: string; displayName: string; captchaToken?: string }) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refresh: () => Promise<UserProfile | null>;
  setUser: (user: UserProfile | null) => void;
  follows: Record<string, string>;
  toggleFollow: (seriesId: string, status?: string) => Promise<void>;
};

export const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [follows, setFollows] = useState<Record<string, string>>({});

  const normalizeSessionUser = (rawUser: UserProfile | null, tierSettings?: TierSetting[]) => {
    if (!rawUser) return null;
    const currentRoles = rawUser.roles || [];
    const qualifiedTier = getHighestQualifiedTier(
      { readSeriesCount: rawUser.readSeriesCount, readChaptersCount: rawUser.readChaptersCount },
      tierSettings || DEFAULT_TIERS,
    );
    const hasTier = currentRoles.some((role) => role.toLowerCase() === qualifiedTier.toLowerCase());
    const roles = hasTier ? normalizeRoles(currentRoles) : normalizeRoles([...currentRoles, qualifiedTier]);
    return { ...rawUser, roles };
  };

  const refreshFollows = async (currentUser: UserProfile) => {
    try {
      const response = await api.getMyFollows();
      const followMap: Record<string, string> = {};
      response.items.forEach((item: Follow) => {
        followMap[item.seriesId] = item.status;
      });
      setFollows(followMap);
    } catch {
      // Ignore
    }
  };

  const refresh = async () => {
    try {
      const [{ user: rawUser }, settingsRes] = await Promise.all([
        api.getSession(),
        api.getSettings().catch(() => ({ settings: { systemConfig: {} } as any })),
      ]);
      
      const tierSettings = settingsRes.settings?.systemConfig?.tierSettings || DEFAULT_TIERS;
      let nextUser = rawUser;
      
      if (rawUser) {
        const currentRoles = rawUser.roles || [];
        const normalizedUser = normalizeSessionUser(rawUser, tierSettings)!;
        nextUser = normalizedUser;
        const qualifiedTier = getHighestQualifiedTier(
          { readSeriesCount: rawUser.readSeriesCount, readChaptersCount: rawUser.readChaptersCount },
          tierSettings
        );
        const hasTier = currentRoles.some(r => r.toLowerCase() === qualifiedTier.toLowerCase());
        
        if (!hasTier) {
          // Optionally notify the backend if this is a promotion
          void api.updateMe({ roles: normalizedUser.roles }).catch(() => {});
        }
        
        setUser(nextUser);
        await refreshFollows(nextUser);
      } else {
        setUser(null);
        setFollows({});
      }
      return nextUser;
    } catch {
      setUser(null);
      setFollows({});
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(async () => {
      try {
        const response = await api.getSession();
        const nextUser = normalizeSessionUser(response.user);
        
        setUser((prevUser) => {
          if (!prevUser || !nextUser) {
            if (nextUser && !prevUser) refreshFollows(nextUser);
            if (!nextUser && prevUser) setFollows({});
            return nextUser;
          }
          
          const prevRoles = [...prevUser.roles].sort().join(',');
          const nextRoles = [...nextUser.roles].sort().join(',');
          
          if (prevRoles !== nextRoles) {
            return nextUser;
          }
          
          if (JSON.stringify(prevUser) === JSON.stringify(nextUser)) {
            return prevUser;
          }
          
          return nextUser;
        });
      } catch {
        // ignore background refresh failures
      }
    }, 60000);

    return () => window.clearInterval(timer);
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      user,
      loading,
      setUser,
      refresh,
      follows,
      async toggleFollow(seriesId: string, status = 'reading') {
        const isFollowing = !!follows[seriesId];
        const currentStatus = follows[seriesId];
        if (isFollowing && currentStatus === status) {
          await api.unfollowSeries(seriesId);
          setFollows((prev) => {
            const next = { ...prev };
            delete next[seriesId];
            return next;
          });
        } else {
          await api.followSeries(seriesId, status);
          setFollows((prev) => ({ ...prev, [seriesId]: status }));
        }
      },
      async login(payload) {
        const response = await api.login(payload);
        setUser(response.user);
        await refreshFollows(response.user);
        return response.user;
      },
      async register(payload) {
        const response = await api.register(payload);
        const initialUser = response.user;
        
        // Ensure new users start as "Üye"
        const roles = normalizeRoles(initialUser.roles || ['üye']);
        const nextUser = { ...initialUser, roles };
        
        // Sync with backend immediately to ensure persistence
        void api.updateMe({ roles }).catch(() => {});
        
        setUser(nextUser);
        await refreshFollows(nextUser);
        return nextUser;
      },
      async logout() {
        await api.logout();
        setUser(null);
        setFollows({});
      },
    }),
    [loading, user, follows],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
