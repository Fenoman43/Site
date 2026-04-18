import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import TeamChat from './components/TeamChat';
import ScrollRestorer from './components/ScrollRestorer';
import { Toaster } from 'sonner';
import { cn } from './lib/utils';
import { api } from './lib/api';
import { readSitePreferences, useSitePreferences } from './lib/sitePreferences';
import { SessionProvider } from './lib/session';
import { useSession } from './lib/useSession';
import type { SiteSettings } from './types';
import { canUseUploadStudioRole, isAdminRole } from './lib/roles';

const Home = lazy(() => import('./pages/Home'));
const Manga = lazy(() => import('./pages/Manga'));
const Novel = lazy(() => import('./pages/Novel'));
const Ranking = lazy(() => import('./pages/Ranking'));
const Search = lazy(() => import('./pages/Search'));
const SeriesDetail = lazy(() => import('./pages/SeriesDetail'));
const Reader = lazy(() => import('./pages/Reader'));
const Profile = lazy(() => import('./pages/Profile'));
const MyWorks = lazy(() => import('./pages/MyWorks'));
const Feed = lazy(() => import('./pages/Feed'));
const Library = lazy(() => import('./pages/Library'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));
const AdminReportDetail = lazy(() => import('./pages/AdminReportDetail'));
const AdminCommentDetail = lazy(() => import('./pages/AdminCommentDetail'));
const UploadStudio = lazy(() => import('./pages/UploadStudio'));
const Contact = lazy(() => import('./pages/Contact'));
const Inbox = lazy(() => import('./pages/Inbox'));
const CustomPage = lazy(() => import('./pages/CustomPage'));
const Store = lazy(() => import('./pages/Store'));
const CompletedSeriesSlider = lazy(() => import('./components/CompletedSeriesSlider'));

function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-orange-600 border-t-transparent" />
    </div>
  );
}

function CosmeticStyleMount({ settings }: { settings: SiteSettings | null }) {
  const cssText = useMemo(() => {
    const items = settings?.storeConfig?.catalogItems || [];
    return items
      .filter((item) => item.enabled && item.customCss && item.customCss.trim())
      .map((item) => `/* ${item.title} */\n${item.customCss?.trim()}`)
      .join('\n\n');
  }, [settings]);

  if (!cssText) return null;

  return <style data-codex-cosmetics>{cssText}</style>;
}

function AppShell() {
  const { user, loading } = useSession();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const location = useLocation();
  const isAdminPage = location.pathname.startsWith('/admin');
  const isUploadPage = location.pathname === '/upload';
  const isHomePage = location.pathname === '/';
  const isAdmin = isAdminRole(user);
  const canUpload = canUseUploadStudioRole(user);
  useSitePreferences();

  useEffect(() => {
    api.getSettings().then((response) => setSettings(response.settings)).catch(console.error);
  }, []);

  useEffect(() => {
    if (!settings) return;
    document.title = settings.siteTitleText || settings.siteName || 'Mangarsiv';
    const faviconHref = settings.faviconURL || '';
    let link = document.querySelector("link[rel='icon']") as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    if (faviconHref) link.href = faviconHref;
  }, [settings]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const applyAudioState = () => {
      const prefs = readSitePreferences();
      document.documentElement.dataset.siteMusicEnabled = prefs.siteMusicEnabled ? 'true' : 'false';
      document.querySelectorAll('audio, video').forEach((node) => {
        const media = node as HTMLMediaElement;
        const mediaType = media.dataset.siteAudioType || 'music';
        if (mediaType !== 'notification' && !prefs.siteMusicEnabled) {
          media.muted = true;
          media.pause?.();
        } else if (mediaType === 'notification' && prefs.notificationSoundsEnabled) {
          media.muted = false;
        }
      });
    };

    applyAudioState();

    const mediaProto = HTMLMediaElement.prototype as HTMLMediaElement & {
      __codexPatchedPlay?: boolean;
      __codexOriginalPlay?: HTMLMediaElement['play'];
    };

    if (!mediaProto.__codexPatchedPlay) {
      mediaProto.__codexPatchedPlay = true;
      mediaProto.__codexOriginalPlay = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function playPatched(...args) {
        const prefs = readSitePreferences();
        const mediaType = this.dataset.siteAudioType || 'music';
        if (mediaType === 'notification' && !prefs.notificationSoundsEnabled) {
          this.pause?.();
          return Promise.resolve();
        }
        if (mediaType !== 'notification' && !prefs.siteMusicEnabled) {
          this.muted = true;
          this.pause?.();
          return Promise.resolve();
        }
        return mediaProto.__codexOriginalPlay!.apply(this, args);
      };
    }

    const OriginalAudio = window.Audio;
    if (!(window as typeof window & { __codexPatchedAudio?: boolean }).__codexPatchedAudio) {
      (window as typeof window & { __codexPatchedAudio?: boolean }).__codexPatchedAudio = true;
      const PatchedAudio = function PatchedAudio(src?: string) {
        const audio = new OriginalAudio(src);
        if (!audio.dataset.siteAudioType) {
          audio.dataset.siteAudioType = 'music';
        }
        const prefs = readSitePreferences();
        if (!prefs.siteMusicEnabled) {
          audio.muted = true;
        }
        return audio;
      } as unknown as typeof Audio;
      PatchedAudio.prototype = OriginalAudio.prototype;
      window.Audio = PatchedAudio;
    }

    const handlePreferenceChange = () => applyAudioState();
    window.addEventListener('site-preferences-change', handlePreferenceChange);
    return () => {
      window.removeEventListener('site-preferences-change', handlePreferenceChange);
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-orange-600 border-t-transparent" />
      </div>
    );
  }

  if (settings?.maintenanceMode && !isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center space-y-6 bg-black p-6 text-center text-white">
        <div className="flex h-24 w-24 animate-pulse items-center justify-center rounded-full bg-orange-600/20">
          <AlertCircle size={48} className="text-orange-600" />
        </div>
        <div className="space-y-2">
          <h1 className="text-4xl font-black uppercase tracking-tighter italic">Bakim Modu</h1>
          <p className="max-w-md text-white/50">Sistem kisa sureligine bakimda. Lutfen biraz sonra tekrar dene.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-black font-sans text-white selection:bg-orange-600 selection:text-white">
      <CosmeticStyleMount settings={settings} />
      {!isHomePage && <Navbar />}
      <main
        className={cn(
          'w-full flex-1 overflow-x-hidden',
          isHomePage ? 'max-w-none p-0' : isAdminPage ? 'p-0' : 'page-shell',
        )}
      >
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/manga" element={<Manga />} />
            <Route path="/novel" element={<Novel />} />
            <Route path="/ranking" element={<Ranking />} />
            <Route path="/feed" element={<Feed />} />
            <Route path="/search" element={<Search />} />
            <Route path="/series/:id" element={<SeriesDetail />} />
            <Route path="/read/:seriesId/:chapterId" element={<Reader />} />
            <Route path="/upload" element={user && canUpload ? <UploadStudio /> : <Navigate to="/" replace />} />
            <Route path="/profile" element={user ? <Profile /> : <Navigate to="/" replace />} />
            <Route path="/works" element={user ? <MyWorks /> : <Navigate to="/" replace />} />
            <Route path="/library" element={user ? <Library /> : <Navigate to="/" replace />} />
            <Route path="/store" element={user ? <Store /> : <Navigate to="/" replace />} />
            <Route path="/inbox" element={user ? <Inbox /> : <Navigate to="/" replace />} />
            <Route path="/admin" element={isAdmin ? <AdminPanel /> : <Navigate to="/" replace />} />
            <Route path="/admin/reports/:id" element={isAdmin ? <AdminReportDetail /> : <Navigate to="/" replace />} />
            <Route path="/admin/comments/:id" element={isAdmin ? <AdminCommentDetail /> : <Navigate to="/" replace />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/pages/:slug" element={<CustomPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      {!isAdminPage && !isUploadPage && !isHomePage && <Footer />}
      <TeamChat />
      <Toaster position="bottom-right" theme="dark" />
    </div>
  );
}

import UserCardModal from './components/UserCardModal';
import { ConfirmProvider } from './components/ConfirmContext';

export default function App() {
  return (
    <Router>
      <SessionProvider>
        <ConfirmProvider>
          <ScrollRestorer />
          <AppShell />
          <UserCardModal />
        </ConfirmProvider>
      </SessionProvider>
    </Router>
  );
}
