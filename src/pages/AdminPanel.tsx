// @ts-nocheck
import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  ChevronRight,
  Edit2,
  Eye,
  Flag,
  Hammer,
  LayoutDashboard,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Send,
  Settings,
  Shield,
  Tags,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import AdminBanMenu from '../components/admin/AdminBanMenu';
import LayoutStudioEditor from '../components/LayoutStudioEditor';
import { AGE_RATINGS } from '../constants';
import { AVATAR_EFFECT_OPTIONS, NICK_EFFECT_OPTIONS, STORE_TYPE_GROUPS, TEXT_EFFECT_OPTIONS } from '../lib/cosmetics';
import { AGE_RATING_HELPERS, AGE_RATING_LABELS, AGE_RATING_STYLES, isAdultAgeRating } from '../lib/contentRatings';
import { api } from '../lib/api';
import { DEFAULT_LAYOUT_STUDIO } from '../lib/layoutStudio';
import { BASE_ROLES, formatDisplayRoles, normalizeRoles } from '../lib/roles';
import { resolveAssetUrl } from '../lib/r2Client';
import { uploadImage } from '../lib/uploadService';
import { useSession } from '../lib/useSession';
import { cn } from '../lib/utils';

const BAN_DAYS = [1, 3, 7, 30];
const BAN_REASONS = ['Spam / Reklam', 'Hakaret / Nefret soylemi', 'Taciz / Zorbalik', 'Uygunsuz icerik', 'Diger'];
const DEFAULT_ROLE_CATALOG = ['admin', 'uploader', 'yazar', 'cevirmen', 'editor', 'dizgici'];
const defaultSystemConfig = {
  minMangaReadSeconds: 15,
  mangaSecondsPerPage: 8,
  novelWordsPerMinute: 220,
  minimumScrollPercent: 45,
  minimumLinearScrollPercent: 25,
  duplicateReadWindowDays: 7,
  readerPointsManga: 1,
  readerPointsNovel: 1,
  creatorPointsManga: 1,
  creatorPointsNovel: 1,
  chapterPublishPointsManga: 1,
  chapterPublishPointsNovel: 1,
  mangaShareDizgici: 25,
  mangaShareCevirmen: 25,
  mangaShareEditor: 25,
  mangaShareUploader: 25,
  novelShareCevirmen: 50,
  novelShareYazar: 50,
  roleCatalog: DEFAULT_ROLE_CATALOG,
  coinPerPoints: 1,
  ignoreRapidReads: true,
  chatAnnouncement: '',
  chatSoundUrl: '',
  notificationSoundUrl: '',
  messageSoundUrl: '',
};
const SOUND_PRESETS = [
  { label: 'Ses Yok', value: '' },
  { label: 'Yumuşak Chime', value: 'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3' },
  { label: 'Temiz Pop', value: 'https://assets.mixkit.co/active_storage/sfx/2354/2354-preview.mp3' },
  { label: 'Kristal Uyarı', value: 'https://assets.mixkit.co/active_storage/sfx/2870/2870-preview.mp3' },
  { label: 'Kısa Dijital', value: 'https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3' },
  { label: 'Mesaj Tıkı', value: 'https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3' },
];

const defaultStoreConfig = {
  weeklyPremiumPrice: 100,
  weeklyPremiumPlusPrice: 180,
  spotlightCommentPrice: 20,
  stickerUploadEnabled: true,
  giftEnabled: true,
  badgeMissions: [] as NonNullable<SiteSettings['storeConfig']>['badgeMissions'],
  catalogItems: [] as NonNullable<SiteSettings['storeConfig']>['catalogItems'],
};
const STORE_ITEM_TYPES: Array<{ value: NonNullable<SiteSettings['storeConfig']>['catalogItems'][number]['type']; label: string; note: string; inputLabel: string; placeholder: string }> = [
  { value: 'sticker', label: 'Sticker', note: 'Yorum ve mesaj alaninda kullanilan statik gorsel. PNG veya WebP URL gir.', inputLabel: 'Gorsel URL', placeholder: 'Sticker PNG / WebP URL' },
  { value: 'gif', label: 'GIF', note: 'Hareketli gorsel urun. Dogrudan GIF veya animasyonlu WebP URL gir.', inputLabel: 'GIF URL', placeholder: 'Animasyonlu GIF / WebP URL' },
  { value: 'emoji_pack', label: 'Ozel Emoji', note: 'Yorum ve sohbet alanlarinda kullanilacak emoji paketi veya tek emoji asseti.', inputLabel: 'Emoji Asset URL', placeholder: 'Emoji PNG / WebP / SVG URL' },
   { value: 'profile_cover', label: 'Sabit Arkaplan', note: 'Profildeki arka kare alan icin sabit arkaplan resmi.', inputLabel: 'Resim URL', placeholder: 'Profil arkaplan resmi URL' },
   { value: 'profile_cover_gif', label: 'Hareketli Arkaplan', note: 'Premium icin hareketli profil arkaplani.', inputLabel: 'GIF URL', placeholder: 'Profil GIF arkaplan URL' },
   { value: 'avatar_effect', label: 'Avatar Cercevesi', note: 'Profil resmini çevreleyen kozmetik çerçeve.', inputLabel: 'Opsiyonel Asset URL', placeholder: 'Istersen destekleyici PNG / WebP URL' },
   { value: 'nick_effect', label: 'Nick Efekti', note: 'Isim yazisinin rengi. Arkasinda koruyucu baloncuğu ile gelir.', inputLabel: 'Opsiyonel Onizleme URL', placeholder: 'Opsiyonel asset URL' },
   { value: 'text_effect', label: 'Yazi Rengi', note: 'Yorum, sohbet ve feed alanlarındaki yazı renginiz.', inputLabel: 'Opsiyonel Onizleme URL', placeholder: 'Opsiyonel asset URL' },
  { value: 'badge', label: 'Rozet', note: 'Site tarafindan verilen kazanilan rozet. Altinda ismiyle gorunur.', inputLabel: 'Rozet URL', placeholder: 'Rozet PNG / SVG URL' },
  { value: 'premium', label: 'Premium', note: 'Reklamsiz ve erken erisim icin premium paketi.', inputLabel: 'Kapak / ikon URL', placeholder: 'Premium kart gorseli URL' },
  { value: 'premium_plus', label: 'Premium+', note: 'Tum kilitli icerik erisimi icin ust paket.', inputLabel: 'Kapak / ikon URL', placeholder: 'Premium+ kart gorseli URL' },
];
const createEmptyStoreDraft = (type: NonNullable<SiteSettings['storeConfig']>['catalogItems'][number]['type'] = 'sticker') => ({
  id: '',
  type,
  title: '',
  description: '',
  assetUrl: '',
  price: 0,
  enabled: true,
  effectClass: '',
  customCss: '',
  durationDays: 7,
  missionType: 'comments' as any,
  missionValue: 50,
});
const createEmptyBadgeDraft = () => ({
  id: '',
  title: '',
  description: '',
  missionType: 'comments' as NonNullable<SiteSettings['storeConfig']>['badgeMissions'][number]['missionType'],
  missionValue: 50,
  badgeAssetUrl: '',
  enabled: true,
});
const DEFAULT_TIER_SETTINGS: TierSetting[] = [
  { id: 'tier-uye', slug: 'uye', label: 'Uye', minSeries: 0, minChapters: 0, sortOrder: 1, roles: ['üye'] },
  { id: 'tier-kidemli', slug: 'kidemli', label: 'Kidemli', minSeries: 20, minChapters: 500, sortOrder: 2, roles: ['üye', 'kıdemli'] },
  { id: 'tier-usta', slug: 'usta', label: 'Usta', minSeries: 100, minChapters: 3000, sortOrder: 3, roles: ['üye', 'usta'] },
    { id: 'tier-buyuk-usta', slug: 'buyuk-usta', label: 'Buyuk Usta', minSeries: 250, minChapters: 8000, sortOrder: 4, roles: ['üye', 'usta'] },
];

const formatDate = (dateValue?: string | number | null) => {
  if (!dateValue) return '-';
  const date = new Date(dateValue);
  if (isNaN(date.getTime())) return '-';
  return date.toLocaleString('tr-TR');
};
const CONTRIBUTOR_ROLE_MAP: Record<'manga' | 'novel', ContributorRole[]> = {
  manga: ['dizgici', 'çevirmen', 'editör', 'uploader'],
  novel: ['çevirmen', 'yazar'],
};
const panelCard = (label: string, value: number | string, Icon: any) => (
  <div className="rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-600/10 text-orange-600"><Icon size={24} /></div>
    <div className="break-words text-3xl font-black uppercase tracking-tighter">{value}</div>
    <div className="mt-2 text-[10px] font-black uppercase tracking-widest text-white/40">{label}</div>
  </div>
);

export default function AdminPanel() {
  const { user, refresh } = useSession();
  const loadedRef = useRef(false);
  const loadErrorShownRef = useRef(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [series, setSeries] = useState<Series[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [pages, setPages] = useState<CustomPage[]>([]);
  const [tags, setTags] = useState<{ id: string; name: string; type: 'category' | 'hashtag' }[]>([]);
  const [newTagName, setNewTagName] = useState('');
  const [newHashtagName, setNewHashtagName] = useState('');
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [pageDraft, setPageDraft] = useState({ title: '', slug: '', location: 'footer', contentType: 'text', lead: '', body: '', note: '', ctaLabel: '', ctaUrl: '', tableText: '', isPublished: true, sortOrder: 0 });
  const [stats, setStats] = useState({ totalUsers: 0, totalSeries: 0, totalChapters: 0, totalViews: 0, activeUsers: 0, newChapters: 0 });
  const [cloudflareUsage, setCloudflareUsage] = useState<any>(null);
  const [cloudflareUsageError, setCloudflareUsageError] = useState<string | null>(null);
  const [loadErrors, setLoadErrors] = useState<string[]>([]);
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>('general');
  const [securitySubTab, setSecuritySubTab] = useState<'bans' | 'logs'>('bans');
  const [tierSubTab, setTierSubTab] = useState<TierSubTab>('roles');
  const [tierSettings, setTierSettings] = useState<TierSetting[]>([]);
  const [tierRoleDrafts, setTierRoleDrafts] = useState<Record<string, string>>({});
  const [newRoleName, setNewRoleName] = useState('');
  const [shareLocks, setShareLocks] = useState<{ manga: ContributorRole[]; novel: ContributorRole[] }>({ manga: [], novel: [] });
  const [bannedIps, setBannedIps] = useState<any[]>([]);
  const [securityLogs, setSecurityLogs] = useState<any[]>([]);
  const [loginAttempts, setLoginAttempts] = useState<any[]>([]);
  const [lastSeenLogId, setLastSeenLogId] = useState<string | null>(localStorage.getItem('admin_last_seen_log'));
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const unreadMessageCount = useMemo(() => contactMessages.filter(m => m.status === 'unread').length, [contactMessages]);
  const pendingContactMessages = useMemo(() => contactMessages.filter((m) => m.status === 'unread' || m.status === 'read'), [contactMessages]);
  const completedContactMessages = useMemo(() => contactMessages.filter((m) => !['unread', 'read'].includes(m.status)), [contactMessages]);
  const unseenLogCount = useMemo(() => {
    if (!securityLogs.length) return 0;
    if (!lastSeenLogId) return securityLogs.length;
    const index = securityLogs.findIndex(l => l.id === lastSeenLogId);
    return index === -1 ? securityLogs.length : index;
  }, [securityLogs, lastSeenLogId]);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [processingMessage, setProcessingMessage] = useState(false);
  const [storeDraft, setStoreDraft] = useState<NonNullable<SiteSettings['storeConfig']>['catalogItems'][number]>(createEmptyStoreDraft());
  const [storeAssetUploading, setStoreAssetUploading] = useState(false);
  const [badgeAssetUploading, setBadgeAssetUploading] = useState(false);
  const [storeSaving, setStoreSaving] = useState(false);
  const [showStoreComposer, setShowStoreComposer] = useState(false);
  const [collapsedLogs, setCollapsedLogs] = useState<Record<string, boolean>>({ security: true, login: true, bans: true });
  const [layoutStudioSaving, setLayoutStudioSaving] = useState(false);
  const [messageModeration, setMessageModeration] = useState({ 
    status: 'approved', 
    replyMessage: '', 
    bonusPoints: 0,
    jsCode: ''
  });
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [selectedCommentId, setSelectedCommentId] = useState<string | null>(null);
  const [selectedSeriesId, setSelectedSeriesId] = useState<string | null>(null);
  const [actionLock, setActionLock] = useState<string | null>(null);
  const [newQuoteText, setNewQuoteText] = useState('');
  const [confirmState, setConfirmState] = useState<null | { title: string; body: string; tone?: 'danger' | 'warning'; confirmLabel: string; action: () => Promise<void> }>(null);
  const [search, setSearch] = useState('');
  const [seriesDraft, setSeriesDraft] = useState<{
    title: string;
    description: string;
    coverURL: string;
    status: SeriesStatus;
    ageRating: AgeRating;
    copyrightType: CopyrightType;
    adultContent: boolean;
    categoryIds: string[];
    tagIds: string[];
    contributors: SeriesContributor[];
  }>({
    title: '',
    description: '',
    coverURL: '',
    status: 'devam ediyor',
    ageRating: 'guided_13',
    copyrightType: 'all_rights_reserved',
    adultContent: false,
    categoryIds: [],
    tagIds: [],
    contributors: [],
  });

  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    const load = async () => {
      setLoading(true);
      setLoadErrors([]);
      const [usersRes, seriesRes, reportsRes, commentsRes, settingsRes, tagsRes, dashboardRes, pagesRes, tiersRes, messagesRes, loginAttemptsRes] = await Promise.allSettled([
          api.getAdminUsers(), api.getSeries(), api.getAdminReports(), api.getAdminComments(), api.getSettings(), api.getTags(), api.getAdminDashboard(), api.getAdminPages(), api.getAdminTierSettings(), api.getAdminContactMessages(), api.getAdminLoginAttempts(),
      ]);

      if (usersRes.status === 'fulfilled') setUsers(usersRes.value.items);
      if (seriesRes.status === 'fulfilled') setSeries(seriesRes.value.items);
      if (reportsRes.status === 'fulfilled') setReports(reportsRes.value.items);
      if (commentsRes.status === 'fulfilled') setComments(commentsRes.value.items);
      if (settingsRes.status === 'fulfilled') setSiteSettings(settingsRes.value.settings);
      if (pagesRes.status === 'fulfilled') setPages(pagesRes.value.items);
      if (tagsRes.status === 'fulfilled') setTags(tagsRes.value.items.map((item) => ({ id: item.id, name: item.name, type: item.type })));
      if (dashboardRes.status === 'fulfilled') setStats(dashboardRes.value.stats);
      if (tiersRes.status === 'fulfilled') setTierSettings(tiersRes.value.items);
      else setTierSettings(DEFAULT_TIER_SETTINGS);
      if (messagesRes.status === 'fulfilled') setContactMessages(messagesRes.value.items);
      if (loginAttemptsRes.status === 'fulfilled') setLoginAttempts(loginAttemptsRes.value.items);

      const securityRes = await Promise.allSettled([api.getAdminBannedIps(), api.getAdminSecurityLogs()]);
      if (securityRes[0].status === 'fulfilled') setBannedIps(securityRes[0].value.items);
      if (securityRes[1].status === 'fulfilled') setSecurityLogs(securityRes[1].value.items);

      try {
        const usageResponse = await fetch('/api/cloudflare/usage');
        const usage = await usageResponse.json();
        setCloudflareUsage(usage.fallback ?? usage);
        setCloudflareUsageError(usage.warning || usage.error || null);
      } catch {
        setCloudflareUsageError('Cloudflare verileri yuklenemedi.');
      }

      const resources: Array<[string, any]> = [
        ['Kullanicilar', usersRes],
        ['Seriler', seriesRes],
        ['Bildiriler', reportsRes],
        ['Yorumlar', commentsRes],
        ['Genel ayarlar', settingsRes],
        ['Kategori & etiketler', tagsRes],
        ['Dashboard', dashboardRes],
        ['Dinamik sayfalar', pagesRes],
        ['Kidem ayarlari', tiersRes],
      ];
      
      const nextLoadErrors = resources
        .filter(([, result]) => result.status === 'rejected')
        .filter(([label]) => label !== 'Kidem ayarlari')
        .map(([label]) => String(label));
      
      setLoadErrors(nextLoadErrors);
      if (nextLoadErrors.length > 0 && !loadErrorShownRef.current) {
        loadErrorShownRef.current = true;
      }
      setLoading(false);
    };
    void load();
  }, []);

  useEffect(() => {
    const selectedMessage = contactMessages.find((item) => item.id === selectedMessageId);
    if (!selectedMessage) return;
    setMessageModeration({
      status: selectedMessage.status === 'rejected' ? 'rejected' : 'approved',
      replyMessage: '',
      bonusPoints: 0,
    });
  }, [contactMessages, selectedMessageId]);

  const userLookup = useMemo(() => Object.fromEntries(users.map((item) => [item.uid, item])), [users]);
  const selectedUser = users.find((item) => item.uid === selectedUserId) || null;
  const filteredUsers = useMemo(() => users.filter((item) => `${item.displayName} ${item.email} ${item.roles.join(' ')}`.toLowerCase().includes(search.toLowerCase())), [search, users]);
  const filteredSeries = useMemo(() => series.filter((item) => `${item.title} ${item.authorName} ${item.type} ${item.status}`.toLowerCase().includes(search.toLowerCase())), [search, series]);
  const filteredReports = useMemo(() => reports.filter((item) => `${item.userName} ${item.type} ${item.status} ${item.description}`.toLowerCase().includes(search.toLowerCase())), [reports, search]);
  const filteredComments = useMemo(() => comments.filter((item) => `${item.userName} ${item.text}`.toLowerCase().includes(search.toLowerCase())), [comments, search]);
  const pendingReports = useMemo(() => filteredReports.filter((item) => item.status === 'pending'), [filteredReports]);
  const completedReports = useMemo(() => filteredReports.filter((item) => item.status !== 'pending'), [filteredReports]);
  const selectedReport = useMemo(() => reports.find((item) => item.id === selectedReportId) || null, [reports, selectedReportId]);
  const selectedReportComment = useMemo(
    () => (selectedReport?.targetType === 'comment' ? comments.find((comment) => comment.id === (selectedReport.commentId || selectedReport.targetId)) || null : null),
    [comments, selectedReport],
  );
  const selectedReportUser = useMemo(() => {
    const targetUserId = selectedReport?.targetUserId || selectedReportComment?.userId || (selectedReport?.targetType === 'review' ? undefined : selectedReport?.userId);
    if (!targetUserId && selectedReport?.targetUserName) {
      return users.find((item) => item.displayName === selectedReport.targetUserName) || null;
    }
    return users.find((item) => item.uid === targetUserId) || null;
  }, [selectedReport, selectedReportComment, users]);
  const selectedComment = useMemo(() => comments.find((item) => item.id === selectedCommentId) || null, [comments, selectedCommentId]);
  const selectedCommentUser = useMemo(() => users.find((item) => item.uid === selectedComment?.userId) || null, [selectedComment, users]);
  const selectedSeries = useMemo(() => series.find((item) => item.id === selectedSeriesId) || null, [series, selectedSeriesId]);
  const selectedMessage = useMemo(() => contactMessages.find((item) => item.id === selectedMessageId) || null, [contactMessages, selectedMessageId]);
  const selectedMessageCompleted = Boolean(selectedMessage && !['unread', 'read'].includes(selectedMessage.status));
  const moderationStats = useMemo(() => ({ pendingReports: reports.filter((item) => item.status === 'pending').length, bannedUsers: users.filter((item) => item.isBanned).length, commentBans: users.filter((item) => Boolean(item.commentBanUntil)).length, reviewBans: users.filter((item) => Boolean(item.reviewBanUntil)).length }), [reports, users]);
  const systemConfig = siteSettings?.systemConfig || defaultSystemConfig;
  const storeConfig = siteSettings?.storeConfig || defaultStoreConfig;
  const themeConfig = siteSettings?.themeConfig;
  const featuredSeriesConfig = themeConfig?.featuredSeries || { mangaIds: [], novelIds: [] };
  const selectedStoreType = STORE_ITEM_TYPES.find((item) => item.value === storeDraft.type) || STORE_ITEM_TYPES[0];
  const selectedStoreGroup = STORE_TYPE_GROUPS.find((group) => (group.types as readonly string[]).includes(storeDraft.type)) || STORE_TYPE_GROUPS[0];
  const filteredStoreItems = (storeConfig.catalogItems || []).filter((item) => item.type === storeDraft.type);
  const layoutStudioConfig: LayoutStudioConfig = siteSettings?.themeConfig?.layoutStudio || DEFAULT_LAYOUT_STUDIO;
  const featuredMangaSeries = useMemo(
    () => featuredSeriesConfig.mangaIds.map((id) => series.find((item) => item.id === id && item.type === 'manga')).filter(Boolean) as Series[],
    [featuredSeriesConfig.mangaIds, series],
  );
  const featuredNovelSeries = useMemo(
    () => featuredSeriesConfig.novelIds.map((id) => series.find((item) => item.id === id && item.type === 'novel')).filter(Boolean) as Series[],
    [featuredSeriesConfig.novelIds, series],
  );
  const availableMangaSeries = useMemo(
    () => series.filter((item) => item.type === 'manga' && !featuredSeriesConfig.mangaIds.includes(item.id)),
    [featuredSeriesConfig.mangaIds, series],
  );
  const availableNovelSeries = useMemo(
    () => series.filter((item) => item.type === 'novel' && !featuredSeriesConfig.novelIds.includes(item.id)),
    [featuredSeriesConfig.novelIds, series],
  );
  const handleStoreAssetFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setStoreAssetUploading(true);
      const uploaded = await uploadImage(file, 'uploads');
      setStoreDraft((current) => ({ ...current, assetUrl: uploaded.fileUrl }));
      toast.success('Dosya yuklendi.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Dosya yuklenemedi.');
    } finally {
      setStoreAssetUploading(false);
      event.target.value = '';
    }
  };

  const [audioUploading, setAudioUploading] = useState(false);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);
  const playAudioPreview = (url?: string) => {
    if (!url) return;
    audioPreviewRef.current?.pause();
    audioPreviewRef.current = new Audio(url);
    audioPreviewRef.current.dataset.siteAudioType = 'notification';
    audioPreviewRef.current.volume = 0.55;
    audioPreviewRef.current.loop = false;
    const audio = audioPreviewRef.current;
    audio.play().catch(() => toast.error('Bu ses oynatilamiyor.'));
    window.setTimeout(() => {
      audio.pause();
      audio.currentTime = 0;
    }, 1800);
  };
  const handleAudioUpload = async (event: ChangeEvent<HTMLInputElement>, field: 'chatSoundUrl' | 'notificationSoundUrl' | 'messageSoundUrl') => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setAudioUploading(true);
      const uploaded = await uploadImage(file, 'audio');
      if (siteSettings) {
         setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, [field]: uploaded.fileUrl } });
         toast.success('Ses dosyasi basariyla yuklendi.');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Ses dosyasi yuklenemedi.');
    } finally {
      setAudioUploading(false);
      event.target.value = '';
    }
  };
  const roleCatalog = useMemo(() => {
    const source = Array.isArray(systemConfig.roleCatalog) && systemConfig.roleCatalog.length ? systemConfig.roleCatalog : DEFAULT_ROLE_CATALOG;
    return [...new Set(source.map((item) => String(item || '').trim()).filter(Boolean))];
  }, [systemConfig.roleCatalog]);
  const staffRoleCatalog = useMemo(() => roleCatalog.filter((role) => ['admin', 'uploader', 'yazar', 'çevirmen', 'editör', 'dizgici'].includes(role.toLocaleLowerCase('tr-TR'))), [roleCatalog]);
  const staffUsers = useMemo(() => users.filter((entry) => normalizeRoles(entry.roles).some((role) => staffRoleCatalog.includes(role))), [staffRoleCatalog, users]);
  const applyRoleCatalog = (nextCatalog: UserRole[]) => {
    if (!siteSettings) return;
    const safeCatalog = [...new Set(nextCatalog.filter(Boolean))];
    setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, roleCatalog: safeCatalog } });
    setTierSettings((current) => current.map((tier) => ({ ...tier, roles: tier.roles.filter((role) => safeCatalog.includes(role)) })));
  };
  const percentOptions = Array.from({ length: 21 }, (_, index) => index * 5);
  const contributorDirectoryForRole = (role: ContributorRole) => users.filter((entry) => entry.roles.includes(role as any));
  const distributeShareRemainder = (remaining: number, slots: number) => {
    if (slots <= 0) return [];
    const values = Array.from({ length: slots }, () => 0);
    let pool = Math.max(0, Math.round(remaining / 5) * 5);
    let index = 0;
    while (pool > 0) {
      values[index % slots] += 5;
      pool -= 5;
      index += 1;
    }
    return values;
  };
  const updateShareGroup = (type: 'manga' | 'novel', role: ContributorRole, nextValue: number) => {
    if (!siteSettings) return;
    const nextConfig = { ...systemConfig };
    const groups = type === 'manga'
      ? (['dizgici', 'çevirmen', 'editör', 'uploader'] as ContributorRole[])
      : (['çevirmen', 'yazar'] as ContributorRole[]);
    if (!groups.includes(role)) return;
    const lockSet = new Set([...(shareLocks[type] || []), role]);
    const keyMap = {
      dizgici: 'mangaShareDizgici',
      çevirmen: type === 'manga' ? 'mangaShareCevirmen' : 'novelShareCevirmen',
      editör: 'mangaShareEditor',
      uploader: 'mangaShareUploader',
      yazar: 'novelShareYazar',
    } as const;
    const currentValues = Object.fromEntries(groups.map((item) => [item, Number(nextConfig[keyMap[item]] ?? 0)])) as Record<ContributorRole, number>;
    const lockedOthersTotal = groups.filter((item) => item !== role && lockSet.has(item)).reduce((sum, item) => sum + currentValues[item], 0);
    const safeValue = Math.max(0, Math.min(100 - lockedOthersTotal, Math.round(nextValue / 5) * 5));
    currentValues[role] = safeValue;
    const unlocked = groups.filter((item) => !lockSet.has(item));
    const remainder = 100 - groups.filter((item) => lockSet.has(item)).reduce((sum, item) => sum + currentValues[item], 0);
    const distributed = distributeShareRemainder(remainder, unlocked.length);
    unlocked.forEach((item, index) => {
      currentValues[item] = distributed[index] || 0;
    });
    groups.forEach((item) => {
      nextConfig[keyMap[item]] = currentValues[item];
    });
    setShareLocks((current) => ({ ...current, [type]: [...lockSet] }));
    setSiteSettings({ ...siteSettings, systemConfig: nextConfig });
  };
  const saveSettingsByTab = async () => {
    if (settingsSubTab === 'roles') {
      const response = await api.updateAdminTierSettings(tierSettings);
      setTierSettings(response.items);
      toast.success('Kidemler kaydedildi.');
      return;
    }
    if (!siteSettings) return;
    const response = await api.updateSettings(siteSettings);
    setSiteSettings(response.settings);
    toast.success('Ayarlar kaydedildi.');
  };
  const updateLayoutStudioConfig = (nextLayoutStudio: LayoutStudioConfig) => {
    if (!siteSettings) return;
    setSiteSettings({
      ...siteSettings,
      themeConfig: {
        ...(siteSettings.themeConfig || { activeTheme: 'ember', themes: [] as any }),
        layoutStudio: nextLayoutStudio,
      },
    });
  };
  const updateFeaturedSeries = (type: 'manga' | 'novel', nextIds: string[]) => {
    if (!siteSettings) return;
    setSiteSettings({
      ...siteSettings,
      themeConfig: {
        ...(siteSettings.themeConfig || { activeTheme: 'ember', themes: [] as any }),
        featuredSeries: {
          ...(siteSettings.themeConfig?.featuredSeries || { mangaIds: [], novelIds: [] }),
          [type === 'manga' ? 'mangaIds' : 'novelIds']: nextIds,
        },
      },
    });
  };
  const saveLayoutStudioConfig = async () => {
    if (!siteSettings) return;
    setLayoutStudioSaving(true);
    try {
      const response = await api.updateSettings(siteSettings);
      setSiteSettings(response.settings);
      toast.success('Yerlesim sablonu kaydedildi.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Yerlesim kaydedilemedi.');
    } finally {
      setLayoutStudioSaving(false);
    }
  };
  const resetLayoutStudioConfig = () => {
    updateLayoutStudioConfig(DEFAULT_LAYOUT_STUDIO);
    toast.success('Yerlesim varsayilan sablona dondu.');
  };
  const persistStoreConfig = async (
    nextStoreConfig: NonNullable<SiteSettings['storeConfig']>,
    options?: { successMessage?: string },
  ) => {
    if (!siteSettings) return null;
    const nextSettings = { ...siteSettings, storeConfig: nextStoreConfig };
    setSiteSettings(nextSettings);
    setStoreSaving(true);
    try {
      const response = await api.updateSettings(nextSettings);
      setSiteSettings(response.settings);
      if (options?.successMessage) toast.success(options.successMessage);
      return response.settings.storeConfig || defaultStoreConfig;
    } catch (error) {
      setSiteSettings(siteSettings);
      throw error;
    } finally {
      setStoreSaving(false);
    }
  };
  const editStoreItem = (item: NonNullable<SiteSettings['storeConfig']>['catalogItems'][number]) => {
    setStoreDraft(item);
    setShowStoreComposer(true);
  };
  const saveStoreDraft = async () => {
    if (!siteSettings) return;
    if (!storeDraft.title.trim()) {
      toast.error('Urun basligi gir.');
      return;
    }
    const nextItem = { ...storeDraft, id: storeDraft.id || crypto.randomUUID() };
    await persistStoreConfig(
      {
        ...storeConfig,
        catalogItems: storeDraft.id
          ? (storeConfig.catalogItems || []).map((entry) => (entry.id === storeDraft.id ? nextItem : entry))
          : [...(storeConfig.catalogItems || []), nextItem],
      },
      { successMessage: storeDraft.id ? 'Urun guncellendi.' : 'Urun eklendi.' },
    );
    setStoreDraft(createEmptyStoreDraft(nextItem.type));
    setShowStoreComposer(false);
  };
  const removeStoreItem = async (itemId: string) => {
    await persistStoreConfig(
      {
        ...storeConfig,
        catalogItems: (storeConfig.catalogItems || []).filter((entry) => entry.id !== itemId),
      },
      { successMessage: 'Urun silindi.' },
    );
    if (storeDraft.id === itemId) {
      setStoreDraft(createEmptyStoreDraft(storeDraft.type));
      setShowStoreComposer(false);
    }
  };

  const patchUser = async (targetUser: UserProfile, data: Partial<UserProfile>) => {
    try {
      const res = await api.updateAdminUser(targetUser.uid, data);
      setUsers(curr => curr.map(u => u.uid === targetUser.uid ? res.user : u));
      toast.success('Kullanici guncellendi.');
      return res.user;
    } catch (err) {
      toast.error('Kullanici guncellenemedi.');
      throw err;
    }
  };

  const setBanUntil = async (targetUser: UserProfile, type: 'isBanned' | 'commentBanUntil' | 'reviewBanUntil' | 'chatBanUntil', days?: number, reason?: string) => {
    const until = days ? new Date(Date.now() + days * 86400000).toISOString() : null;
    const update = type === 'isBanned' ? { isBanned: !!days, banReason: (days ? reason : null) } : { [type]: until, banReason: (days ? reason : targetUser.banReason) };
    return patchUser(targetUser, update);
  };

  const runLocked = async (key: string, action: () => Promise<void>) => {
    if (actionLock) return;
    setActionLock(key);
    try { await action(); } finally { setActionLock(null); }
  };

  const closeDetailModals = () => {
    setSelectedReportId(null);
    setSelectedCommentId(null);
    setSelectedSeriesId(null);
    setActionLock(null);
  };

  const openProfileTab = (uid: string) => window.open(`/profile?userId=${encodeURIComponent(uid)}`, '_blank', 'noopener,noreferrer');
  const openSeriesTab = (id: string) => window.open(`/series/${encodeURIComponent(id)}`, '_blank', 'noopener,noreferrer');
  const openCommentTab = (seriesId?: string, chapterId?: string, commentId?: string) => {
    if (!seriesId || !chapterId || !commentId) return;
    window.open(`/read/${encodeURIComponent(seriesId)}/${encodeURIComponent(chapterId)}#comment-${encodeURIComponent(commentId)}`, '_blank', 'noopener,noreferrer');
  };
  const openReviewTab = (seriesId?: string, reviewId?: string) => {
    if (!seriesId || !reviewId) return;
    window.open(`/series/${encodeURIComponent(seriesId)}#review-${encodeURIComponent(reviewId)}`, '_blank', 'noopener,noreferrer');
  };
  const askConfirm = (config: { title: string; body: string; tone?: 'danger' | 'warning'; confirmLabel: string; action: () => Promise<void> }) => setConfirmState(config);
  const parseTableText = (value: string) =>
    value
      .split('\n')
      .map((row) => row.split('|').map((cell) => cell.trim()).filter(Boolean))
      .filter((row) => row.length > 0);
  const slugifyPage = (value: string) =>
    String(value || '')
      .trim()
      .toLocaleLowerCase('tr-TR')
      .replace(/ı/g, 'i')
      .replace(/İ/g, 'i')
      .replace(/ş/g, 's')
      .replace(/Ş/g, 's')
      .replace(/ğ/g, 'g')
      .replace(/Ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/Ü/g, 'u')
      .replace(/ö/g, 'o')
      .replace(/Ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/Ç/g, 'c')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  const buildPageBody = () => {
    const sections = [
      pageDraft.lead.trim() ? `[[lead]]${pageDraft.lead.trim()}[[/lead]]` : '',
      pageDraft.body.trim(),
      pageDraft.note.trim() ? `[[note]]${pageDraft.note.trim()}[[/note]]` : '',
      pageDraft.ctaLabel.trim() && pageDraft.ctaUrl.trim() ? `[[cta]]${pageDraft.ctaLabel.trim()}|${pageDraft.ctaUrl.trim()}[[/cta]]` : '',
    ].filter(Boolean);
    return sections.join('\n\n');
  };
  const parsePageBody = (value: string) => {
    const read = (marker: string) => {
      const match = value.match(new RegExp(`\\[\\[${marker}\\]\\]([\\s\\S]*?)\\[\\[\\/${marker}\\]\\]`, 'i'));
      return match ? match[1].trim() : '';
    };
    const cta = read('cta');
    const [ctaLabel, ctaUrl] = cta.includes('|') ? cta.split('|') : ['', ''];
    return {
      lead: read('lead'),
      note: read('note'),
      ctaLabel: ctaLabel?.trim() || '',
      ctaUrl: ctaUrl?.trim() || '',
      body: value.replace(/\[\[(lead|note|cta)\]\][\s\S]*?\[\[\/\1\]\]\n*/gi, '').trim(),
    };
  };
  const resetPageDraft = () => {
    setEditingPageId(null);
    setPageDraft({ title: '', slug: '', location: 'footer', contentType: 'text', lead: '', body: '', note: '', ctaLabel: '', ctaUrl: '', tableText: '', isPublished: true, sortOrder: 0 });
  };
  const openSeriesEditor = (item: Series) => {
    const defaults = {
      dizgici: Number(systemConfig.mangaShareDizgici || 25),
      çevirmen: Number(item.type === 'novel' ? systemConfig.novelShareCevirmen || 50 : systemConfig.mangaShareCevirmen || 25),
      editör: Number(systemConfig.mangaShareEditor || 25),
      uploader: Number(systemConfig.mangaShareUploader || 25),
      yazar: Number(systemConfig.novelShareYazar || 50),
    };
    setSelectedSeriesId(item.id);
    setSeriesDraft({
      title: item.title,
      description: item.description,
      coverURL: item.coverURL,
      status: item.status,
      ageRating: item.ageRating,
      copyrightType: item.copyrightType || 'all_rights_reserved',
      adultContent: Boolean(item.adultContent),
      categoryIds: item.categoryIds || [],
      tagIds: item.tagIds || [],
      contributors: item.contributors?.length ? item.contributors : CONTRIBUTOR_ROLE_MAP[item.type].map((role) => ({ role, userId: '', userName: '', sharePercent: defaults[role] || 0 })),
    });
  };
  const saveSeriesEditor = async () => {
    if (!selectedSeries) return;
    const response = await api.updateSeries(selectedSeries.id, seriesDraft);
    setSeries((current) => current.map((item) => (item.id === selectedSeries.id ? response.series : item)));
    setSelectedSeriesId(null);
    toast.success('Seri guncellendi.');
  };

  if (!user?.roles.includes('admin')) return null;

  const formatReportType = (type: string) => {
    const labels: Record<string, string> = {
      broken_image: 'Bozuk gorsel',
      wrong_translation: 'Hatali ceviri',
      toxic_comment: 'Zararli yorum',
      spam_ads: 'Spam / Reklam',
      insult_hate: 'Hakaret / Nefret soylemi',
      harassment: 'Taciz / Zorbalik',
      inappropriate: 'Uygunsuz icerik',
      other: 'Diger',
    };
    return labels[type] || type;
  };
  const formatReportTarget = (type: string) => ({
    comment: 'Yorum',
    review: 'Inceleme',
    series: 'Seri',
    chapter: 'Bolum',
    post: 'Akis',
    post_comment: 'Akis yorumu',
    other: 'Diger',
  }[type] || type);

  const renderReportRow = (item: Report, done = false) => {
    const targetComment = item.targetType === 'comment' ? comments.find((comment) => comment.id === (item.commentId || item.targetId)) : null;
    const targetSeries = series.find((entry) => entry.id === item.seriesId);
    const previewText = item.targetType === 'comment' ? targetComment?.text || item.targetBody || '-' : item.targetBody || '-';
    return (
      <tr key={item.id} className={cn('block border-b border-white/5 p-3 transition-colors hover:bg-white/[0.02] lg:table-row lg:p-0', done && 'opacity-70')}>
        <td className="block px-3 py-2 align-top lg:table-cell lg:px-5 lg:py-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className={cn('max-w-full truncate rounded-full px-2 py-1 text-[10px] font-black uppercase tracking-widest', done ? 'bg-white/10 text-white/55' : 'bg-orange-600/15 text-orange-300')}>{formatReportType(item.type)}</span>
            <span className={cn('max-w-full truncate rounded-full px-2 py-1 text-[10px] font-black uppercase tracking-widest', done ? item.status === 'resolved' ? 'bg-emerald-600/15 text-emerald-300' : 'bg-rose-600/15 text-rose-300' : 'bg-white/10 text-white/45')}>{done ? item.status : formatReportTarget(item.targetType)}</span>
            {targetSeries && <button type="button" onClick={() => item.targetType === 'review' ? openReviewTab(targetSeries.id, item.targetId) : openSeriesTab(targetSeries.id)} className="max-w-full truncate rounded-full bg-white/10 px-2 py-1 text-[10px] font-black uppercase tracking-widest text-white/55 hover:text-white">{targetSeries.title}</button>}
          </div>
          <div className="mt-2 text-[10px] font-bold uppercase tracking-widest text-white/30">{formatDate(item.createdAt)}</div>
        </td>
        <td className={cn('block px-3 py-2 align-top text-sm lg:table-cell lg:px-5 lg:py-4', done ? 'text-white/55' : 'text-white/70')}><div className="line-clamp-3">{item.description}</div><button type="button" onClick={() => setSelectedReportId(item.id)} className={cn('mt-3 rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest lg:hidden', done ? 'text-white/75' : 'text-white/85')}>Detay</button></td>
        <td className={cn('block px-3 py-2 align-top text-sm lg:table-cell lg:px-5 lg:py-4', done ? 'text-white/35' : 'text-white/45')}><div className="line-clamp-3">{previewText}</div></td>
        <td className="hidden px-5 py-4 align-top text-right lg:table-cell"><button type="button" onClick={() => setSelectedReportId(item.id)} className={cn('rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest', done ? 'text-white/75' : 'text-white/85')}>Detay</button></td>
      </tr>
    );
  };

  const renderCommentRow = (item: Comment) => {
    const target = userLookup[item.userId];
    const targetSeries = series.find((entry) => entry.id === item.seriesId);
    return (
      <tr key={item.id} className="block border-b border-white/5 p-3 transition-colors hover:bg-white/[0.02] lg:table-row lg:p-0">
        <td className="block px-3 py-2 align-top lg:table-cell lg:px-5 lg:py-4">
          <div className="flex min-w-0 items-center gap-2">
            {target && <button type="button" onClick={() => openProfileTab(target.uid)} className="h-8 w-8 shrink-0 overflow-hidden rounded-full border border-white/10 bg-white/5"><img src={target.photoURL || undefined} alt={target.displayName} className="h-full w-full object-cover" /></button>}
            <button type="button" onClick={() => target && openProfileTab(target.uid)} className="truncate text-left text-sm font-black uppercase italic text-white hover:text-orange-300">{target?.displayName || item.userName}</button>
          </div>
        </td>
        <td className="block px-3 py-2 align-top lg:table-cell lg:px-5 lg:py-4">
          <div className="truncate text-[10px] font-bold uppercase tracking-widest text-white/30">{target?.email || ''}</div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/45">
            <span>{formatDate(item.createdAt)}</span>
            {targetSeries && <button type="button" onClick={() => openSeriesTab(targetSeries.id)} className="truncate text-orange-300 hover:text-orange-200">{targetSeries.title}</button>}
          </div>
        </td>
        <td className="block px-3 py-2 align-top text-sm text-white/70 lg:table-cell lg:px-5 lg:py-4"><div className="line-clamp-3">{item.text}</div><button type="button" onClick={() => setSelectedCommentId(item.id)} className="mt-3 rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/80 lg:hidden">Detay</button></td>
        <td className="hidden px-5 py-4 align-top text-right lg:table-cell"><button type="button" onClick={() => setSelectedCommentId(item.id)} className="rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/80">Detay</button></td>
      </tr>
    );
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white">
      <div className="grid min-h-screen grid-cols-1 md:grid-cols-[6rem_minmax(0,1fr)] lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className="sticky top-0 z-20 flex h-auto flex-col border-b border-white/10 bg-black/80 p-3 md:h-screen md:shrink-0 md:border-b-0 md:border-r md:p-4 lg:p-6">
          <div className="hidden lg:block"><h1 className="mb-2 text-2xl font-black uppercase tracking-tighter italic">Admin Panel</h1>
          <p className="mb-6 text-[9px] font-bold uppercase tracking-widest text-white/40">Moderasyon</p></div>
          <nav className="flex items-center gap-2 overflow-x-auto px-2 pb-2 whitespace-nowrap custom-scrollbar md:flex-col md:items-center md:overflow-visible md:px-0 md:pb-0 md:whitespace-normal lg:items-stretch">
              {[
                { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
                { id: 'users', label: 'Kullanicilar', icon: Users },
                { id: 'series', label: 'Seriler', icon: BarChart3 },
                { id: 'reports', label: 'Raporlar', icon: Flag, badge: reports.filter(r => r.status === 'pending').length },
                { id: 'comments', label: 'Yorumlar', icon: MessageSquare },
                { id: 'tags', label: 'Etiket & Kategori', icon: Tags },
                { id: 'pages', label: 'Dinamik Sayfalar', icon: RefreshCw },
                { id: 'store', label: 'Magaza', icon: BarChart3 },
                { id: 'messages', label: 'Iletisim', icon: MessageSquare, badge: unreadMessageCount },
                { id: 'security', label: 'Guvenlik', icon: Shield, badge: unseenLogCount },
                { id: 'settings', label: 'Ayarlar', icon: Settings },
                { id: 'cloudflare', label: 'Cloudflare', icon: Upload },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as AdminTab)}
                  className={cn(
                    'group relative flex shrink-0 items-center justify-center gap-2 rounded-2xl px-3 py-2.5 text-[10px] font-black uppercase italic tracking-[0.08em] transition-all duration-300 sm:text-[11px] md:h-12 md:w-12 md:px-0 md:py-0 lg:h-auto lg:w-full lg:justify-start lg:gap-4 lg:px-5 lg:py-3.5 lg:tracking-[0.15em]',
                    activeTab === item.id
                      ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/30 lg:translate-x-2'
                      : 'text-white/40 hover:bg-white/5 hover:text-white'
                  )}
                  title={item.label}
                >
                  <item.icon size={22} className={cn('transition-all duration-300 lg:size-[18px]', activeTab === item.id ? 'scale-110' : 'group-hover:scale-110')} />
                  <span className="action-text md:hidden lg:inline">{item.label}</span>
                  {item.badge ? (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[8px] font-black italic text-white shadow-sm ring-2 ring-[#0b0b0b] transition-transform group-hover:scale-110 lg:top-auto lg:right-3 lg:h-5 lg:min-w-[20px] lg:px-1.5 lg:text-[9px] lg:ring-4">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              ))}
            </nav>
        </aside>
        <main className="min-w-0 p-4 sm:p-6 lg:p-8 xl:p-10">
          {loadErrors.length > 0 && <div className="mb-6 rounded-3xl border border-yellow-500/30 bg-yellow-500/10 p-4 text-sm text-yellow-100">Eksik yuklenen bolumler: {loadErrors.join(', ')}</div>}
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Panel ici ara..." className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600 lg:max-w-lg" />
            <button type="button" onClick={() => window.location.reload()} className="inline-flex items-center justify-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-white/50 hover:text-white"><RefreshCw size={12} />Yenile</button>
          </div>
          {loading ? <div className="flex h-60 items-center justify-center"><div className="h-10 w-10 animate-spin rounded-full border-4 border-orange-600 border-t-transparent" /></div> : <>
            {activeTab === 'dashboard' && <div className="space-y-4"><div className="stats-grid">{panelCard('Üye', stats.totalUsers, Users)}{panelCard('Seri', stats.totalSeries, Upload)}{panelCard('Bölüm', stats.totalChapters, Eye)}{panelCard('Okunma', stats.totalViews, BarChart3)}</div><div className="stats-grid">{panelCard('Bildiri', moderationStats.pendingReports, Flag)}{panelCard('G. Ban', moderationStats.bannedUsers, Hammer)}{panelCard('Y. Ban', moderationStats.commentBans, MessageSquare)}{panelCard('İ. Ban', moderationStats.reviewBans, AlertTriangle)}</div></div>}
            {activeTab === 'users' && (
              <div className="grid gap-6 xl:grid-cols-[minmax(40rem,1.25fr)_minmax(26rem,0.75fr)] xl:items-start">
                <div className="data-table-shell custom-scrollbar max-h-[34rem] rounded-3xl border border-white/10 bg-white/5">
                  <div className="min-w-[640px]">
                    <table className="w-full text-left text-sm table-fixed">
                      <thead className="hidden border-b border-white/10 bg-white/5 text-[10px] font-black uppercase tracking-[0.2em] text-white/40 lg:table-header-group">
                        <tr>
                          <th className="px-5 py-4 w-[300px]">Kullanıcı</th>
                          <th className="px-5 py-4 w-[170px]">Roller</th>
                          <th className="px-5 py-4 w-[120px]">Puan</th>
                          <th className="px-5 py-4 w-[90px]">Coin</th>
                          <th className="px-5 py-4 w-[100px]">Durum</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {users.filter(u => `${u.displayName} ${u.email} ${formatDisplayRoles(u.roles).join(' ')}`.toLowerCase().includes(search.toLowerCase())).map((item) => (
                          <tr key={item.uid} onClick={() => setSelectedUserId(item.uid)} className={cn('cursor-pointer transition-colors hover:bg-white/[0.02]', selectedUserId === item.uid && 'bg-orange-600/5')}>
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-white/10 bg-white/5">
                                  <img src={item.photoURL || undefined} alt={item.displayName} className="h-full w-full object-cover" />
                                </div>
                                <div className="min-w-0">
                                  <div className="truncate text-sm font-black uppercase tracking-tight text-white">{item.displayName}</div>
                                  <div className="truncate text-[10px] text-white/35">{item.email}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-4">
                              <div className="flex flex-wrap gap-1">
                                {formatDisplayRoles(item.roles).map((role) => (
                                  <span key={role} className="rounded-full bg-white/10 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-white/70">{role}</span>
                                ))}
                              </div>
                            </td>
                            <td className="px-5 py-4">
                              <div className="text-[10px] font-bold text-white/60">
                                <span className="text-emerald-500">{Number(item.dailyReadingPoints || 0).toFixed(1)}</span>
                                <span className="mx-1 opacity-30">/</span>
                                <span className="text-blue-400">{Number(item.creatorDailyPoints || 0).toFixed(1)}</span>
                              </div>
                            </td>
                            <td className="px-5 py-4">
                               <div className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600/10 px-2 py-1 text-[10px] font-black text-orange-400">
                                  {item.coinBalance || 0}
                               </div>
                            </td>
                            <td className="px-5 py-4">
                              {item.isBanned ? (
                                 <span className="rounded-full bg-red-600/20 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-red-400">YASAKLI</span>
                              ) : (
                                 <span className="rounded-full bg-emerald-600/20 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-emerald-400">AKTİF</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                {selectedUser ? (
                  <div className="rounded-3xl border border-white/10 bg-white/5 p-6 xl:min-h-[calc(100vh-9rem)]">
                    <div className="space-y-6">
                      <div>
                        <div className="text-xl font-black uppercase italic">{selectedUser.displayName}</div>
                        <div className="text-sm text-white/45">{selectedUser.email}</div>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                          <div className="text-[10px] font-black uppercase tracking-widest text-white/35">Okur Puani</div>
                          <div className="mt-2 text-2xl font-black text-white">{Number(selectedUser.dailyReadingPoints || 0).toFixed(1)}</div>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                          <div className="text-[10px] font-black uppercase tracking-widest text-white/35">Uretici Puani</div>
                          <div className="mt-2 text-2xl font-black text-white">{Number(selectedUser.creatorDailyPoints || 0).toFixed(1)}</div>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                          <div className="text-[10px] font-black uppercase tracking-widest text-white/35">Coin</div>
                          <div className="mt-2 text-2xl font-black text-orange-300">{selectedUser.coinBalance || 0}</div>
                        </div>
                      </div>
                      
                      <div className="flex flex-wrap gap-2 text-[10px] items-center italic mb-2 opacity-50">
                        {selectedUser.banReason && (
                          <span className="text-red-500 font-black">Neden: {selectedUser.banReason}</span>
                        )}
                        {Array.isArray(selectedUser.banActivityLog) && selectedUser.banActivityLog.length > 0 && (
                          <span className="text-yellow-500">Son Hareketler: {selectedUser.banActivityLog.slice(-3).join(', ')}</span>
                        )}
                        {(selectedUser.totalBanCount ?? 0) > 0 && (
                          <span className="rounded-full bg-red-600/20 px-2 py-0.5 text-red-100 font-black not-italic border border-red-500/20">Toplam Ban: {selectedUser.totalBanCount}</span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {roleCatalog.map((role) => (
                          <button
                            key={role}
                            type="button"
                            onClick={() => {
                              const isBaseRole = BASE_ROLES.includes(role.toLowerCase());
                              const currentRoles = selectedUser.roles || [];
                              let nextRoles = [...currentRoles];

                              // Protection: Fenoman cannot lose Admin role
                              if (selectedUser.displayName.toLowerCase() === 'fenoman' && role.toLowerCase() === 'admin' && currentRoles.includes('admin')) {
                                toast.error('Fenoman hesabının adminliği kaldırılamaz.');
                                return;
                              }
                              
                              if (isBaseRole) {
                                // Toggle base roles normally
                                const exists = nextRoles.some(r => r.toLowerCase() === role.toLowerCase());
                                if (exists) {
                                  nextRoles = nextRoles.filter((r) => r.toLowerCase() !== role.toLowerCase());
                                } else {
                                  nextRoles.push(role);
                                }
                              } else {
                                // Exclusive Level roles
                                const exists = nextRoles.some(r => r.toLowerCase() === role.toLowerCase());
                                if (exists) {
                                  // Clicking own role: deselect it
                                  nextRoles = nextRoles.filter((r) => r.toLowerCase() !== role.toLowerCase());
                                } else {
                                  // Clicking a NEW level: replace ANY other level
                                  // First remove all existing non-base roles
                                  nextRoles = nextRoles.filter((r) => BASE_ROLES.includes(r.toLowerCase()));
                                  // Add the new level
                                  nextRoles.push(role);
                                }
                              }
                              
                              void patchUser(selectedUser, {
                                roles: normalizeRoles(nextRoles),
                              }).then(() => toast.success('Yetki guncellendi.')).catch((error) => toast.error(error instanceof Error ? error.message : 'Yetki guncellenemedi.'));
                            }}
                            className={cn(
                              'rounded-full border px-3 py-2 text-[10px] font-black uppercase tracking-widest transition-all', 
                              formatDisplayRoles(selectedUser.roles).some(r => r.toLowerCase() === role.toLowerCase()) 
                                ? 'border-orange-600 bg-orange-600 text-white' 
                                : 'border-white/10 bg-white/5 text-white/50'
                            )}
                          >
                            {role}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            askConfirm({
                              title: selectedUser.isBanned ? 'Genel ban kaldirilsin mi?' : 'Genel ban uygulansin mi?',
                              body: `${selectedUser.displayName} icin genel ban durumu degisecek.`,
                              tone: 'danger',
                              confirmLabel: selectedUser.isBanned ? 'Ban kaldir' : 'Banla',
                              action: async () => {
                                let banReason = '';
                                if (!selectedUser.isBanned) {
                                  banReason = window.prompt(`Ban sebebi secin:\n${BAN_REASONS.join('\n')}`, BAN_REASONS[0]) || 'Kural ihlali';
                                }
                                await patchUser(selectedUser, { 
                                  isBanned: !selectedUser.isBanned,
                                  banReason: selectedUser.isBanned ? null : banReason
                                });
                                toast.success('Genel ban guncellendi.');
                              },
                            })
                          }
                          className={cn('rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest', selectedUser.isBanned ? 'bg-green-600 text-white' : 'bg-red-600 text-white')}
                        >
                          {selectedUser.isBanned ? 'Genel Bani Kaldir' : 'Genel Banla'}
                        </button>
                        {!selectedUser.roles.includes('admin') && (
                          <button
                            type="button"
                            onClick={() =>
                              askConfirm({
                                title: selectedUser.deleteScheduledFor ? 'Hesap silme iptal edilsin mi?' : 'Hesap kalici silme listesine alinsin mi?',
                                body: selectedUser.deleteScheduledFor ? `${selectedUser.displayName} icin silme karari iptal edilecek.` : `${selectedUser.displayName} 3 gun sonra kalici olarak silinecek. Seriler ve Cloudflare dosyalari da silinir.`,
                                tone: 'danger',
                                confirmLabel: selectedUser.deleteScheduledFor ? 'Silmeyi iptal et' : 'Silmeyi planla',
                                action: async () => {
                                  await patchUser(selectedUser, { deleteScheduledFor: selectedUser.deleteScheduledFor ? null : new Date(Date.now() + 3 * 86400000).toISOString() });
                                  toast.success(selectedUser.deleteScheduledFor ? 'Silme karari iptal edildi.' : 'Hesap silme karari planlandi.');
                                },
                              })
                            }
                            className="rounded-full bg-red-950 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-red-200"
                          >
                            {selectedUser.deleteScheduledFor ? 'Silmeyi Iptal Et' : 'Hesabi Kalici Sil'}
                          </button>
                        )}
                      </div>
                      <div className="space-y-2">
                        <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Yorum Banlari</div>
                        <div className="flex items-center gap-2">
                          <select 
                            onChange={(e) => {
                              const day = Number(e.target.value);
                              if (!day) return;
                              askConfirm({
                                title: 'Yorum bani uygulansin mi?',
                                body: `${selectedUser.displayName} ${day} gun yorum yazamasin.`,
                                tone: 'warning',
                                confirmLabel: `${day} gun banla`,
                                action: async () => {
                                  const banReason = window.prompt(`Ban sebebi secin:\n${BAN_REASONS.join('\n')}`, BAN_REASONS[0]) || 'Kural ihlali';
                                  await setBanUntil(selectedUser, 'commentBanUntil', day);
                                  await patchUser(selectedUser, { banReason });
                                  toast.success('Yorum bani uygulandi.');
                                },
                              });
                              e.target.value = "";
                            }}
                            className="rounded-full bg-white/10 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white/70 outline-none border border-white/5 focus:border-orange-600/50 transition-all [&>option]:bg-[#0b0b0b]"
                          >
                            <option value="">Süre Seçin</option>
                            {BAN_DAYS.map(day => <option key={day} value={day}>{day} gün</option>)}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              askConfirm({
                                title: 'Yorum bani kaldirilsin mi?',
                                body: `${selectedUser.displayName} icin yorum bani kaldirilacak.`,
                                tone: 'warning',
                                confirmLabel: 'Bani kaldir',
                                action: async () => {
                                  await setBanUntil(selectedUser, 'commentBanUntil');
                                  toast.success('Yorum bani kaldirildi.');
                                },
                              })
                            }
                            className="rounded-full bg-red-600 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white"
                          >
                            Kaldir
                          </button>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Inceleme Banlari</div>
                        <div className="flex items-center gap-2">
                          <select 
                            onChange={(e) => {
                              const day = Number(e.target.value);
                              if (!day) return;
                              askConfirm({
                                title: 'Inceleme bani uygulansin mi?',
                                body: `${selectedUser.displayName} ${day} gun inceleme yazamasin.`,
                                tone: 'warning',
                                confirmLabel: `${day} gun banla`,
                                action: async () => {
                                  const banReason = window.prompt(`Ban sebebi secin:\n${BAN_REASONS.join('\n')}`, BAN_REASONS[0]) || 'Kural ihlali';
                                  await setBanUntil(selectedUser, 'reviewBanUntil', day);
                                  await patchUser(selectedUser, { banReason });
                                  toast.success('Inceleme bani uygulandi.');
                                },
                              });
                              e.target.value = "";
                            }}
                            className="rounded-full bg-white/10 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white/70 outline-none border border-white/5 focus:border-orange-600/50 transition-all [&>option]:bg-[#0b0b0b]"
                          >
                            <option value="">Süre Seçin</option>
                            {BAN_DAYS.map(day => <option key={day} value={day}>{day} gün</option>)}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              askConfirm({
                                title: 'Inceleme bani kaldirilsin mi?',
                                body: `${selectedUser.displayName} icin inceleme bani kaldirilacak.`,
                                tone: 'warning',
                                confirmLabel: 'Bani kaldir',
                                action: async () => {
                                  await setBanUntil(selectedUser, 'reviewBanUntil');
                                  toast.success('Inceleme bani kaldirildi.');
                                },
                              })
                            }
                            className="rounded-full bg-red-600 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white"
                          >
                            Kaldir
                          </button>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Sohbet Banlari</div>
                        <div className="flex items-center gap-2">
                          <select 
                            onChange={(e) => {
                              const day = Number(e.target.value);
                              if (!day) return;
                              askConfirm({
                                title: 'Sohbet bani uygulansin mi?',
                                body: `${selectedUser.displayName} ${day} gun chatte konusamasin.`,
                                tone: 'warning',
                                confirmLabel: `${day} gun banla`,
                                action: async () => {
                                  const banReason = window.prompt(`Ban sebebi secin:\n${BAN_REASONS.join('\n')}`, BAN_REASONS[0]) || 'Kural ihlali';
                                  await setBanUntil(selectedUser, 'chatBanUntil', day);
                                  await patchUser(selectedUser, { banReason });
                                  toast.success('Sohbet bani uygulandi.');
                                },
                              });
                              e.target.value = "";
                            }}
                            className="rounded-full bg-white/10 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white/70 outline-none border border-white/5 focus:border-orange-600/50 transition-all [&>option]:bg-[#0b0b0b]"
                          >
                            <option value="">Süre Seçin</option>
                            {BAN_DAYS.map(day => <option key={day} value={day}>{day} gün</option>)}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              askConfirm({
                                title: 'Sohbet bani kaldirilsin mi?',
                                body: `${selectedUser.displayName} icin sohbet bani kaldirilacak.`,
                                tone: 'warning',
                                confirmLabel: 'Bani kaldir',
                                action: async () => {
                                  await setBanUntil(selectedUser, 'chatBanUntil');
                                  toast.success('Sohbet bani kaldirildi.');
                                },
                              })
                            }
                            className="rounded-full bg-red-600 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white"
                          >
                            Kaldir
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-6 flex min-h-[260px] items-center justify-center rounded-3xl border border-dashed border-white/10 bg-white/5 text-center text-sm text-white/35">Soldan bir kullanici sec.</div>
                )}
              </div>
            )}
            {activeTab === 'security' && (
                <div className="space-y-8">
                  {/* Birleştirilmiş Güvenlik ve Ban Paneli */}
                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                    {/* Hızlı Aksiyonlar ve Filtreler */}
                    <div className="rounded-[2.5rem] border border-white/10 bg-white/5 p-8 flex flex-col justify-between">
                      <div>
                        <h3 className="text-xl font-black uppercase italic tracking-tighter text-white">Erişim Kontrolü</h3>
                        <p className="mt-2 text-xs text-white/40">Sitedeki aktif banlar ve güvenlik kısıtlamalarını buradan yönetin.</p>
                      </div>
                      <div className="mt-8 flex flex-wrap gap-2">
                        <button 
                          onClick={() => askConfirm({
                            title: 'Tüm Banları Kaldır',
                            body: 'Tüm IP banları kalıcı olarak kaldırılacak. Emin misiniz?',
                            tone: 'danger',
                            confirmLabel: 'Temizle',
                            action: async () => {
                              await Promise.all(bannedIps.map(b => api.deleteAdminBannedIp(b.ip)));
                              setBannedIps([]);
                              toast.success('Tüm banlar kaldırıldı.');
                            }
                          })}
                          className="rounded-full bg-white/5 px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-white hover:bg-red-600 transition-all"
                        >
                          Tüm IP Banları Kaldır
                        </button>
                        <button 
                          onClick={() => askConfirm({
                            title: 'Logları Temizle',
                            body: 'Tüm güvenlik logları kalıcı olarak silinecek.',
                            tone: 'warning',
                            confirmLabel: 'Temizle',
                            action: async () => {
                              await api.deleteAdminLoginAttempts();
                              setSecurityLogs([]);
                              setLoginAttempts([]);
                              toast.success('Loglar temizlendi.');
                            }
                          })}
                          className="rounded-full bg-white/5 px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-white hover:bg-orange-600 transition-all"
                        >
                          Güvenlik Loglarını Temizle
                        </button>
                      </div>
                    </div>

                    {/* Aktif Banlı IP'ler Listesi (Akordiyon) */}
                    <div className="rounded-[2.5rem] border border-white/10 bg-white/5 overflow-hidden">
                      <button 
                        onClick={() => setCollapsedLogs(prev => ({ ...prev, bans: !prev.bans }))}
                        className="flex w-full items-center justify-between px-8 py-6 text-left hover:bg-white/[0.02] transition-colors"
                      >
                        <div>
                          <h3 className="text-lg font-black uppercase italic tracking-tighter text-white">Aktif IP Banlar</h3>
                          <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest mt-0.5">{bannedIps.length} Kayıt</p>
                        </div>
                        <div className={cn('transform transition-transform', !collapsedLogs.bans && 'rotate-180')}><RefreshCw size={18} /></div>
                      </button>
                      
                      {!collapsedLogs.bans && (
                        <div className="border-t border-white/10 p-4">
                          <div className="max-h-[300px] overflow-y-auto custom-scrollbar">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="text-white/30 font-black uppercase tracking-widest">
                                  <th className="px-4 py-2">IP Adresi</th>
                                  <th className="px-4 py-2">Tarih</th>
                                  <th className="px-4 py-2 text-right">Aksiyon</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/5">
                                {bannedIps.map(ban => (
                                  <tr key={ban.ip} className="hover:bg-white/[0.01]">
                                    <td className="px-4 py-3 font-mono text-orange-400">{ban.ip}</td>
                                    <td className="px-4 py-3 text-white/40">{formatDate(ban.createdAt)}</td>
                                    <td className="px-4 py-3 text-right">
                                      <button 
                                        onClick={() => api.deleteAdminBannedIp(ban.ip).then(() => setBannedIps(curr => curr.filter(b => b.ip !== ban.ip)))}
                                        className="text-red-500 hover:underline"
                                      >
                                        Kaldır
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                                {bannedIps.length === 0 && <tr><td colSpan={3} className="px-4 py-8 text-center text-white/20 italic">Aktif ban yok.</td></tr>}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Güvenlik Günlüğü (Akordiyon Loglar) */}
                  <div className="rounded-[2.5rem] border border-white/10 bg-white/5 overflow-hidden">
                    <button 
                      onClick={() => {
                        setCollapsedLogs(prev => ({ ...prev, security: !prev.security }));
                        if (securityLogs.length > 0) {
                          const lastId = securityLogs[0].id;
                          setLastSeenLogId(lastId);
                          localStorage.setItem('admin_last_seen_log', lastId);
                        }
                      }}
                      className="flex w-full items-center justify-between px-8 py-6 text-left hover:bg-white/[0.02] transition-colors"
                    >
                      <div>
                        <div className="flex items-center gap-3">
                          <h3 className="text-xl font-black uppercase italic tracking-tighter text-white">Güvenlik Günlüğü</h3>
                          {securityLogs.length > 0 && securityLogs[0].id !== lastSeenLogId && (
                            <span className="flex h-5 items-center justify-center rounded-full bg-red-600 px-2 text-[9px] font-black italic text-white ring-4 ring-red-600/20">
                              YENİ
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-white/40">Şüpheli aktiviteler ve engellenen denemeler.</p>
                      </div>
                      <div className={cn('transform transition-transform', !collapsedLogs.security && 'rotate-180')}><RefreshCw size={20} /></div>
                    </button>

                    {!collapsedLogs.security && (
                      <div className="border-t border-white/10">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead>
                              <tr className="border-b border-white/5 bg-white/[0.02] text-[10px] font-black uppercase tracking-widest text-white/30">
                                <th className="px-8 py-4">IP / Cihaz</th>
                                <th className="px-8 py-4">Tip</th>
                                <th className="px-8 py-4">Sayi/Sure</th>
                                <th className="px-8 py-4 text-right">Zaman</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                              {securityLogs.map((log) => (
                                <tr key={log.id} className="group hover:bg-white/[0.01]">
                                  <td className="px-8 py-5">
                                    <div className="font-mono text-sm text-orange-400">{log.ip}</div>
                                    <div className="mt-1 text-[10px] text-white/30 truncate max-w-[200px]">{log.userAgent}</div>
                                  </td>
                                  <td className="px-8 py-5">
                                    <span className="rounded-full bg-white/10 px-2 py-1 text-[9px] font-black uppercase tracking-widest text-white/60">
                                      {log.type}
                                    </span>
                                  </td>
                                  <td className="px-8 py-5">
                                    <div className="flex items-center gap-2">
                                      <span className="font-black text-white">{log.count || 1} kez</span>
                                      <span className="text-[10px] text-white/30 lowercase tracking-widest">deneme</span>
                                    </div>
                                    <div className="text-[9px] text-white/20 mt-0.5 italic">Son 15 dakika icinde</div>
                                  </td>
                                  <td className="px-8 py-5 text-right tabular-nums text-white/40">
                                    {formatDate(log.updatedAt || log.createdAt)}
                                  </td>
                                </tr>
                              ))}
                              {securityLogs.length === 0 && (
                                <tr>
                                  <td colSpan={4} className="px-8 py-12 text-center text-white/20 italic">Kayitli log bulunmadi.</td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Son Giriş Denemeleri (Akordiyon) */}
                  <div className="rounded-[2.5rem] border border-white/10 bg-white/5 overflow-hidden">
                    <button 
                      onClick={() => setCollapsedLogs(prev => ({ ...prev, login: !prev.login }))}
                      className="flex w-full items-center justify-between px-8 py-6 text-left hover:bg-white/[0.02] transition-colors"
                    >
                      <div>
                        <h3 className="text-xl font-black uppercase italic tracking-tighter text-white">Giriş Denemeleri</h3>
                        <p className="mt-1 text-xs text-white/40">Tüm giriş aktiviteleri ve IP bilgileri.</p>
                      </div>
                      <div className={cn('transform transition-transform', !collapsedLogs.login && 'rotate-180')}><RefreshCw size={20} /></div>
                    </button>

                    {!collapsedLogs.login && (
                      <div className="border-t border-white/10">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead>
                              <tr className="border-b border-white/5 bg-white/[0.02] text-[10px] font-black uppercase tracking-widest text-white/30">
                                <th className="px-8 py-4">IP / Scope</th>
                                <th className="px-8 py-4">Deneme</th>
                                <th className="px-8 py-4">Pencere Baslangici</th>
                                <th className="px-8 py-4 text-right">Blok Bitisi</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                              {loginAttempts.map((log) => (
                                <tr key={log.key} className="hover:bg-white/[0.01]">
                                  <td className="px-8 py-4">
                                    <div className="flex items-center gap-4">
                                      <div className="h-2 w-2 rounded-full bg-emerald-500" />
                                      <div>
                                        <div className="font-mono text-xs text-white/60">{log.ip}</div>
                                        <div className="mt-1 text-[10px] uppercase tracking-widest text-white/25">{log.scope}</div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-8 py-4 text-white/40 italic text-xs">{log.count} deneme</td>
                                  <td className="px-8 py-4 tabular-nums text-[10px] text-white/35">{formatDate(log.windowStartedAt)}</td>
                                  <td className="px-8 py-4 text-right tabular-nums text-[10px] text-white/20">{log.blockedUntil ? formatDate(log.blockedUntil) : '-'}</td>
                                </tr>
                              ))}
                              {loginAttempts.length === 0 && <tr><td colSpan={4} className="px-8 py-12 text-center text-white/20 italic">Kayitli giris denemesi yok.</td></tr>}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            {activeTab === 'series' && (
                    <div className="overflow-x-auto rounded-[2rem] border border-white/10 bg-white/5 custom-scrollbar">
                      <div className="data-table-width min-w-[1200px]">
                        <div className="grid grid-cols-[100px_minmax(250px,1fr)_100px_100px_120px_minmax(300px,auto)] gap-4 border-b border-white/10 bg-white/[0.04] px-6 py-5 text-[10px] font-black uppercase tracking-[0.24em] text-white/35">
                          <div>Kapak</div>
                          <div>Eser Bilgisi</div>
                          <div className="text-center">Bölüm</div>
                          <div className="text-center">Takip</div>
                          <div className="text-center">Puan</div>
                          <div className="text-right">İşlemler</div>
                        </div>
                        <div className="divide-y divide-white/5">
                          {filteredSeries.map((item) => (
                            <div key={item.id} className="grid grid-cols-[100px_minmax(250px,1fr)_100px_100px_120px_minmax(300px,auto)] gap-4 px-6 py-5 transition-colors hover:bg-white/[0.02]">
                              <div className="aspect-[3/4] overflow-hidden rounded-[1.25rem] border border-white/10 bg-black/30 shadow-xl">
                                {item.coverURL ? <img src={resolveAssetUrl(item.coverURL)} alt={item.title} className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-[10px] font-black uppercase text-white/20">Kapak Yok</div>}
                              </div>
                              <div className="min-w-0 py-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="rounded-full bg-orange-600/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-orange-400">{item.type}</span>
                                  <span className="rounded-full bg-white/5 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-white/30">{item.status}</span>
                                </div>
                                <div className="mt-3 truncate text-base font-black uppercase italic tracking-tight text-white">{item.title}</div>
                                <div className="mt-2 line-clamp-2 text-xs leading-relaxed text-white/40">{item.description}</div>
                              </div>
                              <div className="flex items-center justify-center py-1 text-sm font-black text-white/80">{item.chapterCount}</div>
                              <div className="flex items-center justify-center py-1 text-sm font-black text-white/80">{item.followCount}</div>
                              <div className="flex items-center justify-center py-1">
                                 <div className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600/10 px-2 py-1 text-[11px] font-black text-orange-400">
                                   {(item.starAverage || 0).toFixed(1)}
                                 </div>
                              </div>
                              <div className="flex items-center justify-end gap-2 py-1">
                                <button type="button" onClick={() => setSelectedSeriesId(item.id)} className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-white/40 hover:bg-white/10 hover:text-white transition-all"><Pencil size={16} /></button>
                                <button type="button" onClick={() => openSeriesTab(item.id)} className="rounded-xl bg-orange-600 px-5 py-2.5 text-[10px] font-black uppercase tracking-widest text-white hover:scale-[1.02] transition-all">PANEL</button>
                                <button type="button" onClick={() => askConfirm({ title: 'Seri silinsin mi?', body: `${item.title} kalici olarak silinecektir.`, tone: 'danger', confirmLabel: 'Seriyi sil', action: () => runLocked(`series-delete-${item.id}`, async () => { await api.deleteSeries(item.id); setSeries((current) => current.filter((s) => s.id !== item.id)); toast.success('Seri silindi.'); }) })} className="rounded-xl bg-rose-600/10 p-2.5 text-rose-500 hover:bg-rose-600 hover:text-white transition-all"><Trash2 size={16} /></button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
            )}
            {activeTab === 'reports' && (
              <div className="space-y-8">
                <section className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-lg font-black uppercase tracking-widest text-orange-400">Bekleyenler</h3>
                    <span className="rounded-full bg-orange-600/10 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-orange-300">{pendingReports.length}</span>
                  </div>
                  <div className="data-table-shell custom-scrollbar rounded-3xl border border-white/10 bg-white/5">
                    <div className="w-full lg:min-w-[1000px]">
                      <table className="w-full text-left text-sm table-fixed">
                        <thead className="hidden border-b border-white/10 bg-white/5 text-[10px] font-black uppercase tracking-[0.2em] text-white/40 lg:table-header-group">
                          <tr>
                            <th className="px-5 py-4">Bildiri Tipi</th>
                            <th className="px-5 py-4">Açıklama</th>
                            <th className="px-5 py-4">Hedef İçerik (Kısa)</th>
                            <th className="px-5 py-4 text-right">İşlem</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {pendingReports.length === 0 && <tr><td colSpan={4} className="px-5 py-6 text-center text-sm text-white/30 truncate">Bekleyen bildiri yok.</td></tr>}
                          {pendingReports.map((item) => renderReportRow(item))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
                <section className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-lg font-black uppercase tracking-widest text-emerald-400">Tamamlananlar</h3>
                    <span className="rounded-full bg-emerald-600/10 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-emerald-300">{completedReports.length}</span>
                  </div>
                  <div className="data-table-shell custom-scrollbar rounded-3xl border border-white/10 bg-white/5">
                    <div className="w-full lg:min-w-[1000px]">
                      <table className="w-full text-left text-sm table-fixed">
                        <thead className="hidden border-b border-white/10 bg-white/5 text-[10px] font-black uppercase tracking-[0.2em] text-white/40 lg:table-header-group">
                          <tr>
                            <th className="px-5 py-4">Bildiri Tipi</th>
                            <th className="px-5 py-4">Açıklama</th>
                            <th className="px-5 py-4">Hedef İçerik (Kısa)</th>
                            <th className="px-5 py-4 text-right">İşlem</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {completedReports.map((item) => renderReportRow(item, true))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              </div>
            )}
            {activeTab === 'comments' && (
              <div className="data-table-shell custom-scrollbar rounded-3xl border border-white/10 bg-white/5">
                <div className="w-full lg:min-w-[1000px]">
                  <table className="w-full text-left text-sm table-fixed">
                    <thead className="hidden border-b border-white/10 bg-white/5 text-[10px] font-black uppercase tracking-[0.2em] text-white/40 lg:table-header-group">
                      <tr>
                        <th className="px-5 py-4">Kullanıcı</th>
                        <th className="px-5 py-4">Bilgi</th>
                        <th className="px-5 py-4">Yorum</th>
                        <th className="px-5 py-4 text-right">İşlem</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredComments.map((item) => renderCommentRow(item))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {activeTab === 'pages' && (
              <div className="space-y-6">
              <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
                <div className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-black uppercase tracking-widest text-white/50">Dinamik Sayfa Stüdyosu</div>
                      <div className="mt-1 text-sm text-white/45">Header, nav ve footer yerleşimleri için hassas sayfa akışı.</div>
                    </div>
                    <button type="button" onClick={resetPageDraft} className="rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/75">Temizle</button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button type="button" onClick={() => setPageDraft((current) => ({ ...current, location: 'header', contentType: 'text' }))} className={cn('rounded-2xl border px-4 py-4 text-left', pageDraft.location === 'header' ? 'border-orange-500/40 bg-orange-600/10 text-white' : 'border-white/10 bg-white/5 text-white/65')}>
                      <div className="text-[10px] font-black uppercase tracking-widest">Header Kısayolu</div>
                      <div className="mt-2 text-xs text-white/45">Üst bar hızlı bağlantı sayfası.</div>
                    </button>
                    <button type="button" onClick={() => setPageDraft((current) => ({ ...current, location: 'nav', contentType: 'text' }))} className={cn('rounded-2xl border px-4 py-4 text-left', pageDraft.location === 'nav' ? 'border-orange-500/40 bg-orange-600/10 text-white' : 'border-white/10 bg-white/5 text-white/65')}>
                      <div className="text-[10px] font-black uppercase tracking-widest">Nav Kısayolu</div>
                      <div className="mt-2 text-xs text-white/45">Ana gezinmede görünür bağlantı.</div>
                    </button>
                    <button type="button" onClick={() => setPageDraft((current) => ({ ...current, location: 'footer', contentType: 'text' }))} className={cn('rounded-2xl border px-4 py-4 text-left', pageDraft.location === 'footer' ? 'border-orange-500/40 bg-orange-600/10 text-white' : 'border-white/10 bg-white/5 text-white/65')}>
                      <div className="text-[10px] font-black uppercase tracking-widest">Footer Kısayolu</div>
                      <div className="mt-2 text-xs text-white/45">Kurallar, destek ve sabit sayfalar.</div>
                    </button>
                    <button type="button" onClick={() => setPageDraft((current) => ({ ...current, contentType: current.contentType === 'table' ? 'text' : 'table' }))} className={cn('rounded-2xl border px-4 py-4 text-left', pageDraft.contentType === 'table' ? 'border-orange-500/40 bg-orange-600/10 text-white' : 'border-white/10 bg-white/5 text-white/65')}>
                      <div className="text-[10px] font-black uppercase tracking-widest">Tablo Modu</div>
                      <div className="mt-2 text-xs text-white/45">Karşılaştırma ve şartlar tablosu üretir.</div>
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <input value={pageDraft.title} onChange={(event) => setPageDraft((current) => ({ ...current, title: event.target.value, slug: current.slug || slugifyPage(event.target.value) }))} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Sayfa basligi" />
                      <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">Baslik: menude ve sayfa basinda gorunur.</div>
                    </div>
                    <div className="space-y-2">
                      <input value={pageDraft.slug} onChange={(event) => setPageDraft((current) => ({ ...current, slug: slugifyPage(event.target.value) }))} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="slug" />
                      <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">Slug: sayfa linkinin son kismi.</div>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <select value={pageDraft.location} onChange={(event) => setPageDraft((current) => ({ ...current, location: event.target.value }))} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600 [&>option]:bg-[#0b0b0b] [&>option]:text-white">
                        <option value="header">header</option>
                        <option value="nav">nav</option>
                        <option value="footer">footer</option>
                      </select>
                      <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">Konum: linkin sitede gunecegi alan.</div>
                    </div>
                    <div className="space-y-2">
                      <select value={pageDraft.contentType} onChange={(event) => setPageDraft((current) => ({ ...current, contentType: event.target.value }))} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600 [&>option]:bg-[#0b0b0b] [&>option]:text-white">
                        <option value="text">text</option>
                        <option value="table">table</option>
                      </select>
                      <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">Icerik tipi: normal metin ya da tablo duzeni.</div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <input type="number" value={pageDraft.sortOrder} onChange={(event) => setPageDraft((current) => ({ ...current, sortOrder: Number(event.target.value || 0) }))} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Sira" />
                    <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">Sira: link listelerinde yukari-asagi konumu.</div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-xs text-white/45">
                    <div className="font-black uppercase tracking-widest text-white/55">Onizleme URL</div>
                    <div className="mt-2 break-all text-white/75">/{pageDraft.slug || 'ornek-sayfa'}</div>
                  </div>
                  <div className="grid gap-3 lg:grid-cols-2">
                    <div className="space-y-2">
                      <textarea value={pageDraft.lead} onChange={(event) => setPageDraft((current) => ({ ...current, lead: event.target.value }))} rows={3} className="w-full resize-none rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Ust aciklama" />
                      <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">Ust aciklama: basligin altinda kisa tanitim.</div>
                    </div>
                    <div className="space-y-2">
                      <textarea value={pageDraft.note} onChange={(event) => setPageDraft((current) => ({ ...current, note: event.target.value }))} rows={3} className="w-full resize-none rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Alt not" />
                      <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">Alt not: sayfa sonunda ek bilgi kutusu.</div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <textarea value={pageDraft.body} onChange={(event) => setPageDraft((current) => ({ ...current, body: event.target.value }))} rows={6} className="w-full resize-none rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Ana icerik" />
                    <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">Ana icerik: sayfanin ana metin alani.</div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <input value={pageDraft.ctaLabel} onChange={(event) => setPageDraft((current) => ({ ...current, ctaLabel: event.target.value }))} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Buton yazisi" />
                      <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">Buton yazisi: sayfa sonunda cagrı butonu.</div>
                    </div>
                    <div className="space-y-2">
                      <input value={pageDraft.ctaUrl} onChange={(event) => setPageDraft((current) => ({ ...current, ctaUrl: event.target.value }))} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="https://..." />
                      <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">Buton linki: tiklaninca acilacak adres.</div>
                    </div>
                  </div>
                  {pageDraft.contentType === 'table' && <textarea value={pageDraft.tableText} onChange={(event) => setPageDraft((current) => ({ ...current, tableText: event.target.value }))} rows={4} className="w-full resize-none rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Tablo satirlari: hucre1 | hucre2" />}
                  <label className="flex items-center gap-3 text-sm text-white/70"><input type="checkbox" checked={pageDraft.isPublished} onChange={(event) => setPageDraft((current) => ({ ...current, isPublished: event.target.checked }))} />Yayinda</label>
                  <div className="flex flex-wrap gap-3">
                    <button type="button" onClick={() => void (editingPageId ? api.updateAdminPage(editingPageId, { title: pageDraft.title, slug: pageDraft.slug || slugifyPage(pageDraft.title), location: pageDraft.location as CustomPage['location'], contentType: pageDraft.contentType as CustomPage['contentType'], body: buildPageBody(), table: parseTableText(pageDraft.tableText), isPublished: pageDraft.isPublished, sortOrder: pageDraft.sortOrder }) : api.createAdminPage({ title: pageDraft.title, slug: pageDraft.slug || slugifyPage(pageDraft.title), location: pageDraft.location as CustomPage['location'], contentType: pageDraft.contentType as CustomPage['contentType'], body: buildPageBody(), table: parseTableText(pageDraft.tableText), isPublished: pageDraft.isPublished, sortOrder: pageDraft.sortOrder })).then((response: any) => { const nextPage = response.page; setPages((current) => editingPageId ? current.map((item) => item.id === editingPageId ? nextPage : item).sort((a, b) => a.sortOrder - b.sortOrder) : [...current, nextPage].sort((a, b) => a.sortOrder - b.sortOrder)); resetPageDraft(); toast.success(editingPageId ? 'Sayfa guncellendi.' : 'Sayfa olusturuldu.'); }).catch((error) => toast.error(error instanceof Error ? error.message : 'Sayfa kaydedilemedi.'))} className="flex-1 rounded-2xl bg-orange-600 px-5 py-4 text-sm font-black uppercase tracking-widest text-white">{editingPageId ? 'Sayfayi Guncelle' : 'Sayfa Olustur'}</button>
                    <button type="button" onClick={resetPageDraft} className="rounded-2xl bg-white/10 px-5 py-4 text-sm font-black uppercase tracking-widest text-white/80">Sifirla</button>
                  </div>
                </div>
              </div>

              <div className="space-y-3 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
                <div className="text-xs font-black uppercase tracking-widest text-white/50">Mevcut Sayfalar</div>
                {pages.map((page) => <div key={page.id} className="grid gap-3 rounded-2xl border border-white/10 bg-black/20 p-4 xl:grid-cols-[minmax(0,1fr)_130px_130px_130px_auto]"><div className="min-w-0"><div className="truncate text-sm font-black uppercase italic text-white">{page.title}</div><div className="mt-1 truncate text-[10px] font-bold uppercase tracking-widest text-white/35">/{page.slug || page.id}</div><div className="mt-2 flex flex-wrap gap-2"><span className="rounded-full bg-white/10 px-2 py-1 text-[10px] font-black uppercase tracking-widest text-white/55">{page.location}</span><span className="rounded-full bg-white/10 px-2 py-1 text-[10px] font-black uppercase tracking-widest text-white/55">{page.contentType}</span></div></div><select value={page.location} onChange={(event) => void api.updateAdminPage(page.id, { location: event.target.value as CustomPage['location'] }).then((response) => setPages((current) => current.map((item) => item.id === page.id ? response.page : item))).catch((error) => toast.error(error instanceof Error ? error.message : 'Sayfa guncellenemedi.'))} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-xs outline-none focus:border-orange-600"><option value="header">header</option><option value="nav">nav</option><option value="footer">footer</option></select><input type="number" value={page.sortOrder} onChange={(event) => void api.updateAdminPage(page.id, { sortOrder: Number(event.target.value || 0) }).then((response) => setPages((current) => current.map((item) => item.id === page.id ? response.page : item).sort((a, b) => a.sortOrder - b.sortOrder))).catch((error) => toast.error(error instanceof Error ? error.message : 'Sira guncellenemedi.'))} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-xs outline-none focus:border-orange-600" /><label className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-[10px] font-black uppercase tracking-widest text-white/60"><input type="checkbox" checked={page.isPublished} onChange={(event) => void api.updateAdminPage(page.id, { isPublished: event.target.checked }).then((response) => setPages((current) => current.map((item) => item.id === page.id ? response.page : item))).catch((error) => toast.error(error instanceof Error ? error.message : 'Durum guncellenemedi.'))} />Yayinda</label><div className="flex flex-wrap gap-2"><button type="button" onClick={() => { const parsedBody = parsePageBody(page.body); setEditingPageId(page.id); setPageDraft({ title: page.title, slug: page.slug, location: page.location, contentType: page.contentType, lead: parsedBody.lead, body: parsedBody.body, note: parsedBody.note, ctaLabel: parsedBody.ctaLabel, ctaUrl: parsedBody.ctaUrl, tableText: page.table.map((row) => row.join(' | ')).join('\n'), isPublished: page.isPublished, sortOrder: page.sortOrder }); setActiveTab('pages'); }} className="rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/80">Duzenle</button><button type="button" onClick={() => askConfirm({ title: 'Sayfa silinsin mi?', body: `${page.title} kalici olarak silinecek.`, tone: 'danger', confirmLabel: 'Sayfayi sil', action: async () => { await api.deleteAdminPage(page.id); setPages((current) => current.filter((item) => item.id !== page.id)); if (editingPageId === page.id) resetPageDraft(); } })} className="rounded-full bg-red-600 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white">Sil</button></div></div>)}
              </div>

              {siteSettings && (
                <LayoutStudioEditor
                  value={layoutStudioConfig}
                  onChange={updateLayoutStudioConfig}
                  onSave={saveLayoutStudioConfig}
                  onReset={resetLayoutStudioConfig}
                  saving={layoutStudioSaving}
                />
              )}
            </div>
            )}
            {activeTab === 'settings' && siteSettings && (
              <div className="space-y-6">
              <div className="flex flex-wrap gap-2">
                {[
                  ['general', 'Genel'],
                  ['reading', 'Okuma & Puan'],
                  ['roles', 'Roller'],
                  ['themes', 'Temalar'],
                  ['showcase', 'One Cikanlar'],
                  ['ads', 'Reklamlar'],
                  ['notifications', 'Bildirim & Sesler'],
                  ['bulk', 'Toplu Mesaj'],
                  ['quotes', 'Alıntılar'],
                ].map(([key, label]) => (
                  <button key={key} type="button" onClick={() => { setSettingsSubTab(key as SettingsSubTab); if (key === 'roles') setTierSubTab('roles'); }} className={cn('rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest', settingsSubTab === key ? 'bg-orange-600 text-white' : 'bg-white/10 text-white/60')}>
                    {label}
                  </button>
                ))}
              </div>
              {settingsSubTab === 'general' && (<div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                <div className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
                  <label className="space-y-1 block max-w-full"><span className="text-xs font-bold uppercase tracking-widest text-white/45 ml-2">Site Adi</span><input value={siteSettings.siteName} onChange={(event) => setSiteSettings({ ...siteSettings, siteName: event.target.value })} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Site adi" /></label>
                  <label className="space-y-1 block max-w-full"><span className="text-xs font-bold uppercase tracking-widest text-white/45 ml-2">Sayfa Baslik Metni</span><input value={siteSettings.siteTitleText || ''} onChange={(event) => setSiteSettings({ ...siteSettings, siteTitleText: event.target.value })} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Sayfa baslik metni" /></label>
                  <label className="space-y-1 block max-w-full"><span className="text-xs font-bold uppercase tracking-widest text-white/45 ml-2">Logo URL</span><div className="flex gap-2"><input value={siteSettings.logoURL || ''} onChange={(event) => setSiteSettings({ ...siteSettings, logoURL: event.target.value })} className="min-w-0 flex-1 rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Logo URL" /><label className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-orange-500/25 bg-orange-600/10 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-orange-300 transition-colors hover:bg-orange-600 hover:text-white"><Upload size={14} />PC<input type="file" className="hidden" accept="image/jpeg, image/png, image/webp, image/svg+xml" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; const toastId = toast.loading('Logo yukleniyor...'); uploadImage(file, 'logos').then(({ fileUrl }) => { setSiteSettings({ ...siteSettings, logoURL: fileUrl }); toast.success('Logo yuklendi.', { id: toastId }); }).catch((error) => toast.error(error instanceof Error ? error.message : 'Logo yuklenemedi.', { id: toastId })); }} /></label></div></label>
                  <label className="space-y-1 block max-w-full"><span className="text-xs font-bold uppercase tracking-widest text-white/45 ml-2">Favicon URL</span><input value={siteSettings.faviconURL || ''} onChange={(event) => setSiteSettings({ ...siteSettings, faviconURL: event.target.value })} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Favicon URL" /></label>
                  <label className="space-y-1 block max-w-full"><span className="text-xs font-bold uppercase tracking-widest text-white/45 ml-2">Anasayfa Yapisı</span><select value={siteSettings.homepageLayout || 'grid'} onChange={(event) => setSiteSettings({ ...siteSettings, homepageLayout: event.target.value as SiteSettings['homepageLayout'] })} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600">
                    <option value="grid">Grid</option>
                    <option value="list">Liste</option>
                    <option value="compact">Kompakt</option>
                  </select></label>
                  <label className="space-y-1 block max-w-full">
                    <span className="text-xs font-black uppercase tracking-widest text-orange-500/80 ml-2">Genel Site Duyurusu (Üst Bar)</span>
                    <textarea value={siteSettings.announcement} onChange={(event) => setSiteSettings({ ...siteSettings, announcement: event.target.value })} rows={3} className="w-full resize-none rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Tüm sayfalarda en üstte görünecek genel site duyurusu." />
                  </label>
                  <label className="space-y-1 block max-w-full">
                    <span className="text-xs font-black uppercase tracking-widest text-orange-500/80 ml-2">Chat İçi Sabit Duyuru Metni</span>
                    <input value={systemConfig.chatAnnouncement || ''} onChange={(event) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, chatAnnouncement: event.target.value } })} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Global Chat penceresinin en üstünde sabit duracak kısa metin." />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1"><span className="text-xs font-bold uppercase tracking-widest text-white/45 ml-2">Discord</span><input value={siteSettings.discordUrl} onChange={(event) => setSiteSettings({ ...siteSettings, discordUrl: event.target.value })} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Discord URL" /></label>
                    <label className="space-y-1"><span className="text-xs font-bold uppercase tracking-widest text-white/45 ml-2">Instagram</span><input value={siteSettings.instagramUrl} onChange={(event) => setSiteSettings({ ...siteSettings, instagramUrl: event.target.value })} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Instagram URL" /></label>
                    <label className="space-y-1"><span className="text-xs font-bold uppercase tracking-widest text-white/45 ml-2">Twitter</span><input value={siteSettings.twitterUrl || ''} onChange={(event) => setSiteSettings({ ...siteSettings, twitterUrl: event.target.value })} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Twitter URL" /></label>
                    <label className="space-y-1"><span className="text-xs font-bold uppercase tracking-widest text-white/45 ml-2">Facebook</span><input value={siteSettings.facebookUrl || ''} onChange={(event) => setSiteSettings({ ...siteSettings, facebookUrl: event.target.value })} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Facebook URL" /></label>
                    <label className="space-y-1"><span className="text-xs font-bold uppercase tracking-widest text-white/45 ml-2">YouTube</span><input value={siteSettings.youtubeUrl || ''} onChange={(event) => setSiteSettings({ ...siteSettings, youtubeUrl: event.target.value })} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="YouTube URL" /></label>
                    <label className="space-y-1"><span className="text-xs font-bold uppercase tracking-widest text-white/45 ml-2">TikTok</span><input value={siteSettings.tiktokUrl || ''} onChange={(event) => setSiteSettings({ ...siteSettings, tiktokUrl: event.target.value })} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="TikTok URL" /></label>
                  </div>
                  <label className="flex items-center gap-3 text-sm text-white/70"><input type="checkbox" checked={siteSettings.maintenanceMode} onChange={(event) => setSiteSettings({ ...siteSettings, maintenanceMode: event.target.checked })} />Bakim modu</label>
                </div>
              </div>)}
              {settingsSubTab === 'notifications' && (
                 <div className="space-y-6">
                    <div className="rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6 space-y-6">
                       <div>
                          <div className="text-xs font-black uppercase tracking-widest text-white/50">Bildirim Sesleri</div>
                          <div className="mt-2 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-7 text-white/60">Sitede çesitli bildirim anlarinda calacak ozel sesleri belirleyin.</div>
                       </div>
                       
                       {audioUploading && <div className="text-emerald-400 text-xs font-bold uppercase tracking-widest animate-pulse">Ses Yukleniyor... Lutfen bekleyin.</div>}

                       <div className="grid gap-6 sm:grid-cols-3">
                          {[
                             { label: 'Chat Sesi (Chat İci)', field: 'chatSoundUrl' },
                             { label: 'Site İci Genel Bildirim Sesi', field: 'notificationSoundUrl' },
                             { label: 'Ozel Mesaj Sesi', field: 'messageSoundUrl' }
                          ].map(({ label, field }) => (
                             <div key={field} className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-white/45">{label}</label>
                                <div className="flex flex-col gap-2">
                                   <select 
                                     value={systemConfig[field] || ''} 
                                     onChange={(e) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, [field]: e.target.value } })}
                                     className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-4 py-3 text-sm outline-none focus:border-orange-600 [&>option]:bg-[#0b0b0b] [&>option]:text-white"
                                   >
                                      {SOUND_PRESETS.map((preset) => <option key={preset.label} value={preset.value}>{preset.label}</option>)}
                                   </select>
                                   <input value={systemConfig[field] || ''} onChange={(e) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, [field]: e.target.value } })} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-4 py-3 text-sm outline-none focus:border-orange-600 focus:text-white" placeholder="Veya ozel URL giriniz" />
                                   
                                   <div className="flex gap-2">
                                      <button type="button" onClick={() => {
                                         playAudioPreview(systemConfig[field]);
                                      }} className="flex-1 rounded-2xl bg-orange-600/20 px-4 py-3 text-[10px] font-black uppercase tracking-widest hover:bg-orange-600/40 transition text-orange-400">
                                         Test Et
                                      </button>
                                      <label className="flex flex-1 cursor-pointer items-center justify-center rounded-2xl bg-white/10 px-4 py-3 text-[10px] font-black uppercase tracking-widest hover:bg-white/20 transition text-white">
                                         PC'den
                                         <input type="file" accept="audio/*" className="hidden" disabled={audioUploading} onChange={(e) => handleAudioUpload(e, field as any)} />
                                      </label>
                                   </div>
                                </div>
                             </div>
                          ))}
                       </div>
                       
                       <div className="pt-4 border-t border-white/10 flex flex-wrap gap-2 text-[10px] text-white/50">
                          Not: Yuklenen sesler otomatik olarak Cloudflare/S3 bucket uzerinde "/audio/" dizinine yuklenir, ve boyut siniri aynidir (Max 10MB). Sadece desteklenen ses dosyalari (.mp3, .wav) seciniz. İsterseniz hazir internet URL'lerini yukaridaki kutulara da kopyalayabilirsiniz.
                       </div>
                    </div>
                 </div>
              )}
              {settingsSubTab === 'reading' && (<div className="grid gap-6 xl:grid-cols-2">
                <div className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
                  <div className="text-xs font-black uppercase tracking-widest text-white/50">Okunma Sayilma Kurallari</div>
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-7 text-white/60">
                    Bir bolumun okunmus sayilmasi icin kullanici yeterince zaman gecirmeli, gercekten sayfayi kaydirmali, sekme aktif kalmali ve ayni bolumu belirlenen gun icinde ikinci kez saydiramamalidir.
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45" title="Manga bolumunde, sayfa sayisina gore hesaplanan sure ne kadar dusuk cikarsa ciksin okunma sayilmasi icin en az bu kadar saniye gerekir."><span>Manga min sure (saniye)</span><input type="number" value={systemConfig.minMangaReadSeconds} onChange={(event) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, minMangaReadSeconds: Number(event.target.value || 40) } })} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" /><div className="text-[11px] normal-case tracking-normal text-white/45">Manga icin taban sure. Formulden dusuk cikan okumalar bu sureye takilir.</div></label>
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45" title="Manga tarafinda her gorsel icin eklenecek ek saniyedir. Ornek: 20 sayfa x 2 saniye = 40 saniye."><span>Manga sayfa basi sure</span><input type="number" value={systemConfig.mangaSecondsPerPage} onChange={(event) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, mangaSecondsPerPage: Number(event.target.value || 2) } })} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" /><div className="text-[11px] normal-case tracking-normal text-white/45">Her manga sayfasi icin eklenen zaman. Sayfa cogaldikca min sure de buyur.</div></label>
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45" title="Novel icin dakika basi ortalama okuma hizi kabul edilir. Kelime sayisi buna bolunup min sure hesaplanir."><span>Novel dakika basi kelime</span><input type="number" value={systemConfig.novelWordsPerMinute} onChange={(event) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, novelWordsPerMinute: Number(event.target.value || 150) } })} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" /><div className="text-[11px] normal-case tracking-normal text-white/45">Novelde kullanilan ortalama okuma hizi. Dusurursen gerekli bekleme suresi uzar.</div></label>
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45" title="Ayni kullanici ayni bolumu bu gun saydirsa bile, burada belirlenen gun dolmadan tekrar okunma puani ve okunma sayisi alamaz."><span>Tekrar sayim penceresi (gun)</span><input type="number" value={systemConfig.duplicateReadWindowDays} onChange={(event) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, duplicateReadWindowDays: Number(event.target.value || 30) } })} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" /><div className="text-[11px] normal-case tracking-normal text-white/45">Ayni bolumun ayni hesap tarafindan yeniden sayilabilmesi icin gecmesi gereken gun.</div></label>
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45" title="Kullanici sayfanin en az ne kadarini gormus olmali. Sadece acip kapayanlari elemek icin kullanilir."><span>Min scroll yuzdesi</span><input type="number" value={systemConfig.minimumScrollPercent} onChange={(event) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, minimumScrollPercent: Number(event.target.value || 60) } })} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" /><div className="text-[11px] normal-case tracking-normal text-white/45">Sayfanin toplam yuksekliginin en az yuzde kacina kadar inilmeli. Ornek: 60 ise sayfanin %60'i gorulmeli.</div></label>
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45" title="Kullanici scroll yaparken gercekten asagi inmis mi kontrol eder. Bir anda en alta ziplayan okumalari elemek icin kullanilir."><span>Lineer scroll yuzdesi</span><input type="number" value={systemConfig.minimumLinearScrollPercent} onChange={(event) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, minimumLinearScrollPercent: Number(event.target.value || 60) } })} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" /><div className="text-[11px] normal-case tracking-normal text-white/45">Ziplama yerine gercek akista ilerlenen scroll orani. Kullanicinin asagi dogru duzenli inmesini ister.</div></label>
                  </div>
                  <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white/70"><input type="checkbox" checked={Boolean(systemConfig.ignoreRapidReads)} onChange={(event) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, ignoreRapidReads: event.target.checked } })} />Asiri hizli okuma supheliyse sayma</label>
                </div>
                <div className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
                  <div className="text-xs font-black uppercase tracking-widest text-white/50">Puan, Kazanc ve Coin Donusumu</div>
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-7 text-white/60">
                    Okur puanı, bölümü geçerli şekilde okuyan kullanıcıya gider. Üretici kazancı ise bölüm okunduğunda seri sahibine (Yazar/Yükleyici) gider. Coin ise gün sonu puanların dönüşmüş halidir.
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45" title="Manga bolumu gecerli okununca puan okura eklenir. Kullanici bunu anlik gormez; gun sonu coin donusumunde kullanilir."><span>Manga Okur Puanı (Bölüm Başı)</span><input type="number" step="0.1" value={systemConfig.readerPointsManga} onChange={(event) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, readerPointsManga: Number(event.target.value || 1) } })} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" /><div className="text-[11px] normal-case tracking-normal text-white/45">Manga okuyan kullanıcının kazandığı puan.</div></label>
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45" title="Novel bolumu gecerli okununca puan okura eklenir. Genelde manga puanindan daha yuksek tutulur."><span>Novel Okur Puanı (Bölüm Başı)</span><input type="number" step="0.1" value={systemConfig.readerPointsNovel} onChange={(event) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, readerPointsNovel: Number(event.target.value || 3) } })} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" /><div className="text-[11px] normal-case tracking-normal text-white/45">Novel okuyan kullanıcının kazandığı puan.</div></label>
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45" title="Manga bolumu ilk kez yayina alindiginda dagitilan olusturma puanidir. Seri uzerindeki paylasim yuzdelerine gore dizgici, cevirmen, editor ve uploader arasinda bolunur."><span>Manga Yükleme Puanı (Ekip)</span><input type="number" step="0.1" value={systemConfig.chapterPublishPointsManga || 1} onChange={(event) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, chapterPublishPointsManga: Number(event.target.value || 1) } })} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" /><div className="text-[11px] normal-case tracking-normal text-white/45">Ekip üyelerine (Dizgici vb.) dağıtılan toplam puan.</div></label>
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45" title="Novel bolumu ilk kez yayina alindiginda dagitilan olusturma puanidir. Seri uzerindeki paylasim yuzdelerine gore cevirmen ve yazara bolunur."><span>Novel Yükleme Puanı (Ekip)</span><input type="number" step="0.1" value={systemConfig.chapterPublishPointsNovel || 3} onChange={(event) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, chapterPublishPointsNovel: Number(event.target.value || 3) } })} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" /><div className="text-[11px] normal-case tracking-normal text-white/45">Ekip üyelerine (Çevirmen vb.) dağıtılan toplam puan.</div></label>
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45" title="Manga bolumu okununca seri sahibine giden uretici puanidir. Yazar/yukleyici tarafinda birikir ve sonra coin olur."><span>Manga Yaratıcı Kazancı (İzlenme Başı)</span><input type="number" step="0.1" value={systemConfig.creatorPointsManga} onChange={(event) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, creatorPointsManga: Number(event.target.value || 0.1) } })} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" /><div className="text-[11px] normal-case tracking-normal text-white/45">Her izlenmede seri sahibine giden puan.</div></label>
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45" title="Novel bolumu okununca seri sahibine giden uretici puanidir."><span>Novel Yaratıcı Kazancı (İzlenme Başı)</span><input type="number" step="0.1" value={systemConfig.creatorPointsNovel} onChange={(event) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, creatorPointsNovel: Number(event.target.value || 0.3) } })} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" /><div className="text-[11px] normal-case tracking-normal text-white/45">Her okumada seri sahibine giden puan.</div></label>
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45 sm:col-span-2" title="Gun sonu toplam puanin coin'e nasil donecegini belirler. Ornek: 10 ise her 10 puan 1 coin yapar."><span>Coin Dönüşüm Oranı (Puan → Coin)</span><input type="number" value={systemConfig.coinPerPoints} onChange={(event) => setSiteSettings({ ...siteSettings, systemConfig: { ...systemConfig, coinPerPoints: Number(event.target.value || 10) } })} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" /><div className="text-[11px] normal-case tracking-normal text-white/45">Örn: 10 ise, her 10 puan 1 Coin eder.</div></label>
                    <div className="space-y-4 rounded-2xl border border-white/10 bg-black/20 p-4 sm:col-span-2">
                      <div className="text-xs font-black uppercase tracking-widest text-white/50">Varsayilan Rol Dagilimi</div>
                      <div className="text-[11px] leading-6 text-white/50">Bu tablo sadece varsayilan dagilimi belirler. Seri ve bolum ekranlarinda pay kutusu yoktur; secilen roller bu dagilimi otomatik kullanir.</div>
                      <div className="grid gap-4 xl:grid-cols-2">
                        <div className="overflow-hidden rounded-2xl border border-orange-500/20">
                          <div className="border-b border-orange-500/20 bg-orange-600/10 px-4 py-3">
                            <div className="text-xs font-black uppercase tracking-widest text-orange-200">Manga Rol Dagilimi</div>
                            <div className="mt-1 text-[11px] leading-6 text-white/50">Dizgici, cevirmen, editor ve uploader arasindaki varsayilan pay burada belirlenir.</div>
                          </div>
                          <div className="grid grid-cols-[1fr_110px_90px] gap-3 bg-white/5 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-white/40">
                            <div>Rol</div>
                            <div>Secim</div>
                            <div>Sonuc</div>
                          </div>
                          <div className="divide-y divide-white/10">
                            <div className="grid grid-cols-[1fr_110px_90px] gap-3 px-4 py-3 text-sm text-white/80">
                              <div>Dizgici</div>
                              <div><select value={systemConfig.mangaShareDizgici ?? 25} onChange={(event) => updateShareGroup('manga', 'dizgici', Number(event.target.value || 0))} className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white outline-none">{percentOptions.map((value) => <option key={value} value={value}>{value}%</option>)}</select></div>
                              <div className="text-emerald-300">%{systemConfig.mangaShareDizgici ?? 0}</div>
                            </div>
                            <div className="grid grid-cols-[1fr_110px_90px] gap-3 px-4 py-3 text-sm text-white/80">
                              <div>Cevirmen</div>
                              <div><select value={systemConfig.mangaShareCevirmen ?? 25} onChange={(event) => updateShareGroup('manga', 'çevirmen', Number(event.target.value || 0))} className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white outline-none">{percentOptions.map((value) => <option key={value} value={value}>{value}%</option>)}</select></div>
                              <div className="text-emerald-300">%{systemConfig.mangaShareCevirmen ?? 0}</div>
                            </div>
                            <div className="grid grid-cols-[1fr_110px_90px] gap-3 px-4 py-3 text-sm text-white/80">
                              <div>Editor</div>
                              <div><select value={systemConfig.mangaShareEditor ?? 25} onChange={(event) => updateShareGroup('manga', 'editör', Number(event.target.value || 0))} className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white outline-none">{percentOptions.map((value) => <option key={value} value={value}>{value}%</option>)}</select></div>
                              <div className="text-emerald-300">%{systemConfig.mangaShareEditor ?? 0}</div>
                            </div>
                            <div className="grid grid-cols-[1fr_110px_90px] gap-3 px-4 py-3 text-sm text-white/80">
                              <div>Uploader</div>
                              <div className="text-white/45">otomatik</div>
                              <div className="text-emerald-300">%{systemConfig.mangaShareUploader ?? 0}</div>
                            </div>
                          </div>
                        </div>
                        <div className="overflow-hidden rounded-2xl border border-sky-500/20">
                          <div className="border-b border-sky-500/20 bg-sky-500/10 px-4 py-3">
                            <div className="text-xs font-black uppercase tracking-widest text-sky-200">Novel Rol Dagilimi</div>
                            <div className="mt-1 text-[11px] leading-6 text-white/50">Cevirmen ve yazar arasindaki varsayilan pay burada belirlenir.</div>
                          </div>
                          <div className="grid grid-cols-[1fr_110px_90px] gap-3 bg-white/5 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-white/40">
                            <div>Rol</div>
                            <div>Secim</div>
                            <div>Sonuc</div>
                          </div>
                          <div className="divide-y divide-white/10">
                            <div className="grid grid-cols-[1fr_110px_90px] gap-3 px-4 py-3 text-sm text-white/80">
                              <div>Cevirmen</div>
                              <div><select value={systemConfig.novelShareCevirmen ?? 50} onChange={(event) => updateShareGroup('novel', 'çevirmen', Number(event.target.value || 0))} className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white outline-none">{percentOptions.map((value) => <option key={value} value={value}>{value}%</option>)}</select></div>
                              <div className="text-emerald-300">%{systemConfig.novelShareCevirmen ?? 0}</div>
                            </div>
                            <div className="grid grid-cols-[1fr_110px_90px] gap-3 px-4 py-3 text-sm text-white/80">
                              <div>Yazar</div>
                              <div className="text-white/45">otomatik</div>
                              <div className="text-emerald-300">%{systemConfig.novelShareYazar ?? 0}</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>)}
              {settingsSubTab === 'roles' && tierSubTab === 'team' && (
                <div className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
                  <div className="text-xs font-black uppercase tracking-widest text-white/50">Ekip (Staff) Yonetimi</div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setTierSubTab('roles')} className={cn('rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest', tierSubTab === 'roles' ? 'bg-orange-600 text-white' : 'bg-white/10 text-white/60')}>Roller</button>
                    <button type="button" onClick={() => setTierSubTab('levels')} className={cn('rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest', tierSubTab === 'levels' ? 'bg-orange-600 text-white' : 'bg-white/10 text-white/60')}>Kidemler</button>
                    <button type="button" onClick={() => setTierSubTab('team' as any)} className={cn('rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest', tierSubTab === ('team' as any) ? 'bg-orange-600 text-white' : 'bg-white/10 text-white/60')}>Ekip</button>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-7 text-white/60">
                    Burada manuel olarak atanan ekip rollerini (Admin, Uploader, Cevirmen vb.) yonetebilirsin. Bu roller otomatik kidem sisteminden bagimsizdir.
                  </div>
                  
                  <div className="space-y-3">
                    {/* User list with staff roles */}
                    {staffUsers.map(u => (
                      <div key={u.uid} className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-black/20 p-4">
                        <div className="flex items-center gap-3">
                          <img src={resolveAssetUrl(u.photoURL)} className="h-10 w-10 rounded-xl object-cover" alt="" />
                          <div>
                            <div className="text-sm font-black uppercase italic text-white">{u.displayName}</div>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {normalizeRoles(u.roles).filter(r => staffRoleCatalog.includes(r)).map(r => (
                                <span key={r} className="rounded bg-orange-600/20 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-widest text-orange-400">
                                  {r}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                        <button 
                          type="button" 
                          onClick={() => { setSelectedUserId(u.uid); setActiveTab('users'); }}
                          className="rounded-full bg-white/5 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-white/60 hover:bg-white/10"
                        >
                          Rolleri Duzenle
                        </button>
                      </div>
                    ))}
                    {staffUsers.length === 0 && (
                      <div className="py-8 text-center text-xs font-bold uppercase tracking-widest text-white/25">Henuz ekip uyesi yok.</div>
                    )}
                  </div>
                </div>
              )}

              {settingsSubTab === 'roles' && tierSubTab !== 'team' && (
                <div className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
                  <div className="text-xs font-black uppercase tracking-widest text-white/50">Rol Yonetimi</div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setTierSubTab('roles')} className={cn('rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest', tierSubTab === 'roles' ? 'bg-orange-600 text-white' : 'bg-white/10 text-white/60')}>Roller</button>
                    <button type="button" onClick={() => setTierSubTab('levels')} className={cn('rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest', tierSubTab === 'levels' ? 'bg-orange-600 text-white' : 'bg-white/10 text-white/60')}>Kidemler</button>
                    <button type="button" onClick={() => setTierSubTab('team' as any)} className={cn('rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest', tierSubTab === ('team' as any) ? 'bg-orange-600 text-white' : 'bg-white/10 text-white/60')}>Ekip</button>
                  </div>
                  {tierSubTab === 'levels' ? (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/20 p-4">
                        <div>
                          <div className="text-xs font-black uppercase tracking-widest text-white/60">Otomatik Kidem Seviyeleri</div>
                          <div className="mt-1 text-sm leading-7 text-white/50">Kullanicilarin okuma istatistiklerine gore otomatik alacaklari rütbeleri buradan yonetebilirsiniz.</div>
                        </div>
                        <button type="button" onClick={() => setTierSettings((current) => [...current, { id: crypto.randomUUID(), slug: `custom-tier-${Date.now()}`, label: `Yeni Kidem ${current.length + 1}`, minSeries: 0, minChapters: 0, sortOrder: current.length + 1, roles: [] }])} className="rounded-2xl bg-white/10 px-5 py-4 text-sm font-black uppercase tracking-widest text-white/85">Yeni Kidem Ekle</button>
                      </div>
                      <div className="space-y-3">
                        {tierSettings.slice().sort((a, b) => a.sortOrder - b.sortOrder).map((tier, index) => (
                          <div key={tier.id} className="grid gap-3 rounded-2xl border border-white/10 bg-black/20 p-4">
                            <div className="grid gap-3 md:grid-cols-[1.1fr_1fr_1fr_120px]">
                              <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45"><span>Kidem basligi</span><input value={tier.label} onChange={(event) => setTierSettings((current) => current.map((item) => item.id === tier.id ? { ...item, label: event.target.value } : item))} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" placeholder="Kidem ismi" /></label>
                              <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45"><span>Gerekli seri sayisi</span><input type="number" value={tier.minSeries} onChange={(event) => setTierSettings((current) => current.map((item) => item.id === tier.id ? { ...item, minSeries: Number(event.target.value || 0) } : item))} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" placeholder="Orn. 20" /></label>
                              <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45"><span>Gerekli bolum sayisi</span><input type="number" value={tier.minChapters} onChange={(event) => setTierSettings((current) => current.map((item) => item.id === tier.id ? { ...item, minChapters: Number(event.target.value || 0) } : item))} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" placeholder="Orn. 500" /></label>
                              <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45"><span>Liste sirasi</span><input type="number" value={tier.sortOrder} onChange={(event) => setTierSettings((current) => current.map((item) => item.id === tier.id ? { ...item, sortOrder: Number(event.target.value || index + 1) } : item))} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" placeholder="Sira" /></label>
                            </div>
                            <div className="space-y-3">
                              <div className="text-[10px] font-black uppercase tracking-widest text-white/35">Bu kidem gelince eklenecek roller</div>
                              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto]">
                                <div className="flex flex-wrap gap-2">
                                  {tier.roles.map((role) => (
                                    <button key={role} type="button" onClick={() => setTierSettings((current) => current.map((item) => item.id === tier.id ? { ...item, roles: item.roles.filter((entry) => entry !== role) } : item))} className="rounded-full border border-orange-500 bg-orange-600 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-white">
                                      {role} Kaldir
                                    </button>
                                  ))}
                                  {tier.roles.length === 0 && <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-white/40">Rol yok</div>}
                                </div>
                                <select value={tierRoleDrafts[tier.id] || ''} onChange={(event) => setTierRoleDrafts((current) => ({ ...current, [tier.id]: event.target.value }))} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-4 py-3 text-sm outline-none">
                                  <option value="">Rol ekle sec</option>
                                  {roleCatalog.filter((role) => !tier.roles.includes(role)).map((role) => <option key={role} value={role}>{role}</option>)}
                                </select>
                                <button type="button" onClick={() => { const selectedRole = tierRoleDrafts[tier.id]; if (!selectedRole) return; setTierSettings((current) => current.map((item) => item.id === tier.id ? { ...item, roles: item.roles.includes(selectedRole) ? item.roles : [...item.roles, selectedRole] } : item)); setTierRoleDrafts((current) => ({ ...current, [tier.id]: '' })); }} className="rounded-2xl bg-white/10 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-white/80">
                                  Rol Ekle
                                </button>
                              </div>
                            </div>
                            <div className="flex justify-end">
                              {!['uye', 'kidemli', 'usta', 'buyuk-usta'].includes(tier.slug) && <button type="button" onClick={() => askConfirm({ title: 'Bu kademe kaldirilsin mi?', body: `${tier.label} seviyesi ve buna bagli rol eslesmeleri silinecek.`, tone: 'danger', confirmLabel: 'Kademeyi kaldir', action: async () => { setTierSettings((current) => current.filter((item) => item.id !== tier.id)); } })} className="rounded-2xl bg-red-950 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-red-200">Bu Kademeyi Kaldir</button>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-7 text-white/60">
                        Burada panelin kullandigi rol listesi yonetilir. Bir rol silinirse kullanicilardan ve kidemlerden de temizlenir. Uye ve admin korunur.
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {roleCatalog.map((role) => (
                          <div key={role} className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white/75">
                            <span>{role}</span>
                            {!['üye', 'admin'].includes(role) && <button type="button" onClick={() => askConfirm({ title: 'Rol silinsin mi?', body: `${role} rolu katalogtan kaldirilacak. Kullanici ve kidemlerden de temizlenecek.`, tone: 'danger', confirmLabel: 'Rolu sil', action: async () => { applyRoleCatalog(roleCatalog.filter((item) => item !== role)); } })} className="rounded-full bg-red-600/20 px-2 py-1 text-[9px] text-red-200">Sil</button>}
                          </div>
                        ))}
                      </div>
                      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px]">
                        <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-white/45"><span>Yeni rol ekle</span><input value={newRoleName} onChange={(event) => setNewRoleName(event.target.value)} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm normal-case tracking-normal text-white outline-none" placeholder="Orn. proofreader" /></label>
                        <button type="button" onClick={() => { const next = newRoleName.trim(); if (!next) return; if (roleCatalog.includes(next)) return; applyRoleCatalog([...roleCatalog, next]); setNewRoleName(''); }} className="self-end rounded-2xl bg-white/10 px-5 py-4 text-sm font-black uppercase tracking-widest text-white/85">Rol Ekle</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
              
              {settingsSubTab === 'themes' && (
                <div className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
                  <div className="text-xs font-black uppercase tracking-widest text-white/50">Site Temalari</div>
                  <div className="grid gap-3 md:grid-cols-3">
                    {(siteSettings.themeConfig?.themes || []).map((theme) => (
                      <button key={theme.key} type="button" onClick={() => setSiteSettings({ ...siteSettings, themeConfig: { ...siteSettings.themeConfig!, activeTheme: theme.key, themes: siteSettings.themeConfig?.themes || [] } })} className={cn('rounded-[1.5rem] border p-4 text-left', siteSettings.themeConfig?.activeTheme === theme.key ? 'border-orange-500/40 bg-orange-600/10' : 'border-white/10 bg-black/20')}>
                        <div className="flex items-center gap-3"><span className="h-4 w-4 rounded-full" style={{ backgroundColor: theme.accent }} /><span className="text-sm font-black uppercase tracking-widest text-white">{theme.label}</span></div>
                        <div className="mt-2 text-xs text-white/45">{theme.background}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {settingsSubTab === 'showcase' && (
                <div className="grid gap-6 xl:grid-cols-2">
                  {[
                    {
                      key: 'manga' as const,
                      title: 'Manga One Cikanlari',
                      note: 'Header altindaki sliderda gorunecek editor secimi mangalari buradan yonet.',
                      selected: featuredMangaSeries,
                      available: availableMangaSeries,
                      ids: featuredSeriesConfig.mangaIds,
                      accentClass: 'bg-orange-600 text-white',
                      accentSoftClass: 'border-orange-500/25 bg-orange-600/10',
                    },
                    {
                      key: 'novel' as const,
                      title: 'Novel One Cikanlari',
                      note: 'Novel sayfasinda ozel sliderda gorunecek serileri bu listeden ekle.',
                      selected: featuredNovelSeries,
                      available: availableNovelSeries,
                      ids: featuredSeriesConfig.novelIds,
                      accentClass: 'bg-sky-500 text-slate-950',
                      accentSoftClass: 'border-sky-500/25 bg-sky-500/10',
                    },
                  ].map((group) => (
                    <div key={group.key} className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
                      <div>
                        <div className="text-xs font-black uppercase tracking-widest text-white/50">{group.title}</div>
                        <div className="mt-2 text-sm leading-7 text-white/55">{group.note}</div>
                      </div>

                      <div className={cn('rounded-2xl border p-4', group.accentSoftClass)}>
                        <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Secilenler</div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {group.selected.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => updateFeaturedSeries(group.key, group.ids.filter((id) => id !== item.id))}
                              className={cn('rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest', group.accentClass)}
                            >
                              {item.title} Kaldir
                            </button>
                          ))}
                          {group.selected.length === 0 && (
                            <div className="rounded-full border border-white/10 bg-black/20 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/30">
                              Henuz seri secilmedi
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Seri Havuzu</div>
                          <div className="text-[10px] font-black uppercase tracking-widest text-white/25">{group.available.length} aday</div>
                        </div>
                        <div className="mt-3 max-h-[26rem] space-y-2 overflow-y-auto pr-1">
                          {group.available.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => updateFeaturedSeries(group.key, [...group.ids, item.id])}
                              className="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-left transition-all hover:border-white/20 hover:bg-white/10"
                            >
                              <img src={resolveAssetUrl(item.coverURL)} alt={item.title} className="h-16 w-12 rounded-xl object-cover" />
                              <div className="min-w-0 flex-1">
                                <div className="line-clamp-1 text-sm font-black uppercase tracking-wide text-white">{item.title}</div>
                                <div className="mt-1 line-clamp-1 text-[11px] text-white/45">{item.categories.slice(0, 3).join(' • ') || 'Kategori yok'}</div>
                              </div>
                              <div className={cn('rounded-full px-3 py-1.5 text-[10px] font-black uppercase tracking-widest', group.accentClass)}>
                                Ekle
                              </div>
                            </button>
                          ))}
                          {group.available.length === 0 && (
                            <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.03] px-4 py-6 text-center text-[10px] font-black uppercase tracking-widest text-white/30">
                              Tum uygun seriler eklenmis
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {settingsSubTab === 'ads' && (
                <div className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="text-xs font-black uppercase tracking-widest text-white/50">Reklam Yönetimi (Ads)</div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={siteSettings.adSettings?.enabled || false} onChange={(e) => setSiteSettings({ ...siteSettings, adSettings: { ...siteSettings.adSettings, enabled: e.target.checked } })} className="sr-only peer" />
                      <div className="w-9 h-5 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-orange-600 relative"></div>
                      <span className="text-[10px] font-black uppercase tracking-widest text-white">{siteSettings.adSettings?.enabled ? 'Reklamlar Aktif' : 'Reklamlar Kapali'}</span>
                    </label>
                  </div>
                  <div className="space-y-3">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-white/40">Üst Banner (Top Banner)</div>
                    <textarea value={siteSettings.adSettings?.topBanner || ''} onChange={(e) => setSiteSettings({ ...siteSettings, adSettings: { ...siteSettings.adSettings, topBanner: e.target.value } })} rows={3} className="w-full rounded-2xl border border-white/10 bg-black/40 px-5 py-4 text-sm font-mono text-white outline-none focus:border-orange-600" placeholder="HTML..." />
                    <div className="text-[10px] font-bold uppercase tracking-widest text-white/40">Yan Banner (Sidebar)</div>
                    <textarea value={siteSettings.adSettings?.sidebarBanner || ''} onChange={(e) => setSiteSettings({ ...siteSettings, adSettings: { ...siteSettings.adSettings, sidebarBanner: e.target.value } })} rows={3} className="w-full rounded-2xl border border-white/10 bg-black/40 px-5 py-4 text-sm font-mono text-white outline-none focus:border-orange-600" placeholder="HTML..." />
                    <div className="text-[10px] font-bold uppercase tracking-widest text-white/40">Alt Banner</div>
                    <textarea value={siteSettings.adSettings?.bottomBanner || ''} onChange={(e) => setSiteSettings({ ...siteSettings, adSettings: { ...siteSettings.adSettings, bottomBanner: e.target.value } })} rows={3} className="w-full rounded-2xl border border-white/10 bg-black/40 px-5 py-4 text-sm font-mono text-white outline-none focus:border-orange-600" placeholder="HTML..." />
                  </div>
                </div>
              )}

              {settingsSubTab === 'bulk' && <BulkMessagePanel />}
              
              {settingsSubTab === 'quotes' && (
                <div className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
                  <div className="text-xs font-black uppercase tracking-widest text-white/50">Alıntılar (Quotes) Yönetimi</div>
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-7 text-white/60">
                    Sitede her yenilemede farklı bir tane gösterilecek sözler ekleyin. Bu sözler ana sayfa veya chat üzerinde özel bir kutuda görüntülenebilir.
                  </div>
                  
                  <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                    <input 
                      value={newQuoteText} 
                      onChange={(e) => setNewQuoteText(e.target.value)} 
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newQuoteText.trim()) {
                          const val = newQuoteText.trim();
                          setSiteSettings(prev => prev ? { ...prev, quotes: [...(prev.quotes || []), val] } : prev);
                          setNewQuoteText('');
                        }
                      }}
                      className="rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" 
                      placeholder="Yeni bir söz/alıntı ekle..." 
                    />
                    <button 
                      type="button" 
                      onClick={() => {
                        if (!newQuoteText.trim()) return;
                        const val = newQuoteText.trim();
                        setSiteSettings(prev => prev ? { ...prev, quotes: [...(prev.quotes || []), val] } : prev);
                        setNewQuoteText('');
                      }} 
                      className="rounded-2xl bg-orange-600 px-6 py-4 text-sm font-black uppercase tracking-widest text-white"
                    >
                      Ekle
                    </button>
                  </div>

                  <div className="space-y-2 mt-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                    {(siteSettings.quotes || []).slice().reverse().map((quote, idx, arr) => {
                      const originalIdx = arr.length - 1 - idx;
                      return (
                        <div key={originalIdx} className="group flex items-center justify-between gap-4 rounded-2xl border border-white/5 bg-black/20 p-4 transition-all hover:border-white/10">
                          <span className="text-xs text-white/80 italic leading-relaxed">"{quote}"</span>
                          <button 
                            type="button" 
                            onClick={() => setSiteSettings(prev => prev ? { ...prev, quotes: (prev.quotes || []).filter((_, i) => i !== originalIdx) } : prev)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-600/10 text-red-500/60 hover:bg-red-600 hover:text-white transition-all opacity-0 group-hover:opacity-100"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      );
                    })}
                    {(siteSettings.quotes || []).length === 0 && (
                      <div className="py-12 text-center text-xs font-bold uppercase tracking-widest text-white/25 border border-dashed border-white/5 rounded-2xl">
                        Henüz alıntı eklenmemiş.
                      </div>
                    )}
                  </div>
                </div>
              )}

              <button type="button" onClick={() => void saveSettingsByTab().catch((error) => toast.error(error instanceof Error ? error.message : 'Ayarlar kaydedilemedi.'))} className="flex mt-4 w-full items-center justify-center gap-2 rounded-2xl bg-orange-600 py-4 text-sm font-black uppercase tracking-widest text-white hover:bg-orange-500 transition-all"><Save size={16} />{settingsSubTab === 'roles' ? 'Rolleri Kaydet' : 'Ayarları Kaydet'}</button>
              </div>
            )}

          {activeTab === 'store' && (<div className="space-y-6">
              {/* Global Store Settings Header */}
              <div className="flex flex-col gap-4 py-2 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="text-xl font-black uppercase tracking-tight text-white">Mağaza Yönetimi</h2>
                  <p className="text-xs font-medium text-white/40">Uygulama içi satın alımlar, abonelikler ve kozmetik ürünleri yönetin.</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className={cn('flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-black uppercase tracking-widest', storeSaving ? 'border-orange-500/50 bg-orange-500/10 text-orange-400' : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400')}>
                    <div className={cn('h-1.5 w-1.5 animate-pulse rounded-full', storeSaving ? 'bg-orange-500' : 'bg-emerald-500')} />
                    {storeSaving ? 'Senkronize Ediliyor' : 'Sistem Çevrimiçi'}
                  </div>
                  <button type="button" onClick={() => { setStoreDraft(createEmptyStoreDraft(storeDraft.type)); setShowStoreComposer(true); }} className="flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 text-xs font-black uppercase tracking-widest text-white hover:bg-orange-500 transition-colors">
                    <Plus size={14} /> Yeni Ürün Ekle
                  </button>
                </div>
              </div>

              <div className="grid gap-4 rounded-[2rem] border border-white/5 bg-white/[0.02] p-4 lg:grid-cols-[repeat(3,1fr)_auto_auto]">
                <div className="relative overflow-hidden rounded-2xl border border-white/5 bg-black/40 p-4">
                  <div className="text-[10px] font-black uppercase tracking-widest text-white/30">Haftalık Premium</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <input type="number" value={storeConfig.weeklyPremiumPrice} onChange={(event) => setSiteSettings({ ...siteSettings, storeConfig: { ...storeConfig, weeklyPremiumPrice: Number(event.target.value || 100) } })} className="w-20 bg-transparent text-xl font-black text-white outline-none" />
                    <span className="text-[10px] font-bold text-orange-500">COIN</span>
                  </div>
                </div>
                <div className="relative overflow-hidden rounded-2xl border border-white/5 bg-black/40 p-4">
                  <div className="text-[10px] font-black uppercase tracking-widest text-white/30">Haftalık Premium+</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <input type="number" value={storeConfig.weeklyPremiumPlusPrice} onChange={(event) => setSiteSettings({ ...siteSettings, storeConfig: { ...storeConfig, weeklyPremiumPlusPrice: Number(event.target.value || 180) } })} className="w-20 bg-transparent text-xl font-black text-white outline-none" />
                    <span className="text-[10px] font-bold text-orange-500">COIN</span>
                  </div>
                </div>
                <div className="relative overflow-hidden rounded-2xl border border-white/5 bg-black/40 p-4">
                  <div className="text-[10px] font-black uppercase tracking-widest text-white/30">Öne Çıkan Yorum</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <input type="number" value={storeConfig.spotlightCommentPrice} onChange={(event) => setSiteSettings({ ...siteSettings, storeConfig: { ...storeConfig, spotlightCommentPrice: Number(event.target.value || 20) } })} className="w-20 bg-transparent text-xl font-black text-white outline-none" />
                    <span className="text-[10px] font-bold text-orange-500">COIN</span>
                  </div>
                </div>
                <label className="flex cursor-pointer items-center gap-4 rounded-2xl border border-white/5 bg-black/40 px-6 py-4 transition-all hover:bg-black/60">
                  <input type="checkbox" checked={Boolean(storeConfig.stickerUploadEnabled)} onChange={(event) => setSiteSettings({ ...siteSettings, storeConfig: { ...storeConfig, stickerUploadEnabled: event.target.checked } })} className="h-4 w-4 accent-orange-600" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/70">Sticker / GIF Paketi</span>
                </label>
                <label className="flex cursor-pointer items-center gap-4 rounded-2xl border border-white/5 bg-black/40 px-6 py-4 transition-all hover:bg-black/60">
                  <input type="checkbox" checked={Boolean(storeConfig.giftEnabled)} onChange={(event) => setSiteSettings({ ...siteSettings, storeConfig: { ...storeConfig, giftEnabled: event.target.checked } })} className="h-4 w-4 accent-orange-600" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/70">Hediye Gönderimi</span>
                </label>
              </div>

              <div className="flex flex-col gap-6 lg:flex-row">
                {/* Category Sidebar */}
                <div className="w-full shrink-0 space-y-2 lg:w-64">
                  {STORE_TYPE_GROUPS.map((group) => {
                    const isGroupActive = selectedStoreGroup.key === group.key;
                    return (
                      <div key={group.key} className="space-y-1">
                        <button 
                          type="button"
                          onClick={() => setStoreDraft(c => ({...c, type: group.types[0]}))}
                          className={cn('flex w-full items-center justify-between rounded-xl px-4 py-3.5 text-left transition-all', 
                            isGroupActive ? 'bg-orange-600/10 text-orange-400 shadow-sm shadow-orange-600/5' : 'text-white/40 hover:bg-white/5 hover:text-white/60'
                          )}
                        >
                          <span className="text-xs font-black uppercase tracking-widest">{group.title}</span>
                          <ChevronRight size={14} className={cn('transition-transform', isGroupActive ? 'rotate-90' : '')} />
                        </button>
                        
                        {isGroupActive && (
                          <div className="ml-4 space-y-1 py-1">
                            {STORE_ITEM_TYPES.filter((item) => (group.types as readonly string[]).includes(item.value)).map((item) => (
                              <button 
                                key={item.value} 
                                type="button" 
                                onClick={() => setStoreDraft((current) => ({ ...current, type: item.value }))} 
                                className={cn('flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[10px] font-black uppercase tracking-widest transition-all', 
                                  storeDraft.type === item.value ? 'bg-orange-600 text-white' : 'text-white/30 hover:bg-white/5 hover:text-white/50'
                                )}
                              >
                                <div className={cn('h-1 w-1 rounded-full', storeDraft.type === item.value ? 'bg-white' : 'bg-current')} />
                                {item.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Main Content Area */}
                <div className="flex-1 space-y-6">
                  {showStoreComposer && (
                    <div className="overflow-hidden rounded-3xl border border-orange-500/20 bg-orange-600/5 p-6 animate-in slide-in-from-top-4 duration-300">
                      <div className="mb-6 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white"><Plus size={20} /></div>
                          <div>
                              <h3 className="text-sm font-black uppercase tracking-widest text-white">{storeDraft.id ? 'Ürünü Düzenle' : 'Yeni Ürün Oluştur'}</h3>
                              <p className="text-[10px] font-medium text-white/40">{selectedStoreType.label} Kategorisi</p>
                          </div>
                        </div>
                        <button onClick={() => setShowStoreComposer(false)} className="rounded-lg bg-white/5 p-2 text-white/40 hover:bg-white/10 hover:text-white"><X size={16} /></button>
                      </div>

                      <div className="grid gap-4">
                        <div className="grid gap-4 md:grid-cols-2">
                          <label className="space-y-2">
                            <span className="text-[9px] font-black uppercase tracking-widest text-white/30">Ürün Adı</span>
                            <input value={storeDraft.title} onChange={(event) => setStoreDraft((current) => ({ ...current, title: event.target.value }))} className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-xs text-white outline-none focus:border-orange-600/50" placeholder="Örn. Efsanevi Çerçeve" />
                          </label>
                          <label className="space-y-2">
                            <span className="text-[9px] font-black uppercase tracking-widest text-white/30">{selectedStoreType.inputLabel}</span>
                            <div className="flex gap-2">
                              <input value={storeDraft.assetUrl} onChange={(event) => setStoreDraft((current) => ({ ...current, assetUrl: event.target.value }))} className="flex-1 rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-xs text-white outline-none focus:border-orange-600/50" placeholder={selectedStoreType.placeholder} />
                              <label className={cn('flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-white transition-all hover:bg-white/10', storeAssetUploading && 'opacity-50 pointer-events-none')}>
                                {storeAssetUploading ? '...' : <Upload size={14} />}
                                <input type="file" accept="image/*" className="hidden" onChange={handleStoreAssetFile} />
                              </label>
                            </div>
                          </label>
                        </div>

                        {(storeDraft.type === 'avatar_effect' || storeDraft.type === 'nick_effect' || storeDraft.type === 'text_effect') && (
                          <div className="grid gap-4 md:grid-cols-2">
                              <label className="space-y-2">
                                <span className="text-[9px] font-black uppercase tracking-widest text-white/30">Görsel Efekt (CSS Class)</span>
                                <select value={storeDraft.effectClass || ''} onChange={(event) => setStoreDraft((current) => ({ ...current, effectClass: event.target.value }))} className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-xs text-white outline-none focus:border-orange-600/50">
                                  <option value="">Seçilmedi</option>
                                  {(storeDraft.type === 'avatar_effect' ? AVATAR_EFFECT_OPTIONS : storeDraft.type === 'nick_effect' ? NICK_EFFECT_OPTIONS : TEXT_EFFECT_OPTIONS).map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                                </select>
                              </label>
                              <label className="space-y-2">
                                <span className="text-[9px] font-black uppercase tracking-widest text-white/30">Özel CSS (Opsiyonel)</span>
                                <input value={storeDraft.customCss || ''} onChange={(event) => setStoreDraft((current) => ({ ...current, customCss: event.target.value }))} className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 font-mono text-xs text-white outline-none focus:border-orange-600/50" placeholder="box-shadow: 0 0 10px..." />
                              </label>
                          </div>
                        )}

                        <label className="space-y-2">
                          <span className="text-[9px] font-black uppercase tracking-widest text-white/30">Ürün Açıklaması</span>
                          <textarea value={storeDraft.description} onChange={(event) => setStoreDraft((current) => ({ ...current, description: event.target.value }))} rows={2} className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-xs text-white outline-none focus:border-orange-600/50" placeholder="Mağaza sayfasında görünecek açıklama..." />
                        </label>

                        <div className="grid gap-4 md:grid-cols-3">
                          <label className="space-y-2">
                            <span className="text-[9px] font-black uppercase tracking-widest text-white/30">Fiyat (Coin)</span>
                            <input type="number" value={storeDraft.price} onChange={(event) => setStoreDraft((current) => ({ ...current, price: Number(event.target.value || 0) }))} className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-xs text-white outline-none focus:border-orange-600/50" />
                          </label>
                          <label className="space-y-2">
                            <span className="text-[9px] font-black uppercase tracking-widest text-white/30">Süre (Gün)</span>
                            <input type="number" value={storeDraft.durationDays || 7} onChange={(event) => setStoreDraft((current) => ({ ...current, durationDays: Number(event.target.value || 7) }))} className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-xs text-white outline-none focus:border-orange-600/50" />
                          </label>
                          <label className="flex cursor-pointer items-center justify-center gap-3 self-end rounded-xl border border-white/10 bg-white/5 h-[46px] transition-all hover:bg-white/10">
                            <input type="checkbox" checked={storeDraft.enabled} onChange={(event) => setStoreDraft((current) => ({ ...current, enabled: event.target.checked }))} className="h-4 w-4 accent-orange-600" />
                            <span className="text-[10px] font-black uppercase tracking-widest text-white/60">Aktif Satış</span>
                          </label>
                        </div>

                        {storeDraft.type === 'badge' && (
                          <div className="space-y-4 rounded-2xl border border-white/5 bg-black/20 p-4">
                            <div className="text-[9px] font-black uppercase tracking-widest text-orange-400">Rozet Kazanma Görevi</div>
                            <div className="grid gap-4 md:grid-cols-2">
                              <label className="space-y-2">
                                <span className="text-[9px] font-black uppercase tracking-widest text-white/30">Görev Tipi</span>
                                <select value={storeDraft.missionType || 'comments'} onChange={(e) => setStoreDraft(c => ({...c, missionType: e.target.value as any}))} className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-xs text-white outline-none focus:border-orange-600/50">
                                  <option value="comments">Toplam Yorum</option>
                                  <option value="chapters_read">Toplam Bölüm Okuma</option>
                                  <option value="reviews">Toplam İnceleme</option>
                                  <option value="series_followed">Toplam Seri Takip</option>
                                  <option value="daily_login">Günlük Giriş</option>
                                  <option value="manga_upload">Manga Yükleme</option>
                                  <option value="novel_upload">Bölüm Yazma</option>
                                </select>
                              </label>
                              <label className="space-y-2">
                                <span className="text-[9px] font-black uppercase tracking-widest text-white/30">Hedef Değer</span>
                                <input type="number" value={storeDraft.missionValue || 0} onChange={(e) => setStoreDraft(c => ({...c, missionValue: Number(e.target.value || 0)}))} className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-xs text-white outline-none focus:border-orange-600/50" />
                              </label>
                            </div>
                          </div>
                        )}

                        <div className="mt-2 flex items-center gap-3">
                          <button
                            type="button"
                            disabled={storeSaving}
                            onClick={() => void saveStoreDraft().catch((error) => toast.error(error instanceof Error ? error.message : 'Urun kaydedilemedi.'))}
                            className="flex-1 rounded-2xl bg-orange-600 py-4 text-xs font-black uppercase tracking-widest text-white transition-all hover:bg-orange-500 disabled:opacity-50"
                          >
                            {storeSaving ? 'İşleniyor...' : storeDraft.id ? 'Değişiklikleri Kaydet' : 'Ürünü Markete Ekle'}
                          </button>
                          <button
                            type="button"
                            onClick={() => { setStoreDraft(createEmptyStoreDraft(storeDraft.type)); setShowStoreComposer(false); }}
                            className="rounded-2xl bg-white/5 px-8 py-4 text-xs font-black uppercase tracking-widest text-white/60 hover:bg-white/10 hover:text-white"
                          >
                            Vazgeç
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-3">
                    <div className="flex items-center justify-between px-2">
                      <div className="text-[10px] font-black uppercase tracking-widest text-white/40">{selectedStoreType.label} Ürünleri</div>
                      <div className="text-[9px] font-bold text-white/20">{filteredStoreItems.length} Kayıt Bulundu</div>
                    </div>

                    {filteredStoreItems.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-[2.5rem] border border-dashed border-white/5 bg-white/[0.01] py-16 text-center">
                        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-white/5 text-white/10"><Package size={32} /></div>
                        <div className="text-sm font-black uppercase tracking-widest text-white/40">Henüz Kayıt Yok</div>
                        <p className="mt-1 text-[10px] text-white/20">Bu kategoride listelenen herhangi bir ürün bulunamadı.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredStoreItems.map((item) => (
                          <div key={item.id} className="group relative overflow-hidden rounded-3xl border border-white/5 bg-white/[0.03] p-4 transition-all hover:border-white/10 hover:bg-white/[0.05]">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                              {/* Preview Asset */}
                              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-black/40">
                                {item.type === 'avatar_effect' ? (
                                  <div className="flex h-full items-center justify-center scale-110">
                                      <div className="h-10 w-10">
                                        <div className={cn('avatar-shell', item.effectClass || 'effect-none')}>
                                          <div className="avatar-img">
                                            {user?.photoURL ? (
                                              <img src={user.photoURL} alt="" className="h-full w-full rounded-full object-cover" />
                                            ) : (
                                              <div className="h-full w-full rounded-full bg-white/10" />
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                  </div>
                                ) : item.type === 'nick_effect' ? (
                                  <div className="flex h-full items-center justify-center p-2 text-center pointer-events-none">
                                    <div className={cn('text-[10px] uppercase nick', item.effectClass || '')}>
                                      {user?.displayName?.split(' ')[0] || 'Nick'}
                                    </div>
                                  </div>
                                ) : item.type === 'text_effect' ? (
                                  <div className={cn('flex h-full items-center justify-center text-xs font-black', item.effectClass || '')}>ABC</div>
                                ) : item.assetUrl ? (
                                  <img src={resolveAssetUrl(item.assetUrl)} alt="" className="h-full w-full object-cover" />
                                ) : (
                                  <div className="flex h-full items-center justify-center text-[8px] font-black uppercase text-white/20">{item.type}</div>
                                )}
                              </div>

                              {/* Info */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <h4 className="truncate text-sm font-black uppercase tracking-tight text-white">{item.title}</h4>
                                  {!item.enabled && <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-rose-400">Pasif</span>}
                                </div>
                                <p className="mt-0.5 truncate text-[10px] font-medium text-white/40">{item.description || 'Açıklama belirtilmemiş.'}</p>
                                
                                <div className="mt-2 flex flex-wrap gap-2">
                                  <div className="flex items-center gap-1.5 rounded-lg bg-orange-600/10 px-2 py-1 text-[9px] font-black text-orange-400">
                                    <div className="h-1 w-1 rounded-full bg-orange-500" />
                                    {item.price} COIN
                                  </div>
                                  {item.durationDays ? (
                                    <div className="rounded-lg bg-white/5 px-2 py-1 text-[9px] font-black text-white/40">
                                      {item.durationDays} GÜN
                                    </div>
                                  ) : null}
                                  {item.type === 'badge' && item.missionType && (
                                    <div className="rounded-lg bg-emerald-600/10 px-2 py-1 text-[8px] font-black text-emerald-400 uppercase">
                                      {item.missionType} • {item.missionValue}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Actions */}
                              <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
                                <button 
                                  onClick={() => editStoreItem(item)}
                                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 text-white/40 hover:bg-orange-600 hover:text-white transition-all shadow-xl"
                                >
                                  <Edit2 size={14} />
                                </button>
                                <button 
                                  disabled={storeSaving}
                                  onClick={() => void removeStoreItem(item.id).catch((error) => toast.error(error instanceof Error ? error.message : 'Urun silinemedi.'))}
                                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-950/30 text-rose-500/60 hover:bg-rose-600 hover:text-white transition-all disabled:opacity-30"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tags' && (
                <div className="grid gap-6 xl:grid-cols-2">
                  <div className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
                    <div title="Kategoriler eser turunu ve ana sinifini belirler." className="text-xs font-black uppercase tracking-widest text-white/50">Kategori Ekle</div>
                    <form onSubmit={(event: FormEvent) => { event.preventDefault(); void api.createTag(newTagName.trim(), 'category').then((response) => { setTags((current) => [...current.filter((item) => item.id !== response.tag.id), { id: response.tag.id, name: response.tag.name, type: response.tag.type }].sort((a, b) => a.name.localeCompare(b.name))); setNewTagName(''); toast.success('Kategori eklendi.'); }).catch((error) => toast.error(error instanceof Error ? error.message : 'Kategori eklenemedi.')); }} className="flex flex-col gap-3 sm:flex-row">
                      <input value={newTagName} onChange={(event) => setNewTagName(event.target.value)} className="flex-1 rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="Yeni kategori" />
                      <button type="submit" className="rounded-2xl bg-orange-600 px-6 py-4 text-sm font-black uppercase tracking-widest text-white">Ekle</button>
                    </form>
                    <div className="flex flex-wrap gap-2">
                      {tags.filter((tag) => tag.type === 'category').map((tag) => (
                        <div key={tag.id} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-black uppercase tracking-widest text-white/70 hover:bg-white/10 transition-all">
                          <span className="truncate">{tag.name}</span>
                          <button type="button" onClick={() => void api.deleteTag(tag.id).then(() => { setTags((current) => current.filter((entry) => entry.id !== tag.id)); toast.success('Kategori silindi.'); }).catch((error) => toast.error(error instanceof Error ? error.message : 'Kategori silinemedi.'))} className="ml-1 rounded-md p-1.5 text-red-400/50 hover:bg-red-500 hover:text-white transition-all">
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
                    <div title="Etiketler daha detayli filtreleme icin kullanilir ve # ile baslar." className="text-xs font-black uppercase tracking-widest text-white/50">#Etiket</div>
                    <form onSubmit={(event: FormEvent) => { event.preventDefault(); void api.createTag(newHashtagName.trim(), 'hashtag').then((response) => { setTags((current) => [...current.filter((item) => item.id !== response.tag.id), { id: response.tag.id, name: response.tag.name, type: response.tag.type }].sort((a, b) => a.name.localeCompare(b.name))); setNewHashtagName(''); toast.success('Etiket eklendi.'); }).catch((error) => toast.error(error instanceof Error ? error.message : 'Etiket eklenemedi.')); }} className="flex flex-col gap-3 sm:flex-row">
                      <input value={newHashtagName} onChange={(event) => setNewHashtagName(event.target.value.replace(/^#+/, ''))} className="flex-1 rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" placeholder="etiket" />
                      <button type="submit" className="rounded-2xl bg-white/10 px-6 py-4 text-sm font-black uppercase tracking-widest text-white">Ekle</button>
                    </form>
                    <div className="flex flex-wrap gap-2">
                       {tags.filter((tag) => tag.type === 'hashtag').map((tag) => (
                        <div key={tag.id} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-black uppercase tracking-widest text-white/40 hover:bg-white/10 transition-all">
                          <span className="truncate">#{tag.name}</span>
                          <button type="button" onClick={() => void api.deleteTag(tag.id).then(() => { setTags((current) => current.filter((entry) => entry.id !== tag.id)); toast.success('Etiket silindi.'); }).catch((error) => toast.error(error instanceof Error ? error.message : 'Etiket silinemedi.'))} className="ml-1 rounded-md p-1.5 text-red-400/50 hover:bg-red-500 hover:text-white transition-all">
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'messages' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-black uppercase tracking-tighter italic">Iletisim Mesajlari</h3>
                    <button 
                      onClick={() => void api.getAdminContactMessages().then(r => setContactMessages(r.items))}
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-white/60 transition-colors hover:bg-white/10"
                    >
                      <RefreshCw size={18} />
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-[2rem] border border-white/10 bg-white/5 custom-scrollbar">
                    <table className="w-full min-w-[800px] text-left text-xs">
                      <thead className="border-b border-white/10 bg-white/5 text-white/40 uppercase font-black tracking-widest">
                        <tr>
                          <th className="px-6 py-4">Gonderen</th>
                          <th className="px-6 py-4">Mesaj Bilgisi</th>
                          <th className="px-6 py-4">Durum</th>
                          <th className="px-6 py-4 text-right">Islem</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {pendingContactMessages.map((msg) => {
                          const sender = msg.userId ? users.find(u => u.uid === msg.userId) : null;
                          return (
                            <tr key={msg.id} className="group transition-colors hover:bg-white/[0.02]">
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                  {sender ? (
                                    <button onClick={() => openProfileTab(sender.uid)} className="h-10 w-10 overflow-hidden rounded-full border border-white/10 bg-white/5 shrink-0">
                                      <img src={sender.photoURL || undefined} alt={sender.displayName} className="h-full w-full object-cover" />
                                    </button>
                                  ) : (
                                    <div className="h-10 w-10 rounded-full bg-white/5 flex items-center justify-center text-white/20 shrink-0"><MessageSquare size={16} /></div>
                                  )}
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <div className="line-clamp-1 text-sm font-black uppercase tracking-wide text-white">
                                        {msg.userId ? (
                                          <button onClick={() => openProfileTab(msg.userId!)} className="hover:text-orange-500 transition-colors">
                                            {msg.name} <span className="ml-1 text-[8px] bg-orange-600/20 text-orange-500 px-1 rounded">Üye</span>
                                          </button>
                                        ) : (
                                          msg.name
                                        )}
                                      </div>
                                      <div className="text-[10px] text-white/30 italic">({msg.email})</div>
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <div className="font-bold text-white/80 line-clamp-1">{msg.subject}</div>
                                <div className="mt-1 line-clamp-2 text-white/40 italic">"{msg.message}"</div>
                                <div className="mt-2 text-[10px] text-white/20">{formatDate(msg.createdAt)}</div>
                              </td>
                              <td className="px-6 py-4">
                                <span className={cn('rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-widest', 
                                  msg.status === 'approved' ? 'bg-emerald-600/20 text-emerald-400' :
                                  msg.status === 'rejected' ? 'bg-rose-600/20 text-rose-400' :
                                  msg.status === 'replied' ? 'bg-blue-600/20 text-blue-400' :
                                  'bg-white/10 text-white/40'
                                )}>
                                  {msg.status === 'unread' ? 'Yeni' : 
                                   msg.status === 'read' ? 'Okundu' :
                                   msg.status === 'approved' ? 'Onaylandi' :
                                   msg.status === 'rejected' ? 'Reddedildi' : 'Cevaplandi'}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-right">
                                <div className="flex justify-end gap-2">
                                  <button 
                                    onClick={() => setSelectedMessageId(msg.id)}
                                    className="rounded-full bg-orange-600 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-white hover:bg-orange-500 transition-all shadow-lg shadow-orange-600/20"
                                  >
                                    Incele
                                  </button>
                                  <button 
                                    onClick={() => askConfirm({
                                      title: 'Mesaji Sil',
                                      body: 'Bu iletisim mesaji kalici olarak silinecek.',
                                      tone: 'danger',
                                      confirmLabel: 'Sil',
                                      action: async () => {
                                        await api.deleteAdminContactMessage(msg.id);
                                        setContactMessages(curr => curr.filter(m => m.id !== msg.id));
                                        toast.success('Mesaj silindi.');
                                      }
                                    })}
                                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-white/30 transition-all hover:bg-red-600 hover:text-white"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        {pendingContactMessages.length === 0 && (
                          <tr>
                            <td colSpan={4} className="px-6 py-12 text-center text-white/30 italic">Bekleyen mesaj yok.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-lg font-black uppercase tracking-widest text-emerald-400">Tamamlananlar</h4>
                      <span className="rounded-full bg-emerald-600/10 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-emerald-300">{completedContactMessages.length}</span>
                    </div>
                    <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-white/5">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-white/10 bg-white/5 text-white/40 uppercase font-black tracking-widest">
                          <tr>
                            <th className="px-6 py-4">Gonderen</th>
                            <th className="px-6 py-4">Mesaj Bilgisi</th>
                            <th className="px-6 py-4">Durum</th>
                            <th className="px-6 py-4 text-right">Islem</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {completedContactMessages.map((msg) => {
                            const sender = msg.userId ? users.find((u) => u.uid === msg.userId) : null;
                            return (
                              <tr key={`completed-${msg.id}`} className="group transition-colors hover:bg-white/[0.02]">
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                    {sender ? (
                                      <button onClick={() => openProfileTab(sender.uid)} className="h-10 w-10 overflow-hidden rounded-full border border-white/10 bg-white/5 shrink-0">
                                        <img src={sender.photoURL || undefined} alt={sender.displayName} className="h-full w-full object-cover" />
                                      </button>
                                    ) : (
                                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/5 text-white/20"><MessageSquare size={16} /></div>
                                    )}
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <div className="line-clamp-1 text-sm font-black uppercase tracking-wide text-white">{msg.name}</div>
                                        <div className="text-[10px] text-white/30 italic">({msg.email})</div>
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="font-bold text-white/80 line-clamp-1">{msg.subject}</div>
                                  <div className="mt-1 line-clamp-2 text-white/40 italic">"{msg.message}"</div>
                                  <div className="mt-2 text-[10px] text-white/20">{formatDate(msg.createdAt)}</div>
                                </td>
                                <td className="px-6 py-4">
                                  <span className={cn('rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-widest',
                                    msg.status === 'approved' ? 'bg-emerald-600/20 text-emerald-400' :
                                    msg.status === 'rejected' ? 'bg-rose-600/20 text-rose-400' :
                                    'bg-blue-600/20 text-blue-400'
                                  )}>
                                    {msg.status === 'approved' ? 'Onaylandi' : msg.status === 'rejected' ? 'Reddedildi' : 'Cevaplandi'}
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <div className="flex justify-end gap-2">
                                    <button onClick={() => setSelectedMessageId(msg.id)} className="rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-white transition-all hover:bg-white/15">
                                      Detay
                                    </button>
                                    <button
                                      onClick={() => askConfirm({
                                        title: 'Mesaji Sil',
                                        body: 'Bu iletisim mesaji kalici olarak silinecek.',
                                        tone: 'danger',
                                        confirmLabel: 'Sil',
                                        action: async () => {
                                          await api.deleteAdminContactMessage(msg.id);
                                          setContactMessages((curr) => curr.filter((m) => m.id !== msg.id));
                                          toast.success('Mesaj silindi.');
                                        }
                                      })}
                                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-white/30 transition-all hover:bg-red-600 hover:text-white"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                          {completedContactMessages.length === 0 && (
                            <tr>
                              <td colSpan={4} className="px-6 py-12 text-center text-white/30 italic">Tamamlanan mesaj yok.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'cloudflare' && (
                <div className="space-y-6">
                  {cloudflareUsageError && <div className="rounded-2xl border border-yellow-500/20 bg-yellow-500/10 p-4 text-sm text-yellow-300">{cloudflareUsageError}</div>}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
                    {panelCard('Storage GB', Number(cloudflareUsage?.storage?.used ?? 0), BarChart3)}
                    {panelCard('Class A', Number(cloudflareUsage?.classA?.used ?? 0), Upload)}
                    {panelCard('Class B', Number(cloudflareUsage?.classB?.used ?? 0), Eye)}
                    {panelCard('Objeler', Number(cloudflareUsage?.objectCount ?? 0), Users)}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                      <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Ucretsiz Storage Limiti</div>
                      <div className="mt-2 text-lg font-black uppercase tracking-tight">10 GB</div>
                      <div className="mt-2 text-xs text-white/45">%80 uzerinde admin bildirimi gider.</div>
                    </div>
                    <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                      <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Ucretsiz Class A</div>
                      <div className="mt-2 text-lg font-black uppercase tracking-tight">1,000,000</div>
                      <div className="mt-2 text-xs text-white/45">Yazma ve listeleme operasyonlari.</div>
                    </div>
                    <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                      <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Ucretsiz Class B</div>
                      <div className="mt-2 text-lg font-black uppercase tracking-tight">10,000,000</div>
                      <div className="mt-2 text-xs text-white/45">Okuma ve head/get operasyonlari.</div>
                    </div>
                  </div>
                  {cloudflareUsage?.source && <div className="text-xs uppercase tracking-widest text-white/35">Kaynak: {cloudflareUsage.source}</div>}
                </div>
              )}

      {selectedMessageId && (() => {
        const currentMsg = selectedMessage;
        if (!currentMsg) return null;
        return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <button type="button" onClick={() => setSelectedMessageId(null)} className="absolute inset-0 cursor-default" />
          <div className="relative z-10 w-full max-w-2xl rounded-[2.5rem] border border-white/10 bg-[#0b0b0b] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
             <div className="flex items-center justify-between border-b border-white/10 px-8 py-6">
                <div>
                   <h2 className="text-xl font-black uppercase italic tracking-tighter text-white">Mesaj Detayi & Moderasyon</h2>
                   <div className="mt-1 text-xs text-white/35">Konu: {currentMsg.subject}</div>
                </div>
                <button onClick={() => setSelectedMessageId(null)} className="rounded-full bg-white/5 p-2 text-white/40 hover:bg-white/10 hover:text-white transition-all"><X size={20} /></button>
             </div>

             <div className="flex-1 overflow-y-auto p-8 custom-scrollbar space-y-8">
                <div className="rounded-3xl border border-white/5 bg-white/[0.02] p-6 space-y-4">
                   <div className="flex items-center justify-between">
                      <div className="text-[10px] font-black uppercase tracking-[0.2em] text-orange-500">Gonderen Mesaji</div>
                      <div className="text-[10px] tabular-nums text-white/20">{formatDate(currentMsg.createdAt)}</div>
                   </div>
                   <div className="text-sm leading-relaxed text-white/80 italic border-l-2 border-orange-600/30 pl-4 py-1">
                      {currentMsg.message}
                   </div>
                </div>

                {(() => {
                   const msg = currentMsg;
                   const sender = msg?.userId ? users.find(u => u.uid === msg.userId) : null;
                   return (
                      <div className="rounded-3xl border border-white/5 bg-white/[0.02] p-6">
                         <div className="mb-4 text-[10px] font-black uppercase tracking-[0.2em] text-white/30">Gonderen Bilgileri</div>
                         <div className="flex items-center gap-4">
                            {sender ? (
                               <>
                                  <button onClick={() => openProfileTab(sender.uid)} className="h-14 w-14 overflow-hidden rounded-2xl border border-white/10 bg-white/5">
                                     <img src={sender.photoURL || undefined} alt={sender.displayName} className="h-full w-full object-cover" />
                                  </button>
                                  <div>
                                     <button onClick={() => openProfileTab(sender.uid)} className="text-lg font-black uppercase italic text-white hover:text-orange-400 block">{sender.displayName}</button>
                                     <div className="text-xs text-white/40">{sender.email}</div>
                                     <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-orange-600/10 px-2.5 py-1 text-[9px] font-black tracking-widest text-orange-500 uppercase">Kayitli Uye • ID: {sender.uid}</div>
                                  </div>
                               </>
                            ) : (
                               <div>
                                  <div className="text-lg font-black uppercase italic text-white">{msg?.name}</div>
                                  <div className="text-xs text-white/40">{msg?.email}</div>
                                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1 text-[9px] font-black tracking-widest text-white/30 uppercase">Ziyaretci</div>
                               </div>
                            )}
                         </div>
                      </div>
                   );
                })()}

                <div className="space-y-6">
                   <div className="text-[10px] font-black uppercase tracking-[0.2em] text-white/30">Harekete Gec</div>
                   
                   <div className="grid grid-cols-2 gap-4">
                     <div className="space-y-3">
                        <button 
                          disabled={selectedMessageCompleted}
                          onClick={() => setMessageModeration(prev => ({ ...prev, status: 'approved' }))}
                          className={cn('flex items-center justify-center w-full h-14 gap-3 rounded-2xl border text-xs font-black uppercase tracking-widest transition-all', 
                            messageModeration.status === 'approved' ? 'border-emerald-600 bg-emerald-600/20 text-emerald-400' : 'border-white/5 bg-white/5 text-white/30 hover:bg-white/10',
                            selectedMessageCompleted && 'cursor-not-allowed opacity-45'
                          )}
                        >
                            Onayla
                         </button>
                         {currentMsg.userId && (
                            <div className="flex flex-wrap items-center gap-2 px-1">
                                {[5, 10, 15].map(pts => (
                                    <button
                                      key={pts}
                                      type="button"
                                      disabled={selectedMessageCompleted}
                                      onClick={() => setMessageModeration(prev => ({ ...prev, bonusPoints: pts }))}
                                      className={cn('h-8 min-w-[32px] rounded-lg px-2 text-[10px] font-black transition-all', 
                                        messageModeration.bonusPoints === pts ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/20' : 'bg-white/5 text-white/40 hover:bg-white/10',
                                        selectedMessageCompleted && 'cursor-not-allowed opacity-45'
                                      )}
                                    >
                                      +{pts}
                                   </button>
                                ))}
                                <input 
                                  type="number"
                                  value={messageModeration.bonusPoints || ''}
                                  disabled={selectedMessageCompleted}
                                  onChange={e => setMessageModeration(prev => ({ ...prev, bonusPoints: Number(e.target.value) }))}
                                  className="h-8 w-14 rounded-lg border border-white/10 bg-black/40 px-2 text-[10px] text-white outline-none focus:border-orange-600 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                  placeholder="Ozel"
                                />
                            </div>
                         )}
                      </div>
                      <button 
                        disabled={selectedMessageCompleted}
                        onClick={() => setMessageModeration(prev => ({ ...prev, status: 'rejected' }))}
                        className={cn('flex items-center justify-center w-full h-14 gap-3 rounded-2xl border text-xs font-black uppercase tracking-widest transition-all', 
                          messageModeration.status === 'rejected' ? 'border-rose-600 bg-rose-600/20 text-rose-400' : 'border-white/5 bg-white/5 text-white/30 hover:bg-white/10',
                          selectedMessageCompleted && 'cursor-not-allowed opacity-45'
                        )}
                      >
                         Reddet
                      </button>
                   </div>

                   {currentMsg.userId && (
                     <div className="mt-2 space-y-4 rounded-3xl border border-white/5 bg-white/5 p-6">
                        <div className="flex items-center justify-between">
                            <div className="text-[10px] font-black uppercase tracking-widest text-orange-500">Üye İşlemleri</div>
                            {messageModeration.bonusPoints > 0 && (
                                <div className="text-[10px] font-black uppercase tracking-widest text-emerald-400 animate-pulse">+{messageModeration.bonusPoints} Puan Eklendi</div>
                            )}
                        </div>
                        
                         <div className="space-y-4">
                            <div className="space-y-2">
                               <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">Cevap Mesajı (Kullanıcıya İletilir)</label>
                               <textarea 
                                 value={messageModeration.replyMessage} 
                                 disabled={selectedMessageCompleted}
                                 onChange={e => setMessageModeration(prev => ({ ...prev, replyMessage: e.target.value }))}
                                 rows={4}
                                 className="w-full resize-none rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none focus:border-orange-600"
                                 placeholder="Kullanıcıya mesaj kutusunda görünecek bir cevap yazabilirsiniz..."
                               />
                            </div>

                            <div className="space-y-2">
                               <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">Özel JS Kodu (Gizli Çalışır)</label>
                               <textarea 
                                 value={messageModeration.jsCode} 
                                 disabled={selectedMessageCompleted}
                                 onChange={e => setMessageModeration(prev => ({ ...prev, jsCode: e.target.value }))}
                                 rows={2}
                                 className="w-full resize-none rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-[10px] font-mono text-orange-300 outline-none focus:border-orange-600"
                                 placeholder="Örn: alert('Hediye kazandınız!');"
                               />
                               <div className="text-[9px] text-white/30 italic">Kullanıcı mesajı açtığında bu JS kodu sessizce çalışır.</div>
                            </div>
                         </div>
                     </div>
                   )}
                </div>
             </div>

             <div className="border-t border-white/10 bg-white/[0.02] p-8">
                <button 
                  disabled={processingMessage || selectedMessageCompleted}
                  onClick={async () => {
                    if (!selectedMessageId) return;
                    setProcessingMessage(true);
                    try {
                       await api.processContactMessage(selectedMessageId, messageModeration);
                       setContactMessages(curr => curr.map(m => m.id === selectedMessageId ? { ...m, status: messageModeration.status as any } : m));
                       toast.success('Mesaj basariyla islendi.');
                       setSelectedMessageId(null);
                    } catch (err) {
                       toast.error('Guncelleme hatasi.');
                    } finally {
                       setProcessingMessage(false);
                       setMessageModeration({ status: 'approved', bonusPoints: 0, replyMessage: '', jsCode: '' });
                    }
                  }}
                  className="w-full rounded-2xl bg-orange-600 py-5 text-sm font-black uppercase tracking-widest text-white shadow-xl shadow-orange-600/20 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50"
                >
                  {selectedMessageCompleted ? 'Islem Tamamlandi' : processingMessage ? 'Isleniyor...' : 'Islemi Tamamla'}
                </button>
             </div>
          </div>
        </div>
        );
      })()}

      {selectedReport && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center sm:p-6"><button type="button" onClick={closeDetailModals} className="absolute inset-0" /><div className="relative z-10 max-h-[94vh] w-[96vw] max-w-[1600px] overflow-visible rounded-[2rem] border border-white/10 bg-[#0b0b0b] shadow-2xl flex flex-col"><div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-6"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-orange-600/15 px-2 py-1 text-[10px] font-black uppercase tracking-widest text-orange-300">{selectedReport.type}</span><span className={cn('rounded-full px-2 py-1 text-[10px] font-black uppercase tracking-widest', selectedReport.status === 'resolved' ? 'bg-emerald-600/15 text-emerald-300' : selectedReport.status === 'dismissed' ? 'bg-rose-600/15 text-rose-300' : 'bg-white/10 text-white/60')}>{selectedReport.status}</span><span className="rounded-full bg-white/10 px-2 py-1 text-[10px] font-black uppercase tracking-widest text-white/55">{selectedReport.targetType === 'review' ? 'inceleme' : selectedReport.targetType === 'post_comment' ? 'akis yorumu' : selectedReport.targetType === 'post' ? 'gonderi' : selectedReport.targetType}</span></div><div className="mt-3 flex flex-wrap items-center gap-3">{selectedReportUser && <button type="button" onClick={() => openProfileTab(selectedReportUser.uid)} className="h-10 w-10 overflow-hidden rounded-full border border-white/10 bg-white/5"><img src={selectedReportUser.photoURL || undefined} alt={selectedReportUser.displayName} className="h-full w-full object-cover" /></button>}<button type="button" onClick={() => selectedReportUser && openProfileTab(selectedReportUser.uid)} className="truncate text-left text-xl font-black uppercase italic text-white hover:text-orange-300">{selectedReport.targetType === 'review' ? selectedReport.targetUserName || 'Bilinmiyor' : selectedReportUser?.displayName || selectedReportComment?.userName || selectedReport.targetUserName || selectedReport.userName || 'Bilinmiyor'}</button>{selectedReport.targetType === 'review' && selectedReport.seriesId && selectedReport.targetId && <button type="button" onClick={() => openReviewTab(selectedReport.seriesId!, selectedReport.targetId!)} className="max-w-full truncate rounded-full bg-white/10 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white/70 hover:text-white">Incelemeye git</button>}{(selectedReportComment || (selectedReport.targetType === 'comment' && selectedReport.seriesId && selectedReport.chapterId)) && <button type="button" onClick={() => openCommentTab(selectedReportComment?.seriesId || selectedReport.seriesId!, selectedReportComment?.chapterId || selectedReport.chapterId!, selectedReportComment?.id || selectedReport.commentId || selectedReport.targetId!)} className="max-w-full truncate rounded-full bg-white/10 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white/70 hover:text-white">Yoruma git</button>}</div><div className="mt-1 text-xs text-white/35">{selectedReport.targetType === 'review' ? selectedReportUser?.email || selectedReport.targetUserName || '-' : selectedReportUser?.email || selectedReport.targetUserName || selectedReport.userName}</div></div><button type="button" onClick={closeDetailModals} className="rounded-full bg-white/10 p-2 text-white/70"><X size={16} /></button></div><div className="grid overflow-visible p-5 sm:p-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(40rem,1fr)] gap-6"><div className="space-y-4 max-h-[calc(94vh-180px)] overflow-y-auto pr-2 custom-scrollbar"><div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5"><div className="text-[10px] font-black uppercase tracking-widest text-white/35">Aciklama</div><div className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-white/80">{selectedReport.description || '-'}</div></div><div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5"><div className="text-[10px] font-black uppercase tracking-widest text-white/35">{selectedReport.targetType === 'review' ? 'Raporlanan Inceleme' : selectedReport.targetType === 'post' ? 'Raporlanan Gonderi' : selectedReport.targetType === 'post_comment' ? 'Raporlanan Akis Yorumu' : 'Raporlanan Yorum'}</div><div className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-white/75">{selectedReport.targetType === 'comment' ? selectedReportComment?.text || selectedReport.targetBody || '-' : selectedReport.targetBody || '-'}</div></div><div className="space-y-4 overflow-visible h-fit pt-0 pr-0"><div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 overflow-visible"><div className="text-[10px] font-black uppercase tracking-widest text-white/35">Moderasyon</div><div className="mt-4 flex flex-wrap items-center gap-2 overflow-visible"><button type="button" disabled={Boolean(actionLock) || selectedReport.status !== 'pending'} onClick={() => void runLocked(`report-resolve-${selectedReport.id}`, async () => { const response = await api.updateAdminReport(selectedReport.id, 'resolved'); setReports((current) => current.map((item) => item.id === selectedReport.id ? response.report : item)); closeDetailModals(); toast.success('Islem tamamlandi.'); })} className="rounded-full bg-emerald-600 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white disabled:cursor-not-allowed disabled:opacity-45">Guvenli</button><button type="button" disabled={Boolean(actionLock) || selectedReport.status !== 'pending'} onClick={() => void runLocked(`report-dismiss-${selectedReport.id}`, async () => { const response = await api.updateAdminReport(selectedReport.id, 'dismissed'); setReports((current) => current.map((item) => item.id === selectedReport.id ? response.report : item)); closeDetailModals(); toast.success('Islem tamamlandi.'); })} className="rounded-full bg-rose-600 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white disabled:cursor-not-allowed disabled:opacity-45">Reddet</button>{selectedReportComment && <button type="button" disabled={Boolean(actionLock)} onClick={() => askConfirm({ title: 'Yorum silinsin mi?', body: 'Raporlanan yorum kalici olarak silinecek.', tone: 'danger', confirmLabel: 'Yorumu sil', action: () => runLocked(`report-delete-${selectedReportComment.id}`, async () => { await api.deleteComment(selectedReportComment.id); setComments((current) => current.filter((item) => item.id !== selectedReportComment.id)); const response = await api.updateAdminReport(selectedReport.id, 'resolved'); setReports((current) => current.map((item) => item.id === selectedReport.id ? response.report : item)); closeDetailModals(); toast.success('Yorum silindi.'); }) })} className="rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/85 disabled:cursor-not-allowed disabled:opacity-45">Yorumu Sil</button>}{selectedReport.targetType === 'post_comment' && selectedReport.targetId && <button type="button" disabled={Boolean(actionLock)} onClick={() => askConfirm({ title: 'Akis yorumu silinsin mi?', body: 'Raporlanan akis yorumu kalici olarak silinecek.', tone: 'danger', confirmLabel: 'Akis yorumunu sil', action: () => runLocked(`report-post-comment-delete-${selectedReport.targetId}`, async () => { await api.deletePostComment(selectedReport.targetId!); const response = await api.updateAdminReport(selectedReport.id, 'resolved'); setReports((current) => current.map((item) => item.id === selectedReport.id ? response.report : item)); closeDetailModals(); toast.success('Akis yorumu silindi.'); }) })} className="rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/85 disabled:cursor-not-allowed disabled:opacity-45">Akis Yorumunu Sil</button>}{selectedReport.targetType === 'post' && selectedReport.targetId && <button type="button" disabled={Boolean(actionLock)} onClick={() => askConfirm({ title: 'Gonderi silinsin mi?', body: 'Raporlanan gonderi kalici olarak silinecek.', tone: 'danger', confirmLabel: 'Gonderiyi sil', action: () => runLocked(`report-post-delete-${selectedReport.targetId}`, async () => { await api.deletePost(selectedReport.targetId!); const response = await api.updateAdminReport(selectedReport.id, 'resolved'); setReports((current) => current.map((item) => item.id === selectedReport.id ? response.report : item)); closeDetailModals(); toast.success('Gonderi silindi.'); }) })} className="rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/85 disabled:cursor-not-allowed disabled:opacity-45">Gonderiyi Sil</button>}{selectedReport.targetType === 'review' && selectedReport.seriesId && selectedReport.targetId && <button type="button" disabled={Boolean(actionLock)} onClick={() => askConfirm({ title: 'Inceleme silinsin mi?', body: 'Raporlanan inceleme kalici olarak silinecek.', tone: 'danger', confirmLabel: 'Incelemeyi sil', action: () => runLocked(`report-review-delete-${selectedReport.targetId}`, async () => { await api.deleteReview(selectedReport.seriesId!, selectedReport.targetId!); const response = await api.updateAdminReport(selectedReport.id, 'resolved'); setReports((current) => current.map((item) => item.id === selectedReport.id ? response.report : item)); closeDetailModals(); toast.success('Inceleme silindi.'); }) })} className="rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/85 disabled:cursor-not-allowed disabled:opacity-45">Incelemeyi Sil</button>}{selectedReportUser && <button type="button" disabled={Boolean(actionLock)} onClick={() => askConfirm({ title: selectedReportUser.isBanned ? 'Genel ban kaldirilsin mi?' : 'Genel ban uygulansin mi?', body: `${selectedReportUser.displayName} icin genel ban durumu degisecek.`, tone: 'danger', confirmLabel: selectedReportUser.isBanned ? 'Ban kaldir' : 'Banla', action: () => runLocked(`report-general-direct-${selectedReportUser.uid}`, async () => { await patchUser(selectedReportUser, { isBanned: !selectedReportUser.isBanned }); toast.success('Genel ban guncellendi.'); }) })} className={cn('rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white disabled:cursor-not-allowed disabled:opacity-45', selectedReportUser.isBanned ? 'bg-green-600' : 'bg-red-600')}>{selectedReportUser.isBanned ? 'Genel Bani Kaldir' : 'Genel Banla'}</button>}{selectedReportUser && !selectedReportUser.roles.includes('admin') && <button type="button" disabled={Boolean(actionLock)} onClick={() => askConfirm({ title: selectedReportUser.deleteScheduledFor ? 'Hesap silme iptal edilsin mi?' : 'Hesap kalici silme listesine alinsin mi?', body: selectedReportUser.deleteScheduledFor ? `${selectedReportUser.displayName} icin silme karari iptal edilecek.` : `${selectedReportUser.displayName} 3 gun sonra kalici olarak silinecek. Seriler ve Cloudflare dosyalari da silinir.`, tone: 'danger', confirmLabel: selectedReportUser.deleteScheduledFor ? 'Silmeyi iptal et' : 'Silmeyi planla', action: () => runLocked(`report-delete-user-${selectedReportUser.uid}`, async () => { await patchUser(selectedReportUser, { deleteScheduledFor: selectedReportUser.deleteScheduledFor ? null : new Date(Date.now() + 3 * 86400000).toISOString() }); toast.success(selectedReportUser.deleteScheduledFor ? 'Silme karari iptal edildi.' : 'Hesap silme karari planlandi.'); }) })} className="rounded-full bg-red-950 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-red-200 disabled:cursor-not-allowed disabled:opacity-45">{selectedReportUser.deleteScheduledFor ? 'Silmeyi Iptal Et' : 'Hesabi Kalici Sil'}</button>}{selectedReportUser && <AdminBanMenu user={selectedReportUser} align="right" openUp disabled={Boolean(actionLock)} onGeneralBanToggle={(reason) => askConfirm({ title: selectedReportUser.isBanned ? 'Genel ban kaldirilsin mi?' : 'Genel ban uygulansin mi?', body: `${selectedReportUser.displayName} icin genel ban durumu degisecek.`, tone: 'danger', confirmLabel: selectedReportUser.isBanned ? 'Ban kaldir' : 'Banla', action: () => runLocked(`report-general-${selectedReportUser.uid}`, async () => { await setBanUntil(selectedReportUser, 'isBanned', selectedReportUser.isBanned ? 0 : 1, reason); toast.success('Ban guncellendi.'); }) })} onApplyCommentBan={(days, reason) => askConfirm({ title: 'Yorum bani uygulansin mi?', body: `${selectedReportUser.displayName} ${days} gun yorum yazamasin.`, tone: 'warning', confirmLabel: `${days} gun banla`, action: () => runLocked(`report-comment-${selectedReportUser.uid}-${days}`, async () => { await setBanUntil(selectedReportUser, 'commentBanUntil', days, reason); toast.success('Yorum bani uygulandi.'); }) })} onApplyReviewBan={(days, reason) => askConfirm({ title: 'Inceleme bani uygulansin mi?', body: `${selectedReportUser.displayName} ${days} gun inceleme yazamasin.`, tone: 'warning', confirmLabel: `${days} gun banla`, action: () => runLocked(`report-review-${selectedReportUser.uid}-${days}`, async () => { await setBanUntil(selectedReportUser, 'reviewBanUntil', days, reason); toast.success('Inceleme bani uygulandi.'); }) })} onApplyChatBan={(days, reason) => askConfirm({ title: 'Sohbet bani uygulansin mi?', body: `${selectedReportUser.displayName} ${days} gun sohbet yazamasin.`, tone: 'warning', confirmLabel: `${days} gun banla`, action: () => runLocked(`report-chat-${selectedReportUser.uid}-${days}`, async () => { await setBanUntil(selectedReportUser, 'chatBanUntil', days, reason); toast.success('Sohbet bani uygulandi.'); }) })} onClearCommentBan={() => askConfirm({ title: 'Yorum bani kaldirilsin mi?', body: `${selectedReportUser.displayName} icin yorum bani kaldirilacak.`, tone: 'warning', confirmLabel: 'Bani kaldir', action: () => runLocked(`report-comment-clear-${selectedReportUser.uid}`, async () => { await setBanUntil(selectedReportUser, 'commentBanUntil'); toast.success('Yorum bani kaldirildi.'); }) })} onClearReviewBan={() => askConfirm({ title: 'Inceleme bani kaldirilsin mi?', body: `${selectedReportUser.displayName} icin inceleme bani kaldirilacak.`, tone: 'warning', confirmLabel: 'Bani kaldir', action: () => runLocked(`report-review-clear-${selectedReportUser.uid}`, async () => { await setBanUntil(selectedReportUser, 'reviewBanUntil'); toast.success('Ban guncellendi.'); }) })} onClearChatBan={() => runLocked(`clear-chat-${selectedReportUser.uid}`, async () => { await setBanUntil(selectedReportUser, 'chatBanUntil'); toast.success('Temizlendi.'); })} />}</div></div></div></div></div></div></div>}

      {selectedComment && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center sm:p-6"><button type="button" onClick={closeDetailModals} className="absolute inset-0" /><div className="relative z-10 max-h-[94vh] w-[96vw] max-w-[1600px] overflow-visible rounded-[2rem] border border-white/10 bg-[#0b0b0b] shadow-2xl flex flex-col"><div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-6"><div className="min-w-0"><div className="flex flex-wrap items-center gap-3">{selectedCommentUser && <button type="button" onClick={() => openProfileTab(selectedCommentUser.uid)} className="h-10 w-10 overflow-hidden rounded-full border border-white/10 bg-white/5"><img src={selectedCommentUser.photoURL || undefined} alt={selectedCommentUser.displayName} className="h-full w-full object-cover" /></button>}<button type="button" onClick={() => selectedCommentUser && openProfileTab(selectedCommentUser.uid)} className="truncate text-left text-xl font-black uppercase italic text-white hover:text-orange-300">{selectedCommentUser?.displayName || selectedComment.userName}</button>{selectedComment.seriesId && selectedComment.chapterId && <button type="button" onClick={() => openCommentTab(selectedComment.seriesId, selectedComment.chapterId, selectedComment.id)} className="max-w-full truncate rounded-full bg-white/10 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white/70 hover:text-white">Yoruma git</button>}</div><div className="mt-1 text-xs text-white/35">{selectedCommentUser?.email || ''}</div></div><button type="button" onClick={closeDetailModals} className="rounded-full bg-white/10 p-2 text-white/70"><X size={16} /></button></div><div className="grid overflow-visible p-5 sm:p-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(40rem,1fr)] gap-6"><div className="max-h-[calc(94vh-180px)] overflow-y-auto pr-2 custom-scrollbar"><div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5"><div className="text-[10px] font-black uppercase tracking-widest text-white/35">Yorum</div><div className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-white/80">{selectedComment.text}</div></div><div className="space-y-4 overflow-visible h-fit pt-0 pr-0"><div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 overflow-visible"><div className="text-[10px] font-black uppercase tracking-widest text-white/35">Moderasyon</div><div className="mt-4 flex flex-wrap items-center gap-2"><button type="button" disabled={Boolean(actionLock)} onClick={() => askConfirm({ title: 'Yorum silinsin mi?', body: 'Bu yorum kalici olarak silinecek.', tone: 'danger', confirmLabel: 'Yorumu sil', action: () => runLocked(`comment-delete-${selectedComment.id}`, async () => { await api.deleteComment(selectedComment.id); setComments((current) => current.filter((item) => item.id !== selectedComment.id)); closeDetailModals(); toast.success('Yorum silindi.'); }) })} className="rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/85 disabled:cursor-not-allowed disabled:opacity-45">Yorumu Sil</button>{selectedCommentUser && <button type="button" disabled={Boolean(actionLock)} onClick={() => askConfirm({ title: selectedCommentUser.isBanned ? 'Genel ban kaldirilsin mi?' : 'Genel ban uygulansin mi?', body: `${selectedCommentUser.displayName} icin genel ban durumu degisecek.`, tone: 'danger', confirmLabel: selectedCommentUser.isBanned ? 'Ban kaldir' : 'Banla', action: () => runLocked(`comment-general-direct-${selectedCommentUser.uid}`, async () => { await patchUser(selectedCommentUser, { isBanned: !selectedCommentUser.isBanned }); toast.success('Genel ban guncellendi.'); }) })} className={cn('rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white disabled:cursor-not-allowed disabled:opacity-45', selectedCommentUser.isBanned ? 'bg-green-600' : 'bg-red-600')}>{selectedCommentUser.isBanned ? 'Genel Bani Kaldir' : 'Genel Banla'}</button>}{selectedCommentUser && !selectedCommentUser.roles.includes('admin') && <button type="button" disabled={Boolean(actionLock)} onClick={() => askConfirm({ title: selectedCommentUser.deleteScheduledFor ? 'Hesap silme iptal edilsin mi?' : 'Hesap kalici silme listesine alinsin mi?', body: selectedCommentUser.deleteScheduledFor ? `${selectedCommentUser.displayName} icin silme karari iptal edilecek.` : `${selectedCommentUser.displayName} 3 gun sonra kalici olarak silinecek. Seriler ve Cloudflare dosyalari da silinir.`, tone: 'danger', confirmLabel: selectedCommentUser.deleteScheduledFor ? 'Silmeyi iptal et' : 'Silmeyi planla', action: () => runLocked(`comment-delete-user-${selectedCommentUser.uid}`, async () => { await patchUser(selectedCommentUser, { deleteScheduledFor: selectedCommentUser.deleteScheduledFor ? null : new Date(Date.now() + 3 * 86400000).toISOString() }); toast.success(selectedCommentUser.deleteScheduledFor ? 'Silme karari iptal edildi.' : 'Hesap silme karari planlandi.'); }) })} className="rounded-full bg-red-950 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-red-200 disabled:cursor-not-allowed disabled:opacity-45">{selectedCommentUser.deleteScheduledFor ? 'Silmeyi Iptal Et' : 'Hesabi Kalici Sil'}</button>}{selectedCommentUser && <AdminBanMenu user={selectedCommentUser} align="right" openUp disabled={Boolean(actionLock)} onGeneralBanToggle={(reason) => askConfirm({ title: selectedCommentUser.isBanned ? 'Genel ban kaldirilsin mi?' : 'Genel ban uygulansin mi?', body: `${selectedCommentUser.displayName} icin genel ban durumu degisecek.`, tone: 'danger', confirmLabel: selectedCommentUser.isBanned ? 'Ban kaldir' : 'Banla', action: () => runLocked(`comment-general-${selectedCommentUser.uid}`, async () => { await setBanUntil(selectedCommentUser, 'isBanned', selectedCommentUser.isBanned ? 0 : 1, reason); toast.success('Ban guncellendi.'); }) })} onApplyCommentBan={(days, reason) => askConfirm({ title: 'Yorum bani uygulansin mi?', body: `${selectedCommentUser.displayName} ${days} gun yorum yazamasin.`, tone: 'warning', confirmLabel: `${days} gun banla`, action: () => runLocked(`comment-comment-${selectedCommentUser.uid}-${days}`, async () => { await setBanUntil(selectedCommentUser, 'commentBanUntil', days, reason); toast.success('Yorum bani uygulandi.'); }) })} onApplyReviewBan={(days, reason) => askConfirm({ title: 'Inceleme bani uygulansin mi?', body: `${selectedCommentUser.displayName} ${days} gun inceleme yazamasin.`, tone: 'warning', confirmLabel: `${days} gun banla`, action: () => runLocked(`comment-review-${selectedCommentUser.uid}-${days}`, async () => { await setBanUntil(selectedCommentUser, 'reviewBanUntil', days, reason); toast.success('Inceleme bani uygulandi.'); }) })} onApplyChatBan={(days, reason) => askConfirm({ title: 'Sohbet bani uygulansin mi?', body: `${selectedCommentUser.displayName} ${days} gun sohbet yazamasin.`, tone: 'warning', confirmLabel: `${days} gun banla`, action: () => runLocked(`comment-chat-${selectedCommentUser.uid}-${days}`, async () => { await setBanUntil(selectedCommentUser, 'chatBanUntil', days, reason); toast.success('Sohbet bani uygulandi.'); }) })} onClearCommentBan={() => askConfirm({ title: 'Yorum bani kaldirilsin mi?', body: `${selectedCommentUser.displayName} icin yorum bani kaldirilacak.`, tone: 'warning', confirmLabel: 'Bani kaldir', action: () => runLocked(`comment-comment-clear-${selectedCommentUser.uid}`, async () => { await setBanUntil(selectedCommentUser, 'commentBanUntil'); toast.success('Yorum bani kaldirildi.'); }) })} onClearReviewBan={() => askConfirm({ title: 'Inceleme bani kaldirilsin mi?', body: `${selectedCommentUser.displayName} icin inceleme bani kaldirilacak.`, tone: 'warning', confirmLabel: 'Bani kaldir', action: () => runLocked(`comment-review-clear-${selectedCommentUser.uid}`, async () => { await setBanUntil(selectedCommentUser, 'reviewBanUntil'); toast.success('Inceleme bani kaldirildi.'); }) })} onClearChatBan={() => runLocked(`clear-chat-${selectedCommentUser.uid}`, async () => { await setBanUntil(selectedCommentUser, 'chatBanUntil'); toast.success('Sohbet bani kaldirildi.'); })} />}</div></div></div></div></div></div></div>}

      {selectedSeries && <div className="fixed inset-0 z-[65] flex items-end justify-center bg-black/75 p-3 sm:items-center sm:p-6"><button type="button" onClick={() => setSelectedSeriesId(null)} className="absolute inset-0" /><div className="relative z-10 flex h-[min(92vh,58rem)] w-[min(96vw,88rem)] max-w-[96vw] flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-[#0b0b0b] p-5 sm:p-8"><div className="mb-6 flex items-start justify-between gap-4"><div className="min-w-0"><div className="text-xl font-black uppercase italic tracking-tighter text-white">Eser Yönetimi</div><button type="button" onClick={() => openSeriesTab(selectedSeries.id)} className="mt-1 truncate text-sm font-bold text-white/30 hover:text-orange-400 transition-colors">{selectedSeries.title}</button></div><button type="button" onClick={() => setSelectedSeriesId(null)} className="rounded-full bg-white/5 p-2 text-white/40 hover:bg-white/10 hover:text-white transition-all"><X size={20} /></button></div><div className="grid flex-1 gap-6 overflow-y-auto pr-2 custom-scrollbar lg:grid-cols-[220px_1fr]"><div className="space-y-6"><div><div className="aspect-[3/4] overflow-hidden rounded-[2rem] border border-white/10 bg-black/30 shadow-2xl">{seriesDraft.coverURL ? <img src={resolveAssetUrl(seriesDraft.coverURL)} alt={seriesDraft.title} className="h-full w-full object-cover object-center" /> : <div className="flex h-full w-full items-center justify-center text-[10px] font-black uppercase tracking-widest text-white/25">Kapak Yok</div>}</div><div className="mt-4 flex gap-2"><input value={seriesDraft.coverURL} onChange={(event) => setSeriesDraft((current) => ({ ...current, coverURL: event.target.value }))} className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs outline-none focus:border-orange-600 transition-all" placeholder="Kapak URL..." /><label className="flex cursor-pointer items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-4 transition-colors hover:bg-white/10"><Upload size={18} className="text-white/40" /><input type="file" className="hidden" accept="image/jpeg, image/png, image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; const toastId = toast.loading('Resim yukleniyor...'); uploadImage(file, 'covers').then(({ fileUrl }) => { setSeriesDraft((current) => ({ ...current, coverURL: fileUrl })); toast.success('Kapak yuklendi', { id: toastId }); }).catch((error) => toast.error(error instanceof Error ? error.message : 'Kapak yuklenemedi', { id: toastId })); }} /></label></div></div><div className="space-y-4"><div><div className="text-[10px] font-black uppercase tracking-widest text-white/30 mb-2 ml-1">İçerik Skalası</div><div className="grid grid-cols-2 gap-2 lg:grid-cols-1">{AGE_RATINGS.map((rating) => <div key={rating} className="group relative"><button type="button" onClick={() => setSeriesDraft((current) => ({ ...current, ageRating: rating, adultContent: isAdultAgeRating(rating) ? true : current.adultContent }))} className={cn('w-full relative rounded-xl border px-4 py-3 text-left transition-all', seriesDraft.ageRating === rating ? AGE_RATING_STYLES[rating] + ' ring-2 ring-orange-500/20' : 'border-white/5 bg-white/[0.02] text-white/40 hover:bg-white/5 hover:text-white/60')}><div className="text-[10px] font-black uppercase tracking-widest">{AGE_RATING_LABELS[rating]}</div></button><div className="pointer-events-none absolute left-full top-0 z-50 ml-2 w-48 rounded-xl border border-white/10 bg-[#0b0b0b] p-3 text-[10px] font-medium leading-relaxed text-white/50 opacity-0 shadow-2xl transition-all group-hover:opacity-100">{AGE_RATING_HELPERS[rating]}</div></div>)}</div></div></div></div><div className="space-y-6"><div className="grid gap-4 md:grid-cols-2"><div className="space-y-2"><div className="text-[10px] font-black uppercase tracking-widest text-white/30 ml-1">Eser Başlığı</div><input value={seriesDraft.title} onChange={(event) => setSeriesDraft((current) => ({ ...current, title: event.target.value }))} className="w-full rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-sm font-bold text-white outline-none focus:border-orange-600 transition-all" placeholder="Eserin tam adı" /></div><div className="space-y-2"><div className="text-[10px] font-black uppercase tracking-widest text-white/30 ml-1">Yayın Durumu</div><select value={seriesDraft.status} onChange={(event) => setSeriesDraft((current) => ({ ...current, status: event.target.value as SeriesStatus }))} className="w-full rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-sm font-bold text-white outline-none focus:border-orange-600 transition-all [&>option]:bg-[#0b0b0b]">{STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status.toUpperCase()}</option>)}</select></div></div><div className="space-y-2"><div className="text-[10px] font-black uppercase tracking-widest text-white/30 ml-1">Özet ve Açıklama</div><textarea value={seriesDraft.description} onChange={(event) => setSeriesDraft((current) => ({ ...current, description: event.target.value }))} rows={6} className="w-full resize-none rounded-3xl border border-white/10 bg-white/5 px-5 py-4 text-sm leading-relaxed text-white/80 outline-none focus:border-orange-600 transition-all" placeholder="Hikaye hakkında kısa bilgi..." /></div><div className="grid gap-6 md:grid-cols-2"><div><div className="mb-3 flex items-center justify-between px-1"><div className="text-[10px] font-black uppercase tracking-widest text-white/30">Kategoriler (Maks 4)</div><div className="text-[9px] font-bold text-orange-500/50">{seriesDraft.categoryIds.length}/4</div></div><div className="flex flex-wrap gap-2">{tags.filter((tag) => tag.type === 'category').map((tag) => <button key={tag.id} type="button" onClick={() => setSeriesDraft((current) => ({ ...current, categoryIds: current.categoryIds.includes(tag.id) ? current.categoryIds.filter((item) => item !== tag.id) : current.categoryIds.length >= 4 ? current.categoryIds : [...current.categoryIds, tag.id] }))} className={cn('rounded-lg border px-3 py-2 text-[10px] font-black uppercase tracking-widest transition-all', seriesDraft.categoryIds.includes(tag.id) ? 'border-orange-500 bg-orange-600/20 text-orange-400' : 'border-white/5 bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/60')}>{tag.name}</button>)}</div></div><div><div className="mb-3 px-1 text-[10px] font-black uppercase tracking-widest text-white/30">Etiketler</div><div className="flex flex-wrap gap-2">{tags.filter((tag) => tag.type === 'hashtag').map((tag) => <button key={tag.id} type="button" onClick={() => setSeriesDraft((current) => ({ ...current, tagIds: current.tagIds.includes(tag.id) ? current.tagIds.filter((item) => item !== tag.id) : [...current.tagIds, tag.id] }))} className={cn('rounded-lg border px-3 py-2 text-[10px] font-black uppercase tracking-widest transition-all', seriesDraft.tagIds.includes(tag.id) ? 'border-orange-500 bg-orange-600/20 text-orange-400' : 'border-white/5 bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/60')}>{tag.name}</button>)}</div></div></div><div className="rounded-3xl border border-white/5 bg-white/[0.02] p-6"><div className="mb-4 flex items-center justify-between px-1"><div className="text-[10px] font-black uppercase tracking-widest text-white/40">Yasal Bilgiler & Lisans</div></div><div className="grid gap-3 sm:grid-cols-2"> {COPYRIGHT_OPTIONS.map((option) => ( <div key={option.value} className="group relative"> <button type="button" onClick={() => setSeriesDraft((current) => ({ ...current, copyrightType: option.value }))} className={cn('w-full rounded-2xl border px-6 py-4 text-left transition-all', seriesDraft.copyrightType === option.value ? 'border-orange-500 bg-orange-600/10 text-orange-400 ring-2 ring-orange-500/20' : 'border-white/5 bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/60')}> <div className="text-sm font-black uppercase tracking-widest">{option.label}</div> </button> <div className="pointer-events-none absolute left-full top-0 z-50 ml-3 w-64 rounded-2xl border border-white/10 bg-[#0b0b0b] p-4 text-[10px] font-medium leading-relaxed text-white/50 opacity-0 shadow-2xl transition-all group-hover:opacity-100"> "Tüm Hakları Saklıdır" dışında seçim yapmadan önce lisans şartlarını bildiğinizden emin olun. </div> </div> ))} </div> </div><div className="rounded-3xl border border-white/5 bg-white/[0.02] p-6"><div className="mb-4 text-[10px] font-black uppercase tracking-widest text-white/40 px-1">Rol ve Katkıda Bulunanlar</div><div className="grid gap-3 sm:grid-cols-1 md:grid-cols-2">{seriesDraft.contributors.map((contributor, index) => { const options = contributorDirectoryForRole(contributor.role); return <div key={contributor.role} className="flex flex-col gap-2 rounded-2xl border border-white/5 bg-black/40 p-4"><div className="text-[9px] font-black uppercase tracking-[0.2em] text-orange-500/60 ml-1">{contributor.role}</div><select value={contributor.userId} onChange={(event) => setSeriesDraft((current) => ({ ...current, contributors: current.contributors.map((item, itemIndex) => itemIndex === index ? { ...item, userId: event.target.value, userName: options.find((entry) => entry.uid === event.target.value)?.displayName || '' } : item) }))} className="w-full rounded-xl border border-white/5 form-select bg-white/5 px-4 py-2.5 text-xs text-white/90 outline-none focus:border-orange-600 [&>option]:bg-[#0b0b0b]"><option value="">BOŞ (SEÇİLMEMİŞ)</option>{options.map((entry) => <option key={entry.uid} value={entry.uid}>{entry.displayName}</option>)}</select></div>;})}</div></div></div></div><div className="mt-4 flex shrink-0 flex-col gap-3 border-t border-white/10 bg-[#0b0b0b] pt-4 sm:flex-row sm:items-center sm:justify-between"><div className="hidden text-[10px] font-bold uppercase tracking-widest text-white/20 sm:block">Son Guncelleme: {formatDate(selectedSeries.updatedAt)}</div><div className="flex flex-1 flex-wrap items-center justify-end gap-3"><button type="button" onClick={() => setSelectedSeriesId(null)} className="rounded-2xl bg-white/5 px-6 py-4 text-[11px] font-black uppercase tracking-widest text-white/50 hover:bg-white/10 hover:text-white transition-all">İptal</button><button type="button" onClick={() => void saveSeriesEditor()} className="rounded-2xl bg-orange-600 px-10 py-4 text-[11px] font-black uppercase tracking-widest text-white shadow-xl shadow-orange-600/30 hover:bg-orange-500 hover:scale-[1.02] transition-all">Değişiklikleri Kaydet</button></div></div></div></div>}

      {confirmState && <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/75 p-3 sm:items-center sm:p-6"><button type="button" onClick={() => setConfirmState(null)} className="absolute inset-0" /><div className="relative z-10 w-full max-w-md rounded-[2rem] border border-white/10 bg-[#0b0b0b] p-5 sm:p-6"><div className="flex items-start justify-between gap-4"><div><div className="text-lg font-black uppercase italic text-white">{confirmState.title}</div><div className="mt-2 text-sm leading-6 text-white/60">{confirmState.body}</div></div><button type="button" onClick={() => setConfirmState(null)} className="rounded-full bg-white/10 p-2 text-white/70"><X size={14} /></button></div><div className="mt-6 flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setConfirmState(null)} className="rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/75">Vazgec</button><button type="button" onClick={() => { const action = confirmState.action; setConfirmState(null); void action(); }} className={cn('rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white', confirmState.tone === 'danger' ? 'bg-red-600' : 'bg-yellow-600 text-black')}>{confirmState.confirmLabel}</button></div></div></div>}
            </>
          }
        </main>
      </div>
    </div>
  );
}

const BulkMessagePanel = () => {
  const [payload, setPayload] = useState({ 
    title: '', 
    body: '', 
    kind: 'message', 
    category: 'announcement',
    targetRoles: [] as string[],
    bonusPoints: 0,
    jsCode: ''
  });
  const [sending, setSending] = useState(false);

  // Common roles in the system
  const AVAILABLE_ROLES = ['üye', 'admin', 'uploader', 'yazar', 'çevirmen', 'editör', 'dizgici', 'kıdemli', 'usta', 'büyük usta'];

  const toggleRole = (role: string) => {
    setPayload(prev => ({
      ...prev,
      targetRoles: prev.targetRoles.includes(role) 
        ? prev.targetRoles.filter(r => r !== role) 
        : [...prev.targetRoles, role]
    }));
  };

  const handleSend = async () => {
    if (!payload.title || !payload.body) {
      toast.error('Baslik ve icerik gereklidir.');
      return;
    }
    setSending(true);
    try {
      await api.sendBulkMessage(payload as any);
      toast.success('Mesaj hedeflenen kullanicilara gonderildi.');
      setPayload({ 
        title: '', 
        body: '', 
        kind: 'message', 
        category: 'announcement', 
        targetRoles: [], 
        bonusPoints: 0, 
        jsCode: '' 
      });
    } catch (err) {
      toast.error('Mesaj gonderilemedi.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6 rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
      <div>
        <h3 className="text-xl font-black uppercase italic tracking-tighter text-white">Gelişmiş Toplu Mesaj Gonder</h3>
        <p className="mt-2 text-xs text-white/40">Filtreleme, puan gönderimi ve özel JS desteğiyle toplu bildirim gönderin.</p>
      </div>

      <div className="space-y-4">
        {/* Role Targeting */}
        <div className="space-y-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-white/40 ml-1">Hedef Roller (Boş bırakılırsa herkese gider)</span>
          <div className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-black/40 p-4">
            {AVAILABLE_ROLES.map(role => (
              <button
                key={role}
                type="button"
                onClick={() => toggleRole(role)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-[9px] font-black uppercase tracking-widest transition-all",
                  payload.targetRoles.includes(role) 
                    ? "bg-orange-600 text-white" 
                    : "bg-white/5 text-white/40 hover:bg-white/10"
                )}
              >
                {role}
              </button>
            ))}
          </div>
        </div>

        <label className="block space-y-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-white/40 ml-1">Mesaj Basligi</span>
          <input 
            value={payload.title} 
            onChange={e => setPayload({...payload, title: e.target.value})}
            className="w-full rounded-2xl border border-white/10 bg-black/40 px-5 py-4 text-sm text-white outline-none focus:border-orange-600 transition-all" 
            placeholder="Duyuru Basligi..." 
          />
        </label>
        
        <div className="grid grid-cols-2 gap-4">
          <label className="block space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-white/40 ml-1">Gonderim Tipi</span>
            <select 
              value={payload.kind}
              onChange={e => setPayload({...payload, kind: e.target.value})}
              className="w-full rounded-2xl border border-white/10 bg-black/40 px-5 py-4 text-sm text-white outline-none focus:border-orange-600 transition-all"
            >
              <option value="message">Mesaj (Inbox)</option>
              <option value="notification">Sadece Bildirim</option>
            </select>
          </label>

          <label className="block space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-white/40 ml-1">Kategori</span>
            <select 
              value={payload.category}
              onChange={e => setPayload({...payload, category: e.target.value})}
              className="w-full rounded-2xl border border-white/10 bg-black/40 px-5 py-4 text-sm text-white outline-none focus:border-orange-600 transition-all"
            >
              <option value="announcement">Duyuru</option>
              <option value="update">Guncelleme</option>
              <option value="promotion">Promosyon</option>
              <option value="system">Sistem</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-white/40 ml-1">Gönderilecek Puan (Coin)</span>
            <input 
              type="number"
              value={payload.bonusPoints} 
              onChange={e => setPayload({...payload, bonusPoints: parseInt(e.target.value) || 0})}
              className="w-full rounded-2xl border border-white/10 bg-black/40 px-5 py-4 text-sm text-white outline-none focus:border-orange-600 transition-all" 
              placeholder="0" 
            />
          </label>
          <label className="block space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-white/40 ml-1">Özel JS Kodu (Gizli Çalışır)</span>
            <input 
              value={payload.jsCode} 
              onChange={e => setPayload({...payload, jsCode: e.target.value})}
              className="w-full rounded-2xl border border-white/10 bg-black/40 px-5 py-4 text-sm text-white outline-none focus:border-orange-600 transition-all" 
              placeholder="alert('test');" 
            />
          </label>
        </div>

        <label className="block space-y-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-white/40 ml-1">Mesaj Icerigi</span>
          <textarea 
            value={payload.body} 
            onChange={e => setPayload({...payload, body: e.target.value})}
            rows={6}
            className="w-full resize-none rounded-2xl border border-white/10 bg-black/40 px-5 py-4 text-sm text-white outline-none focus:border-orange-600 transition-all" 
            placeholder="Mesajinizin detaylarini buraya yazin..." 
          />
        </label>
      </div>

      <button 
        disabled={sending}
        onClick={handleSend}
        className="flex w-full items-center justify-center gap-3 rounded-2xl bg-orange-600 py-5 text-sm font-black uppercase tracking-widest text-white shadow-xl shadow-orange-600/20 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 disabled:grayscale"
      >
        <Send size={18} />
        {sending ? 'Gonderiliyor...' : (payload.targetRoles.length > 0 ? `${payload.targetRoles.length} Role Özel Gönder` : 'Tum Kullanicilara Gonder')}
      </button>
    </div>
  );
};

