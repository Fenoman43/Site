import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, Book, BookOpen, FolderKanban, Gift, Image as ImageIcon, LogIn, LogOut, Mail, Menu, PlusCircle, Search, Settings, Shield, User, Users, X } from 'lucide-react';
import { openUserCard } from './UserCardModal';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { canUseUploadStudioRole, formatDisplayRoles, isAdminRole, shouldShowTier } from '../lib/roles';
import { ApiError, api } from '../lib/api';
import { playInboxSound, useSitePreferences } from '../lib/sitePreferences';
import { useSession } from '../lib/useSession';
import type { CustomPage, InboxItem, SiteSettings } from '../types';
import { cn } from '../lib/utils';
import UserAvatar from './UserAvatar';
import { InventorySlideOver } from './UserInventory';
import { ShoppingBag } from 'lucide-react';
// import TurnstileWidget from './TurnstileWidget';

type AuthMode = 'login' | 'register';
type InboxKind = 'notification' | 'message';
const getPageHref = (page: CustomPage) => `/pages/${encodeURIComponent(page.slug || page.id)}`;

function InboxDropdown({
  label,
  kind,
  items,
  unreadCount,
  isOpen,
  onToggle,
  onClose,
  onItemClick,
  onMarkAllRead,
  viewAllHref,
}: {
  label: string;
  kind: InboxKind;
  items: InboxItem[];
  unreadCount: number;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onItemClick: (item: InboxItem) => void;
  onMarkAllRead: () => void;
  viewAllHref: string;
}) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className="relative rounded-full border border-white/10 bg-white/5 p-2.5 text-white/70 transition-colors hover:border-orange-600/40 hover:text-white"
        title={label}
      >
        {kind === 'notification' ? <Bell size={18} /> : <Mail size={18} />}
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-orange-600 px-1.5 py-0.5 text-center text-[9px] font-black text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={onClose} />
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              className="absolute right-0 top-full z-50 mt-3 w-[min(92vw,24rem)] overflow-hidden rounded-[1.75rem] border border-white/10 bg-zinc-950 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/5 px-5 py-4">
                <div>
                  <div className="text-xs font-black uppercase tracking-widest text-white">{label}</div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">{unreadCount} okunmamis</div>
                </div>
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="rounded-full border border-white/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-white/60 hover:border-orange-600/40 hover:text-white"
                >
                  Tumunu oku
                </button>
              </div>

              <div className="max-h-[26rem] overflow-y-auto">
                {items.length === 0 ? (
                  <div className="px-5 py-8 text-center text-xs font-bold uppercase tracking-widest text-white/35">Bos</div>
                ) : (
                  items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onItemClick(item)}
                      className={cn(
                        'block w-full border-b border-white/5 px-5 py-4 text-left transition-colors hover:bg-white/[0.04]',
                        !item.isRead && 'bg-orange-600/5',
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="line-clamp-1 text-sm font-black uppercase tracking-wide text-white">{item.title}</div>
                          <div className="mt-2 line-clamp-3 whitespace-pre-wrap break-words text-xs leading-6 text-white/60">{item.body}</div>
                        </div>
                        {!item.isRead && <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-orange-500" />}
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-3">
                        <span className="rounded-full border border-white/10 px-2 py-1 text-[9px] font-black uppercase tracking-widest text-white/40">
                          {item.category.replaceAll('_', ' ')}
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-white/30">
                          {new Date(item.createdAt).toLocaleString('tr-TR')}
                        </span>
                      </div>
                    </button>
                  ))
                )}
              </div>
              <div className="border-t border-white/5 px-5 py-3">
                <Link to={viewAllHref} onClick={onClose} className="block rounded-2xl border border-white/10 px-4 py-3 text-center text-[10px] font-black uppercase tracking-widest text-white/65 hover:border-orange-600/40 hover:text-white">
                  Tumunu Gor
                </Link>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function QuickSettingsDropdown({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { preferences, updatePreferences } = useSitePreferences();
  const items = [
    {
      key: 'notificationSoundsEnabled' as const,
      title: 'Bildirim Sesi',
      description: 'Yeni bildirim ve mesaj geldiginde kisa ses calar.',
    },
    {
      key: 'siteMusicEnabled' as const,
      title: 'Site Muzigi',
      description: 'Site icindeki muzik ve otomatik ses oynatmalari acik kalir.',
    },
    {
      key: 'liveToastEnabled' as const,
      title: 'Canli Uyari',
      description: 'Yeni kayit geldiginde sag altta anlik uyari gorunur.',
    },
    {
      key: 'inboxScriptsEnabled' as const,
      title: 'Ozel Komutlar',
      description: 'Inbox icindeki ozel JS calissin. Kapatirsan gorunmez ses kodlari da durur.',
    },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            className="absolute right-0 top-full z-50 mt-3 w-[min(92vw,22rem)] overflow-hidden rounded-[1.75rem] border border-white/10 bg-zinc-950 shadow-2xl"
          >
            <div className="border-b border-white/5 px-5 py-4">
              <div className="text-xs font-black uppercase tracking-widest text-white">Hizli Ayarlar</div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/35">Bildirim ve oynatma kontrolu</div>
            </div>
            <div className="space-y-2 px-3 py-3">
              {items.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => updatePreferences({ [item.key]: !preferences[item.key] })}
                  className="flex w-full items-start justify-between gap-3 rounded-2xl border border-white/5 bg-white/[0.03] px-4 py-3 text-left hover:border-orange-600/30"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-black uppercase tracking-widest text-white">{item.title}</div>
                    <div className="mt-1 text-[10px] leading-5 text-white/45">{item.description}</div>
                  </div>
                  <span className={cn('mt-0.5 inline-flex min-w-16 justify-center rounded-full px-2 py-1 text-[9px] font-black uppercase tracking-widest', preferences[item.key] ? 'bg-emerald-600/20 text-emerald-300' : 'bg-white/10 text-white/45')}>
                    {preferences[item.key] ? 'Acik' : 'Kapali'}
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function AuthModal({ mode: initialMode, onClose, onSuccess }: { mode: AuthMode; onClose: () => void; onSuccess: () => void }) {
  const { login, register } = useSession();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [loading, setLoading] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedAgreement, setAcceptedAgreement] = useState(false);
  const [showAgreement, setShowAgreement] = useState(false);
  // const [captchaToken, setCaptchaToken] = useState('');
  // const [captchaVisible, setCaptchaVisible] = useState(mode === 'register');
  // const [captchaRefreshKey, setCaptchaRefreshKey] = useState(0);
  // const turnstileSiteKey = String(import.meta.env.VITE_TURNSTILE_SITE_KEY || '');

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    try {
      if (mode === 'login') {
        // if (captchaVisible && !captchaToken) {
        //   toast.error('Lutfen captcha dogrulamasi yap.');
        //   setLoading(false);
        //   return;
        // }
        await login({ email, password, captchaToken: undefined });
        toast.success('Giris basarili.');
      } else {
        if (!acceptedAgreement) {
          toast.error('Uyelik sozlesmesini kabul etmelisin.');
          setLoading(false);
          return;
        }
        // if (!captchaToken) {
        //   toast.error('Uyelik icin captcha dogrulamasi gerekli.');
        //   setLoading(false);
        //   return;
        // }
        await register({ email, password, displayName, captchaToken: undefined as any });
        toast.success('Hesap olusturuldu.');
      }
      onSuccess();
    } catch (error) {
      if (error instanceof ApiError && error.payload?.captchaRequired) {
        // setCaptchaVisible(true);
        // setCaptchaRefreshKey((prev) => prev + 1);
        // setCaptchaToken('');
      }
      const message = error instanceof Error ? error.message : 'Islem basarisiz.';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[120] flex items-center justify-center overflow-hidden p-3 sm:p-6">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
        <motion.form
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.96 }}
          onSubmit={handleSubmit}
          className="relative z-10 flex h-[75vh] w-[75vw] max-h-[75vh] max-w-[75vw] min-w-[min(92vw,24rem)] flex-col space-y-5 overflow-y-auto rounded-[2.5rem] border border-white/10 bg-[#0a0a0a] p-8"
        >
          <div className="flex items-center justify-between">
            <div className="flex gap-4 border-b border-white/10 w-full mb-2">
              <button 
                type="button" 
                onClick={() => setMode('login')}
                className={cn(
                  "pb-4 text-sm font-black uppercase tracking-widest transition-all relative",
                  mode === 'login' ? "text-orange-500" : "text-white/40 hover:text-white"
                )}
              >
                Giris Yap
                {mode === 'login' && <motion.div layoutId="auth-tab" className="absolute bottom-0 left-0 right-0 h-1 bg-orange-500 rounded-full" />}
              </button>
              <button 
                type="button" 
                onClick={() => setMode('register')}
                className={cn(
                  "pb-4 text-sm font-black uppercase tracking-widest transition-all relative",
                  mode === 'register' ? "text-orange-500" : "text-white/40 hover:text-white"
                )}
              >
                Uye Ol
                {mode === 'register' && <motion.div layoutId="auth-tab" className="absolute bottom-0 left-0 right-0 h-1 bg-orange-500 rounded-full" />}
              </button>
            </div>
            <button type="button" onClick={onClose} className="rounded-full p-2 text-white/40 hover:bg-white/5 hover:text-white mb-6">
              <X size={18} />
            </button>
          </div>

          {mode === 'register' && (
            <>
              <input
                required
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="Kullanici adi"
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600"
              />
              <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-white/70">
                <input type="checkbox" checked={acceptedAgreement} onChange={(event) => setAcceptedAgreement(event.target.checked)} className="mt-1" />
                <span>
                  <button type="button" onClick={() => setShowAgreement(true)} className="font-black uppercase tracking-widest text-orange-400">
                    Kullanici uyelik sozlesmesini
                  </button>{' '}
                  kabul ediyorum.
                </span>
              </label>
            </>
          )}

          <input
            required
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="E-posta"
            className="w-full rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600"
          />
          <input
            required
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Sifre"
            className="w-full rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600"
          />
          {/* {(mode === 'register' || captchaVisible) && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <TurnstileWidget
                siteKey={turnstileSiteKey}
                refreshKey={captchaRefreshKey}
                onToken={(token) => setCaptchaToken(token)}
              />
            </div>
          )} */}

          <button type="submit" disabled={loading} className="w-full rounded-2xl bg-orange-600 px-6 py-4 text-sm font-black uppercase tracking-[0.28em] text-white hover:bg-orange-700 disabled:opacity-60">
            {loading ? 'ISLENIYOR...' : mode === 'login' ? 'GIRIS YAP' : 'HESAP OLUSTUR'}
          </button>
        </motion.form>
        <AnimatePresence>
          {showAgreement && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-20 flex items-center justify-center p-3 sm:p-6">
              <button type="button" onClick={() => setShowAgreement(false)} className="absolute inset-0 bg-black/80" />
              <motion.div initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.96 }} className="relative z-10 flex h-[75vh] w-[75vw] max-h-[75vh] max-w-[75vw] min-w-[min(92vw,24rem)] flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-[#0a0a0a] p-5 sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="text-lg font-black uppercase italic text-white">Kullanici Uyelik Sozlesmesi</div>
                  <button type="button" onClick={() => setShowAgreement(false)} className="rounded-full bg-white/10 p-2 text-white/70">
                    <X size={16} />
                  </button>
                </div>
                <div className="overflow-y-auto pr-2 text-sm leading-7 text-white/70">
                  <div className="space-y-4 whitespace-pre-line">
                    {'KULLANICI ÜYELİK SÖZLEŞMESİ\n\nTaraflar\nBu sözleşme, platforma üye olan kullanıcı (“Kullanıcı”) ile platform sahibi (“Platform”) arasında akdedilmiştir.\nÜyelik ve Hesap\nKullanıcı, üyelik oluştururken verdiği bilgilerin doğru olduğunu kabul eder. Hesap güvenliğinden kullanıcı sorumludur. Hesap paylaşımı yasaktır.\nKullanım Kuralları\nKullanıcı aşağıdaki eylemleri gerçekleştiremez:\nHukuka aykırı içerik paylaşmak\nBaşkalarına ait içerikleri izinsiz yayınlamak\nHakaret, tehdit, taciz veya nefret söylemi içeren içerikler paylaşmak\nSpam, reklam veya yanıltıcı içerik üretmek\nPlatform sistemine zarar verecek girişimlerde bulunmak\nİçerik Sorumluluğu\nPlatformda paylaşılan tüm içeriklerden yalnızca kullanıcı sorumludur. Platform, içerikleri önceden kontrol etmek zorunda değildir.\nTelif Hakları\nKullanıcı, paylaştığı içeriklerin kendisine ait olduğunu veya gerekli haklara sahip olduğunu kabul eder. Telif ihlali durumunda tüm sorumluluk kullanıcıya aittir.\nPlatform Hakları\nPlatform aşağıdaki haklara sahiptir:\nİçerikleri kaldırmak veya düzenlemek\nKullanıcıyı geçici veya kalıcı olarak banlamak\nHesapları askıya almak veya silmek\nGerekli gördüğünde içeriklere erişimi sınırlamak\n\nBu işlemler için önceden bildirim zorunlu değildir.\n\nBan ve Yaptırımlar\nKurallara aykırı davranan kullanıcılar:\nUyarılabilir\nGeçici olarak uzaklaştırılabilir\nKalıcı olarak platformdan çıkarılabilir\n\nTekrarlayan ihlallerde doğrudan kalıcı ban uygulanabilir.\n\nHizmet Değişiklikleri\nPlatform, hizmetlerini dilediği zaman değiştirme, durdurma veya sonlandırma hakkına sahiptir.\nSorumluluk Reddi\nPlatform, kullanıcı içeriklerinden doğabilecek zararlardan sorumlu değildir.\nSözleşme Değişikliği\nPlatform, bu sözleşmeyi güncelleme hakkına sahiptir. Güncellenmiş hali platformda yayınlandığı anda yürürlüğe girer.\nYürürlük\nKullanıcı, üyelik oluşturduğu anda bu sözleşmeyi kabul etmiş sayılır.'}
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AnimatePresence>
  );
}

export default function Navbar() {
  const { user, logout } = useSession();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [pages, setPages] = useState<CustomPage[]>([]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [openInbox, setOpenInbox] = useState<InboxKind | null>(null);
  const [isQuickSettingsOpen, setIsQuickSettingsOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [notificationItems, setNotificationItems] = useState<InboxItem[]>([]);
  const [messageItems, setMessageItems] = useState<InboxItem[]>([]);
  const seenInboxIdsRef = useRef<{ notification: string[]; message: string[] }>({ notification: [], message: [] });
  const navigate = useNavigate();
  const { preferences } = useSitePreferences();

  useEffect(() => {
    api.getSettings().then((response) => setSettings(response.settings)).catch(console.error);
    api.getPages().then((response) => setPages(response.items)).catch(console.error);
  }, []);

  useEffect(() => {
    if (!settings) return;
    document.title = settings.siteTitleText || settings.siteName || 'Mangarsiv';
    if (settings.faviconURL) {
      let favicon = document.querySelector("link[rel='icon']") as HTMLLinkElement | null;
      if (!favicon) {
        favicon = document.createElement('link');
        favicon.rel = 'icon';
        document.head.appendChild(favicon);
      }
      favicon.href = settings.faviconURL;
    }
  }, [settings]);

  useEffect(() => {
    if (!user) {
      setNotificationItems([]);
      setMessageItems([]);
      return;
    }

    const loadInbox = async () => {
      try {
        const [notificationsRes, messagesRes] = await Promise.all([
          api.getInbox({ kind: 'notification', limit: 12 }),
          api.getInbox({ kind: 'message', limit: 12 }),
        ]);
        const nextNotificationIds = notificationsRes.items.map((item) => item.id);
        const nextMessageIds = messagesRes.items.map((item) => item.id);
        const newNotification = notificationsRes.items.find((item) => !seenInboxIdsRef.current.notification.includes(item.id));
        const newMessage = messagesRes.items.find((item) => !seenInboxIdsRef.current.message.includes(item.id));
        setNotificationItems(notificationsRes.items);
        setMessageItems(messagesRes.items);
        if (seenInboxIdsRef.current.notification.length > 0 && newNotification) {
          if (preferences.liveToastEnabled) {
          toast.info(newNotification.title);
          }
          playInboxSound('notification');
        }
        if (seenInboxIdsRef.current.message.length > 0 && newMessage) {
          if (preferences.liveToastEnabled) {
          toast.success(newMessage.title);
          }
          playInboxSound('message');
        }
        seenInboxIdsRef.current = {
          notification: nextNotificationIds,
          message: nextMessageIds,
        };
      } catch (error) {
        console.error(error);
      }
    };

    void loadInbox();
    const timer = window.setInterval(() => {
      void loadInbox();
    }, 60000);

    const handleOpenAuth = (e: any) => {
      setAuthMode(e.detail?.mode || 'login');
    };
    window.addEventListener('open-auth-modal', handleOpenAuth);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('open-auth-modal', handleOpenAuth);
    };
  }, [preferences.liveToastEnabled, user]);

  const isAdmin = isAdminRole(user);
  const canUpload = canUseUploadStudioRole(user);
  const siteName = settings?.siteName || 'Mangarsiv';
  const [firstPart, ...rest] = siteName.split(' ');
  const notificationUnreadCount = useMemo(() => notificationItems.filter((item) => !item.isRead).length, [notificationItems]);
  const messageUnreadCount = useMemo(() => messageItems.filter((item) => !item.isRead).length, [messageItems]);
  const navPages = useMemo(() => pages.filter((item) => item.isPublished && (item.location === 'nav' || item.location === 'header')), [pages]);

  const markAllRead = async (kind: InboxKind) => {
    try {
      await api.markInboxReadAll(kind);
      if (kind === 'notification') {
        setNotificationItems((current) => current.map((item) => ({ ...item, isRead: true })));
      } else {
        setMessageItems((current) => current.map((item) => ({ ...item, isRead: true })));
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Bildirimler guncellenemedi.');
    }
  };

  const handleInboxItemClick = async (item: InboxItem) => {
    try {
      if (!item.isRead) {
        await api.markInboxRead(item.id);
        if (item.kind === 'notification') {
          setNotificationItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, isRead: true } : entry)));
        } else {
          setMessageItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, isRead: true } : entry)));
        }
      }

      // Execute custom JS if present and allowed by user settings
      if (item.jsCode && preferences.inboxScriptsEnabled) {
        try {
          const fn = new Function(item.jsCode);
          fn();
        } catch (jsErr) {
          console.error('[NavbarJS] Execution failed:', jsErr);
        }
      }
    } catch (error) {
      console.error(error);
    } finally {
      setOpenInbox(null);
      setIsQuickSettingsOpen(false);
      
      if (item.kind === 'message') {
        // Messages always go to the general inbox
        navigate('/inbox?kind=message');
        return;
      }

      // Notifications only navigate if they are of certain types
      const allowedCategories = ['comment_reply', 'post_comment', 'new_chapter', 'feed_activity'];
      if (item.linkUrl && allowedCategories.includes(item.category)) {
        navigate(item.linkUrl);
      }
    }
  };

  return (
    <>
      <nav className="sticky top-0 z-50 border-b border-white/10 bg-black/90 px-3 py-3 backdrop-blur-xl sm:px-4 md:px-6 md:py-4">
        <div className="site-shell flex items-center justify-between gap-3 lg:gap-4">
          <Link to="/" className="group flex shrink-0 items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-orange-600 transition-transform group-hover:rotate-12 md:h-10 md:w-10">
              {settings?.logoURL ? <img src={settings.logoURL} alt={siteName} className="h-full w-full object-cover" /> : <Book className="text-white" size={20} />}
            </div>
            <span className="text-xl font-black uppercase italic tracking-tighter text-white md:text-2xl">
              {firstPart}
              <span className="text-orange-600">{rest.length > 0 ? ` ${rest.join(' ')}` : ''}</span>
            </span>
          </Link>

          <div className="group relative hidden shrink-0 xl:flex xl:w-[15rem] 2xl:w-[21rem]">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 transition-colors group-focus-within:text-orange-600" size={18} />
            <input
              type="text"
              placeholder="Seri ara..."
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  navigate(`/search?q=${(event.target as HTMLInputElement).value}`);
                }
              }}
              className="w-full rounded-full border border-white/10 bg-white/5 py-2.5 pl-12 pr-4 text-sm transition-all focus:border-orange-600 focus:bg-white/10 focus:outline-none"
            />
          </div>

          <div className="hidden items-center gap-2 lg:flex 2xl:gap-6">
            <Link to="/feed" title="Akış" className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-black uppercase italic tracking-widest text-white/60 transition-colors hover:bg-white/5 hover:text-white 2xl:h-auto 2xl:w-auto 2xl:gap-2 2xl:rounded-none">
              <Users size={16} />
              <span className="hidden whitespace-nowrap 2xl:inline">Akış</span>
            </Link>
            <Link to="/manga" title="Manga" className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-black uppercase italic tracking-widest text-white/60 transition-colors hover:bg-white/5 hover:text-white 2xl:h-auto 2xl:w-auto 2xl:gap-2 2xl:rounded-none">
              <ImageIcon size={16} />
              <span className="hidden whitespace-nowrap 2xl:inline">Manga</span>
            </Link>
            <Link to="/novel" title="Novel" className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-black uppercase italic tracking-widest text-white/60 transition-colors hover:bg-white/5 hover:text-white 2xl:h-auto 2xl:w-auto 2xl:gap-2 2xl:rounded-none">
              <Book size={16} />
              <span className="hidden whitespace-nowrap 2xl:inline">Novel</span>
            </Link>
            <Link to="/contact" title="Iletisim" className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-black uppercase italic tracking-widest text-white/60 transition-colors hover:bg-white/5 hover:text-white 2xl:h-auto 2xl:w-auto 2xl:gap-2 2xl:rounded-none">
              <Mail size={16} />
              <span className="hidden whitespace-nowrap 2xl:inline">Iletisim</span>
            </Link>
            {navPages.map((page) => (
              <Link key={page.id} to={getPageHref(page)} className="hidden whitespace-nowrap text-xs font-black uppercase italic tracking-widest text-white/60 transition-colors hover:text-white 2xl:inline-flex">
                {page.title}
              </Link>
            ))}
            {isAdmin && (
              <Link to="/admin" className="rounded-full p-2 text-orange-600 transition-colors hover:bg-orange-600/10" title="Admin paneli">
                <Shield size={20} />
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2 md:gap-3 xl:gap-4">
            <button type="button" onClick={() => setIsMenuOpen((current) => !current)} className="rounded-full p-2 text-white/70 lg:hidden">
              {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>

            {user ? (
              <div className="relative flex items-center gap-2 md:gap-4">
                {canUpload && (
                  <Link to="/upload" className="icon-action hidden rounded-full bg-orange-600 px-3 py-2 text-[10px] font-black uppercase italic tracking-widest text-white shadow-lg shadow-orange-600/20 transition-all hover:bg-orange-700 sm:flex 2xl:px-4">
                    <PlusCircle size={14} />
                    <span className="action-text hidden 2xl:inline">Yukle</span>
                  </Link>
                )}

                <Link to="/store" className="icon-action hidden rounded-full border border-orange-600/30 px-3 py-2 text-[10px] font-black uppercase italic tracking-widest text-orange-400 transition-all hover:bg-orange-600/10 sm:flex 2xl:px-4">
                  <Gift size={14} />
                  <span className="action-text hidden 2xl:inline">Magaza</span>
                </Link>

                <InboxDropdown
                  label="Bildirimler"
                  kind="notification"
                  items={notificationItems}
                  unreadCount={notificationUnreadCount}
                  isOpen={openInbox === 'notification'}
                  onToggle={() => setOpenInbox((current) => (current === 'notification' ? null : 'notification'))}
                  onClose={() => setOpenInbox(null)}
                  onItemClick={(item) => void handleInboxItemClick(item)}
                  onMarkAllRead={() => void markAllRead('notification')}
                  viewAllHref="/inbox?kind=notification"
                />

                <InboxDropdown
                  label="Mesajlar"
                  kind="message"
                  items={messageItems}
                  unreadCount={messageUnreadCount}
                  isOpen={openInbox === 'message'}
                  onToggle={() => setOpenInbox((current) => (current === 'message' ? null : 'message'))}
                  onClose={() => setOpenInbox(null)}
                  onItemClick={(item) => void handleInboxItemClick(item)}
                  onMarkAllRead={() => void markAllRead('message')}
                  viewAllHref="/inbox?kind=message"
                />

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenInbox(null);
                      setIsQuickSettingsOpen((current) => !current);
                    }}
                    className="relative rounded-full border border-white/10 bg-white/5 p-2.5 text-white/70 transition-colors hover:border-orange-600/40 hover:text-white"
                    title="Hizli ayarlar"
                  >
                    <Settings size={18} />
                  </button>
                  <QuickSettingsDropdown isOpen={isQuickSettingsOpen} onClose={() => setIsQuickSettingsOpen(false)} />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setOpenInbox(null);
                    setIsQuickSettingsOpen(false);
                    setIsUserMenuOpen((current) => !current);
                  }}
                  className="flex h-11 w-11 items-center justify-center rounded-full shadow-lg shadow-orange-600/20 transition-transform hover:scale-105"
                >
                  <UserAvatar src={user.photoURL} alt="Profil" size="sm" effectClass={user.activeAvatarEffect} className="h-full w-full" />
                </button>

                <AnimatePresence>
                  {isUserMenuOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setIsUserMenuOpen(false)} />
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-[2rem] border border-white/10 bg-zinc-900/95 shadow-2xl backdrop-blur-xl"
                      >
                        <div className="space-y-2 border-b border-white/5 px-4 py-3">
                          <p className="truncate text-[10px] font-black uppercase tracking-widest text-white/40">
                            <span className={cn(user.activeNickEffect ? `nick-effect ${user.activeNickEffect}` : '')}>{user.displayName}</span>
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {formatDisplayRoles(user.roles).map((role) => (
                              <span key={role} className={cn('rounded px-1.5 py-0.5 text-[8px] font-black uppercase italic tracking-widest', role === 'admin' ? 'bg-orange-600 text-white' : 'bg-white/10 text-white/60')}>
                                {role}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="p-2 space-y-1">
                          <Link to="/profile" onClick={() => setIsUserMenuOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-white/50 transition-all hover:bg-white/5 hover:text-white rounded-xl group/item">
                            <div className="p-1.5 rounded-lg bg-orange-600/10 text-orange-500 group-hover/item:bg-orange-600 group-hover/item:text-white transition-colors">
                              <User size={14} />
                            </div>
                            Profilim
                          </Link>
                          
                          <Link to="/works" onClick={() => setIsUserMenuOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-white/50 transition-all hover:bg-white/5 hover:text-white rounded-xl group/item">
                            <div className="p-1.5 rounded-lg bg-white/5 text-white/40 group-hover/item:bg-white/10 group-hover/item:text-white transition-colors">
                              <FolderKanban size={14} />
                            </div>
                            Eserlerim
                          </Link>

                          <Link to="/library" onClick={() => setIsUserMenuOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-white/50 transition-all hover:bg-white/5 hover:text-white rounded-xl group/item">
                            <div className="p-1.5 rounded-lg bg-white/5 text-white/40 group-hover/item:bg-white/10 group-hover/item:text-white transition-colors">
                              <BookOpen size={14} />
                            </div>
                            Kutuphane
                          </Link>

                          <Link to="/profile?tab=settings" onClick={() => setIsUserMenuOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-white/50 transition-all hover:bg-white/5 hover:text-white rounded-xl group/item">
                            <div className="p-1.5 rounded-lg bg-white/5 text-white/40 group-hover/item:bg-white/10 group-hover/item:text-white transition-colors">
                              <Settings size={14} />
                            </div>
                            Profil Ayarlari
                          </Link>
                        </div>

                        <div className="mx-2 my-1 h-px bg-white/5" />

                        {/* Inventory Button */}
                        <div className="px-2 pb-1">
                          <button
                            type="button"
                            onClick={() => { setIsUserMenuOpen(false); setIsInventoryOpen(true); }}
                            className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-white/50 transition-all hover:bg-white/5 hover:text-white group/item"
                          >
                            <div className="p-1.5 rounded-lg bg-orange-600/10 text-orange-500 group-hover/item:bg-orange-600 group-hover/item:text-white transition-colors">
                              <ShoppingBag size={14} />
                            </div>
                            Envanterim
                            <div className="ml-auto opacity-40 group-hover/item:opacity-100 transition-opacity">
                              <ShoppingBag size={12} className="rotate-0" />
                            </div>
                          </button>
                        </div>

                        {user.isBanned && (
                          <div className="mx-2 mb-2 rounded-xl bg-red-950/20 border border-red-500/20 p-3">
                            <div className="font-black uppercase tracking-widest text-red-500 text-[9px] mb-1">
                              Banlı : {user.banReason || 'Kural ihlali'} : {new Date(user.createdAt).toLocaleDateString('tr-TR')}
                            </div>
                          </div>
                        )}

                        <div className="mx-2 my-1 h-px bg-white/5" />
                        <button
                          type="button"
                          onClick={async () => {
                            await logout();
                            setIsUserMenuOpen(false);
                            navigate('/');
                          }}
                          className="flex w-full items-center gap-3 px-4 py-3 text-xs font-bold text-red-500 transition-colors hover:bg-red-500/10"
                        >
                          <LogOut size={16} />
                          Cikis Yap
                        </button>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAuthMode('register')}
                  className="hidden rounded-full border border-white/10 px-4 py-2 text-[10px] font-black uppercase italic tracking-widest text-white/70 transition-all hover:border-white/20 hover:text-white sm:block"
                >
                  Uye Ol
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('login')}
                  className="flex items-center gap-2 rounded-full bg-white px-5 py-2 text-[10px] font-black uppercase italic tracking-widest text-black shadow-xl transition-all hover:bg-orange-600 hover:text-white md:px-6"
                >
                  <LogIn size={14} />
                  Giris
                </button>
              </div>
            )}
          </div>
        </div>

        <AnimatePresence>
          {isMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="absolute left-0 right-0 top-full max-h-[85vh] space-y-6 overflow-y-auto border-b border-white/10 bg-black/95 p-4 shadow-2xl backdrop-blur-2xl sm:p-6 lg:hidden"
            >
              <div className="group relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30" size={18} />
                <input
                  type="text"
                  placeholder="Seri ara..."
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      navigate(`/search?q=${(event.target as HTMLInputElement).value}`);
                      setIsMenuOpen(false);
                    }
                  }}
                  className="w-full rounded-full border border-white/10 bg-white/5 py-3 pl-12 pr-6 text-sm transition-all focus:border-orange-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                <Link onClick={() => setIsMenuOpen(false)} to="/feed" className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-4">
                  <Users className="text-pink-500" />
                  <span className="text-[10px] font-black uppercase italic tracking-widest">Akış</span>
                </Link>
                <Link onClick={() => setIsMenuOpen(false)} to="/manga" className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-4">
                  <ImageIcon className="text-orange-500" />
                  <span className="text-[10px] font-black uppercase italic tracking-widest">Manga</span>
                </Link>
                <Link onClick={() => setIsMenuOpen(false)} to="/novel" className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-4">
                  <Book className="text-blue-500" />
                  <span className="text-[10px] font-black uppercase italic tracking-widest">Novel</span>
                </Link>
              </div>

              <div className="space-y-2">
                <Link onClick={() => setIsMenuOpen(false)} to="/contact" className="block rounded-2xl border border-white/10 bg-white/5 p-4 text-center text-xs font-black uppercase italic tracking-widest">
                  Iletisim
                </Link>
                {navPages.map((page) => (
                  <Link key={page.id} onClick={() => setIsMenuOpen(false)} to={getPageHref(page)} className="block rounded-2xl border border-white/10 bg-white/5 p-4 text-center text-xs font-black uppercase italic tracking-widest">
                    {page.title}
                  </Link>
                ))}
                {canUpload && (
                  <Link onClick={() => setIsMenuOpen(false)} to="/upload" className="block rounded-2xl bg-orange-600 p-4 text-center text-xs font-black uppercase italic tracking-widest">
                    Yukleme Alani
                  </Link>
                )}
                {isAdmin && (
                  <Link onClick={() => setIsMenuOpen(false)} to="/admin" className="block rounded-2xl bg-white/10 p-4 text-center text-xs font-black uppercase italic tracking-widest text-orange-600">
                    Admin Paneli
                  </Link>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {authMode && <AuthModal mode={authMode} onClose={() => setAuthMode(null)} onSuccess={() => setAuthMode(null)} />}

      <InventorySlideOver isOpen={isInventoryOpen} onClose={() => setIsInventoryOpen(false)} />
    </>
  );
}
