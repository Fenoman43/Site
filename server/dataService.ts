import { nanoid } from 'nanoid';
import { db } from './database';
import { AVATAR_EFFECT_CATALOG } from '../src/lib/cosmetics';

const parseJsonArray = <T>(value: string | null | undefined, fallback: T[] = []) => {
  if (!value) return fallback;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
};

const parseJsonObject = <T extends object>(value: string | null | undefined, fallback: T) => {
  if (!value) return fallback;
  try {
    const parsed = JSON.parse(value);
    return typeof parsed === 'object' && parsed ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
};
export const DEFAULT_SYSTEM_CONFIG = {
  minMangaReadSeconds: 40,
  mangaSecondsPerPage: 2,
  novelWordsPerMinute: 150,
  minimumScrollPercent: 60,
  minimumLinearScrollPercent: 60,
  duplicateReadWindowDays: 30,
  readerPointsManga: 1,
  readerPointsNovel: 3,
  creatorPointsManga: 0.1,
  creatorPointsNovel: 0.3,
  chapterPublishPointsManga: 1,
  chapterPublishPointsNovel: 3,
  mangaShareDizgici: 25,
  mangaShareCevirmen: 25,
  mangaShareEditor: 25,
  mangaShareUploader: 25,
  novelShareCevirmen: 50,
  novelShareYazar: 50,
  roleCatalog: ['üye', 'kıdemli', 'usta', 'büyük usta', 'uploader', 'yazar', 'çevirmen', 'editör', 'dizgici', 'admin'],
  coinPerPoints: 10,
  ignoreRapidReads: true,
};
const svgAsset = (label: string, accent: string, background = '#111111') =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675">
      <defs>
        <linearGradient id="g" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stop-color="${background}" />
          <stop offset="100%" stop-color="${accent}" />
        </linearGradient>
      </defs>
      <rect width="1200" height="675" rx="42" fill="url(#g)" />
      <rect x="42" y="42" width="1116" height="591" rx="30" fill="rgba(0,0,0,0.22)" stroke="rgba(255,255,255,0.18)" />
      <text x="50%" y="46%" text-anchor="middle" font-size="92" font-family="Arial, sans-serif" font-weight="900" fill="white">${label}</text>
      <text x="50%" y="58%" text-anchor="middle" font-size="28" font-family="Arial, sans-serif" font-weight="700" fill="rgba(255,255,255,0.82)">MANGARSIV STORE</text>
    </svg>`,
  )}`;
const avatarEffectItems = AVATAR_EFFECT_CATALOG.map((item) => ({
  id: `avatar-${item.key}`,
  type: 'avatar_effect' as const,
  title: item.title,
  description: item.description,
  assetUrl: '',
  price: item.price,
  enabled: true,
  effectClass: item.key,
  durationDays: 30,
  customCss: '',
}));
const generateNickKeys = (prefix: string, count: number) => Array.from({ length: count }).map((_, i) => `${prefix}${i + 1}`);

const ALLOWED_NICK_EFFECT_KEYS = [
  // Maviler
  'ice1',   // Buz Mavisi
  'neon2',  // Neon Mavi
  // Yeşiller
  'elem1',  // Orman Yeşili
  'neon1',  // Neon Yeşil
  // Kırmızılar & Pembeder
  'elem3',  // Ateş Kırmızısı
  'rose2',  // Magenta / Gül
  // Altınlar & Turuncular
  'gold1',  // Klasik Altın
  'ember1', // Kor Alevi
  // Morlar
  'shadow1', // Lavanta / Gölge
  'merlin4', // Derin Mor
  // Gümüş & Griler
  'silver1', // Parlak Gümüş
  'silver6', // Metalik Gri
];
const nickEffectItems = ALLOWED_NICK_EFFECT_KEYS.map((key, index) => ({
  id: `nick-${key}`,
  type: 'nick_effect' as const,
  title: key.toUpperCase(),
  description: 'Nick gorunumu efekti.',
  assetUrl: '',
  price: 60 + index,
  enabled: true,
  effectClass: key,
  durationDays: 30,
  customCss: '',
}));
const textEffectItems = [
  ['textfx-7dcfff',  'Açık Mavi'],
  ['textfx-89b4fa',  'Doygun Mavi'],
  ['textfx-34d399',  'Zümrüt Yeşili'],
  ['textfx-f472b6',  'Gül Pembe'],
  ['textfx-bb9af7',  'Lavanta Moru'],
  ['textfx-fcd34d',  'Sıcak Altın'],
  ['textfx-fb923c',  'Mandalina Turuncu'],
  ['textfx-d1d5db',  'Gümüş Gri'],
  ['textfx-94a3b8',  'Koyu Slate'],
].map(([key, title], index) => ({
  id: `text-${key}`,
  type: 'text_effect' as const,
  title,
  description: 'Yorum ve kısa metinlerde kullanılan yazı stili.',
  assetUrl: '',
  price: 40 + index * 5,
  enabled: true,
  effectClass: key,
  durationDays: 30,
  customCss: '',
}));
const seededCatalogItems = [
  ...avatarEffectItems,
  ...nickEffectItems,
  ...textEffectItems,
  {
    id: 'cover-sakura-fall',
    type: 'profile_cover_gif' as const,
    title: 'Sakura Fall (GIF)',
    description: 'Profilinde suzulerek dusen kiraz cicekleri.',
    assetUrl: svgAsset('SAKURA', '#f472b6', '#4a044e'),
    price: 350,
    enabled: true,
    effectClass: '',
    durationDays: 30,
    customCss: '',
  },
  {
    id: 'cover-cyber-tokyo',
    type: 'profile_cover_gif' as const,
    title: 'Cyber Tokyo (GIF)',
    description: 'Yagmurlu siberpunk sehir isiklari animasyonu.',
    assetUrl: svgAsset('CYBER', '#0ea5e9', '#082f49'),
    price: 400,
    enabled: true,
    effectClass: '',
    durationDays: 30,
    customCss: '',
  },
  {
    id: 'cover-dark-fantasy',
    type: 'profile_cover' as const,
    title: 'Dark Fantasy',
    description: 'Karanlik fantezi temali zindan arkaplan kapagi.',
    assetUrl: svgAsset('FANTASY', '#7f1d1d', '#000000'),
    price: 200,
    enabled: true,
    effectClass: '',
    durationDays: 30,
    customCss: '',
  },
  {
    id: 'sticker-angry-vein',
    type: 'sticker' as const,
    title: 'Sinir Damari',
    description: 'Karakterlerin sinirlenince cikan anime damar stickeri.',
    assetUrl: svgAsset('ANGRY DAMAR', '#ef4444', '#450a0a'),
    price: 30,
    enabled: true,
    effectClass: '',
    durationDays: 30,
    customCss: '',
  },
  {
    id: 'sticker-shocked-sweat',
    type: 'sticker' as const,
    title: 'Korku Damlasi',
    description: 'Saskinlik anime ter damlasi.',
    assetUrl: svgAsset('TER DAMLASI', '#38bdf8', '#0c4a6e'),
    price: 30,
    enabled: true,
    effectClass: '',
    durationDays: 30,
    customCss: '',
  },
  {
    id: 'emoji-pack-core',
    type: 'emoji_pack' as const,
    title: 'Core Emoji Pack',
    description: 'Yorum ve mesajlarda kullanilacak temel emoji paketi.',
    assetUrl: svgAsset('EMOJI', '#eab308', '#451a03'),
    price: 30,
    enabled: true,
    effectClass: '',
    durationDays: 30,
    customCss: '',
  },
  {
    id: 'badge-comment-master',
    type: 'badge' as const,
    title: 'Yorum Ustasi',
    description: 'Gorev veya etkinlik odulu olarak verilebilecek rozet.',
    assetUrl: svgAsset('BADGE', '#8b5cf6', '#2e1065'),
    price: 0,
    enabled: true,
    effectClass: '',
    durationDays: 0,
    customCss: '',
  },
  {
    id: 'premium-core',
    type: 'premium' as const,
    title: 'Premium',
    description: 'Reklamsiz deneyim ve erken erisim avantaji.',
    assetUrl: svgAsset('PREMIUM', '#d97706', '#111827'),
    price: 100,
    enabled: true,
    effectClass: '',
    durationDays: 7,
    customCss: '',
  },
  {
    id: 'premium-plus-core',
    type: 'premium_plus' as const,
    title: 'Premium+',
    description: 'Tum premium avantajlari ve gelismis kozmetik erisimi.',
    assetUrl: svgAsset('PREMIUM+', '#7c3aed', '#111827'),
    price: 180,
    enabled: true,
    effectClass: '',
    durationDays: 7,
    customCss: '',
  },
];
export const DEFAULT_STORE_CONFIG = {
  weeklyPremiumPrice: 100,
  weeklyPremiumPlusPrice: 180,
  spotlightCommentPrice: 20,
  stickerUploadEnabled: true,
  giftEnabled: true,
  badgeMissions: [],
  catalogItems: [],
};
export const DEFAULT_THEME_CONFIG = {
  activeTheme: 'ember',
  themes: [
    { key: 'ember', label: 'Ember', accent: '#f97316', background: '#050505' },
    { key: 'ocean', label: 'Ocean', accent: '#0ea5e9', background: '#06121a' },
    { key: 'forest', label: 'Forest', accent: '#22c55e', background: '#08110b' },
  ],
  featuredSeries: {
    mangaIds: [],
    novelIds: [],
  },
};

const formatTagLabel = (value: string) => {
  const cleaned = String(value || '').replace(/^#+/, '').trim().toLocaleUpperCase('tr-TR');
  if (!cleaned) return '';
  return String(value || '').startsWith('#') ? `#${cleaned}` : cleaned;
};
const normalizeAgeRating = (value: string | null | undefined) => {
  const key = String(value || '').trim().toLocaleLowerCase('tr-TR');
  if (['adult_18', 'adult18', 'yetiskin', 'yetiskin-18', '18+', 'r', 'r+'].includes(key)) return 'adult_18';
  if (['guided_13', 'guided13', 'rehberli', 'rehberli-13', '13+', 'pg', 'pg-13'].includes(key)) return 'guided_13';
  return 'general';
};
const normalizeContributorRole = (value: string | null | undefined) => {
  const key = String(value || '').trim().toLocaleLowerCase('tr-TR');
  if (['uploader', 'yazar', 'çevirmen', 'editör', 'dizgici'].includes(key)) return key;
  return '';
};
const parseContributors = (value: string | null | undefined) =>
  parseJsonArray<any>(value, [])
    .map((item) => ({
      role: normalizeContributorRole(item?.role),
      userId: String(item?.userId || '').trim(),
      userName: String(item?.userName || '').trim(),
      sharePercent: Number(item?.sharePercent || 0),
    }))
    .filter((item) => item.role && item.userId);

const resolveTagCollections = (row: any) => {
  const categoryIds = parseJsonArray<string>(row.category_ids_json);
  const tagIds = parseJsonArray<string>(row.tag_ids_json);
  const allIds = [...new Set([...categoryIds, ...tagIds])];
  if (!allIds.length) {
    const legacyTags = parseJsonArray<string>(row.tags_json);
    return {
      categoryIds,
      tagIds,
      categories: legacyTags.filter((item) => !item.startsWith('#')).map(formatTagLabel),
      hashtags: legacyTags.filter((item) => item.startsWith('#')).map(formatTagLabel),
      tags: legacyTags.map(formatTagLabel),
    };
  }
  const placeholders = allIds.map(() => '?').join(', ');
  const tagRows = db
    .prepare(`SELECT id, name, type FROM tags WHERE id IN (${placeholders})`)
    .all(...allIds) as Array<{ id: string; name: string; type: 'category' | 'hashtag' }>;
  const tagMap = new Map(tagRows.map((item) => [item.id, item]));
  const categories = categoryIds.map((id) => tagMap.get(id)?.name).filter(Boolean).map(formatTagLabel) as string[];
  const hashtags = tagIds.map((id) => tagMap.get(id)?.name).filter(Boolean).map(formatTagLabel) as string[];
  return {
    categoryIds,
    tagIds,
    categories,
    hashtags,
    tags: [...categories, ...hashtags],
  };
};

export const nowIso = () => new Date().toISOString();
export const createId = () => nanoid(24);

export const mapUser = (row: any) => ({
  uid: row.id,
  displayName: row.display_name,
  email: row.email,
  photoURL: row.photo_url,
  bio: row.bio,
  roles: (() => {
    const baseRoles = parseJsonArray<string>(row.roles_json, ['üye']);
    const tierRow = db.prepare('SELECT roles_json FROM tier_settings WHERE slug = ? LIMIT 1').get(row.tier_slug || 'uye') as { roles_json?: string } | undefined;
    const tierRoles = parseJsonArray<string>(tierRow?.roles_json, []);
    return [...new Set([...baseRoles, ...tierRoles])];
  })(),
  isBanned: Boolean(row.is_banned),
  banReason: row.ban_reason || null,
  banActivityLog: parseJsonArray<string>(row.ban_activity_log_json),
  commentBanUntil: row.comment_ban_until,
  reviewBanUntil: row.review_ban_until,
  chatBanUntil: row.chat_ban_until,
  totalBanCount: Number(row.total_ban_count || 0),
  deleteScheduledFor: row.delete_scheduled_for || null,
  followingCount: row.following_count,
  readSeriesCount: row.read_series_count,
  readChaptersCount: row.read_chapters_count,
  dailyReadingPoints: Number(row.daily_reading_points || 0),
  creatorDailyPoints: Number(row.creator_daily_points || 0),
  coinBalance: Number(row.coin_balance || 0),
  tierSlug: row.tier_slug || 'uye',
  activeAvatarEffect: row.active_avatar_effect || null,
  activeNickEffect: row.active_nick_effect || null,
  activeTextEffect: row.active_text_effect || null,
  activeProfileCover: row.active_profile_cover || null,
  lastPointsSettlementAt: row.last_points_settlement_at || null,
  createdAt: row.created_at,
});

export const mapSeries = (row: any) => ({
  ...resolveTagCollections(row),
  id: row.id,
  title: row.title,
  description: row.description,
  type: row.type,
  coverURL: row.cover_url,
  authorId: row.author_id,
  authorName: row.author_name,
  copyrightType: row.copyright_type || '',
  adultContent: Boolean(row.adult_content),
  ageRating: normalizeAgeRating(row.age_rating),
  status: row.status,
  viewCount: row.view_count,
  readCount: row.read_count || 0,
  followCount: row.follow_count,
  starCount: row.star_count,
  starAverage: row.star_average,
  chapterCount: row.chapter_count,
  seoKeywords: parseJsonArray<string>(row.seo_keywords_json),
  seoDescription: row.seo_description,
  contributors: parseContributors(row.contributors_json),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const mapChapter = (row: any) => ({
  id: row.id,
  seriesId: row.series_id,
  number: row.number,
  title: row.title,
  content: parseJsonArray<string>(row.content_json),
  contributors: parseContributors(row.contributors_json),
  isPublished: Boolean(row.is_published),
  isLocked: Boolean(row.is_locked),
  sortOrder: Number(row.sort_order || 0),
  scheduledPublishAt: row.scheduled_publish_at || null,
  viewCount: row.view_count,
  readCount: row.read_count || 0,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const mapReview = (row: any) => ({
  userId: row.user_id,
  seriesId: row.series_id,
  rating: row.rating,
  comment: row.comment,
  userName: row.user_name || 'Misafir',
  userPhoto: row.user_photo || '',
  userRoles: parseJsonArray<string>(row.user_roles_json, ['üye']),
  createdAt: row.created_at,
});

export const mapComment = (row: any) => ({
  id: row.id,
  chapterId: row.chapter_id,
  seriesId: row.series_id,
  userId: row.user_id,
  userName: row.user_name || 'Biri',
  userPhoto: row.user_photo || '',
  userRoles: parseJsonArray<string>(row.user_roles_json, ['üye']),
  activeAvatarEffect: row.active_avatar_effect || null,
  activeNickEffect: row.active_nick_effect || null,
  activeTextEffect: row.active_text_effect || null,
  text: row.text,
  parentId: row.parent_id || undefined,
  replyToUserId: row.reply_to_user_id || null,
  replyToUserName: row.reply_to_user_name || null,
  likes: row.likes,
  dislikes: row.dislikes,
  likedBy: parseJsonArray<string>(row.liked_by_json),
  dislikedBy: parseJsonArray<string>(row.disliked_by_json),
  createdAt: row.created_at,
});

export const mapReport = (row: any) => ({
  id: row.id,
  type: row.type,
  description: row.description,
  userId: row.user_id,
  userName: row.user_name,
  targetUserId: row.target_user_id || undefined,
  targetUserName: row.target_user_name || undefined,
  targetBody: row.target_body || undefined,
  targetId: row.target_id || undefined,
  targetType: row.target_type,
  seriesId: row.series_id || undefined,
  chapterId: row.chapter_id || undefined,
  commentId: row.comment_id || undefined,
  status: row.status,
  createdAt: row.created_at,
});

export const mapTag = (row: any) => ({
  id: row.id,
  name: formatTagLabel(row.name),
  type: row.type || 'category',
  slug: row.slug || '',
  createdAt: row.created_at,
});

export const mapSettings = (row: any) => ({
  siteName: row.site_name,
  siteTitleText: row.site_title_text || row.site_name,
  announcement: row.announcement,
  sliderSeriesIds: parseJsonArray<string>(row.slider_series_ids_json),
  maintenanceMode: Boolean(row.maintenance_mode),
  discordUrl: row.discord_url,
  instagramUrl: row.instagram_url,
  twitterUrl: row.twitter_url || '',
  tiktokUrl: row.tiktok_url || '',
  youtubeUrl: row.youtube_url || '',
  facebookUrl: row.facebook_url || '',
  faviconURL: row.favicon_url || '',
  logoURL: row.logo_url,
  homepageLayout: row.homepage_layout,
  adSettings: parseJsonObject(row.ad_settings_json, { enabled: false }),
  systemConfig: parseJsonObject(row.system_config_json, DEFAULT_SYSTEM_CONFIG),
  storeConfig: (() => {
    const dbConfig = parseJsonObject(row.store_config_json, null);
    // Veritabani tamamen bossa (ilk kurulum), tohumlari oner.
    if (!dbConfig) return { ...DEFAULT_STORE_CONFIG, catalogItems: seededCatalogItems };
    
    return {
      ...DEFAULT_STORE_CONFIG,
      ...dbConfig,
      catalogItems: Array.isArray(dbConfig.catalogItems) ? dbConfig.catalogItems : [],
      badgeMissions: Array.isArray(dbConfig.badgeMissions) ? dbConfig.badgeMissions : DEFAULT_STORE_CONFIG.badgeMissions,
    };
  })(),
  themeConfig: parseJsonObject(row.theme_config_json, DEFAULT_THEME_CONFIG),
  quotes: parseJsonArray<string>(row.quotes_json),
});

export const mapCustomPage = (row: any) => ({
  id: row.id,
  title: row.title,
  slug: row.slug,
  location: row.location,
  contentType: row.content_type,
  body: row.body,
  table: parseJsonArray<Array<string | number>>(row.table_json),
  isPublished: Boolean(row.is_published),
  sortOrder: row.sort_order,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const mapInboxItem = (row: any) => ({
  id: row.id,
  userId: row.user_id,
  kind: row.kind,
  category: row.category,
  title: row.title,
  body: row.body,
  linkUrl: row.link_url,
  jsCode: row.js_code || null,
  bonusPoints: Number(row.bonus_points || 0),
  metadata: parseJsonObject<Record<string, unknown>>(row.metadata_json, {}),
  isRead: Boolean(row.is_read),
  createdAt: row.created_at,
  readAt: row.read_at || null,
});

export const createInboxItem = (payload: {
  userId: string;
  kind?: 'notification' | 'message';
  category: string;
  title: string;
  body: string;
  linkUrl?: string;
  jsCode?: string;
  bonusPoints?: number;
  metadata?: Record<string, unknown>;
  dedupeKey?: string | null;
}) => {
  const id = createId();
  db.prepare(
    `INSERT OR IGNORE INTO inbox_items (
      id, user_id, kind, category, title, body, link_url, js_code, bonus_points, metadata_json, dedupe_key, is_read, created_at, read_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, NULL)`,
  ).run(
    id,
    payload.userId,
    payload.kind || 'notification',
    payload.category,
    payload.title,
    payload.body,
    payload.linkUrl || '',
    payload.jsCode || null,
    payload.bonusPoints || 0,
    JSON.stringify(payload.metadata || {}),
    payload.dedupeKey ?? null,
    nowIso(),
  );
};

export const createSecurityLog = (payload: {
  type: string;
  ip: string;
  userId?: string;
  details: string;
  userAgent?: string;
}) => {
  const now = nowIso();
  const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();

  // Try to find a recent log of the same type and IP
  const existing = db.prepare(
    'SELECT id, count FROM security_logs WHERE type = ? AND ip = ? AND created_at > ? ORDER BY created_at DESC LIMIT 1'
  ).get(payload.type, payload.ip, fifteenMinsAgo) as { id: string; count: number } | undefined;

  if (existing) {
    db.prepare(
      'UPDATE security_logs SET count = count + 1, details = ?, updated_at = ? WHERE id = ?'
    ).run(payload.details, now, existing.id);
  } else {
    db.prepare(
      `INSERT INTO security_logs (id, type, ip, user_id, details, user_agent, count, updated_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      createId(),
      payload.type,
      payload.ip,
      payload.userId || null,
      payload.details,
      payload.userAgent || null,
      1,
      now,
      now
    );
  }
};

export const findSettingsRow = db.prepare('SELECT * FROM settings WHERE id = ?');
export const findSeriesById = db.prepare('SELECT * FROM series WHERE id = ?');
export const findChapterById = db.prepare('SELECT * FROM chapters WHERE id = ?');
export const findChapterBySeriesAndId = db.prepare('SELECT * FROM chapters WHERE series_id = ? AND id = ?');
export const findReviewBySeriesAndUser = db.prepare('SELECT * FROM reviews WHERE series_id = ? AND user_id = ?');
export const findFollowByUserAndSeries = db.prepare('SELECT * FROM follows WHERE user_id = ? AND series_id = ?');
export const findHistoryByUserAndSeries = db.prepare('SELECT * FROM history WHERE user_id = ? AND series_id = ?');
export const findUserByIdRow = db.prepare('SELECT * FROM users WHERE id = ?');
export const findCommentById = db.prepare('SELECT * FROM comments WHERE id = ?');

export const listSeriesStmt = db.prepare('SELECT * FROM series ORDER BY updated_at DESC');
export const listUsersStmt = db.prepare('SELECT * FROM users ORDER BY created_at DESC');
export const listTagsStmt = db.prepare('SELECT * FROM tags ORDER BY name ASC');
export const listReportsStmt = db.prepare(`
  SELECT r.*, u.display_name AS user_name 
  FROM reports r
  LEFT JOIN users u ON u.id = r.user_id
  ORDER BY r.created_at DESC
`);
export const listCommentsStmt = db.prepare(`
  SELECT c.*, u.display_name AS user_name, u.photo_url AS user_photo, u.roles_json AS user_roles_json, u.active_avatar_effect, u.active_nick_effect, u.active_text_effect
  FROM comments c
  LEFT JOIN users u ON u.id = c.user_id
  ORDER BY c.created_at DESC 
  LIMIT 50
`);
export const listInboxByUserStmt = db.prepare(
  'SELECT * FROM inbox_items WHERE user_id = ? ORDER BY is_read ASC, created_at DESC LIMIT ?',
);
export const listCustomPagesStmt = db.prepare('SELECT * FROM custom_pages ORDER BY location ASC, sort_order ASC, updated_at DESC');
export const listPublishedCustomPagesStmt = db.prepare('SELECT * FROM custom_pages WHERE is_published = 1 ORDER BY location ASC, sort_order ASC, updated_at DESC');
export const findCustomPageById = db.prepare('SELECT * FROM custom_pages WHERE id = ?');
export const findCustomPageBySlug = db.prepare('SELECT * FROM custom_pages WHERE slug = ?');
export const listTierSettingsStmt = db.prepare('SELECT * FROM tier_settings ORDER BY sort_order ASC, min_series ASC, min_chapters ASC');

export const incrementSeriesChapterCount = db.prepare(
  'UPDATE series SET chapter_count = chapter_count + ?, updated_at = ? WHERE id = ?',
);

export const updateUserCoins = (userId: string, amount: number) => {
  db.prepare('UPDATE users SET coin_balance = coin_balance + ? WHERE id = ?').run(amount, userId);
};

export const findContactMessageById = db.prepare('SELECT * FROM contact_messages WHERE id = ?');

export const updateSeriesStats = db.prepare(
  'UPDATE series SET view_count = ?, star_count = ?, star_average = ?, updated_at = ? WHERE id = ?',
);

export const recalcSeriesReviewStats = (seriesId: string) => {
  const row = db
    .prepare('SELECT COUNT(*) AS count, COALESCE(AVG(rating), 0) AS average FROM reviews WHERE series_id = ?')
    .get(seriesId) as { count: number; average: number };

  updateSeriesStats.run(0, row.count, Number(row.average.toFixed(2)), nowIso(), seriesId);
  db.prepare(
    'UPDATE series SET star_count = ?, star_average = ?, updated_at = ? WHERE id = ?',
  ).run(row.count, Number(row.average.toFixed(2)), nowIso(), seriesId);
};

export const syncStoreCatalogToDb = () => {
  const row = db.prepare('SELECT id, store_config_json FROM settings LIMIT 1').get() as { id: string; store_config_json: string } | undefined;
  if (!row) return;

  const storeConfig = parseJsonObject(row.store_config_json, { catalogItems: [] as any[] } as any);
  const dbCatalog = Array.isArray(storeConfig.catalogItems) ? storeConfig.catalogItems : [];

  // 1. İzin verilmeyen (eski) nick efektlerini temizle
  const cleanedCatalog = dbCatalog.filter((item: any) => {
    if (item.type !== 'nick_effect') return true;
    return ALLOWED_NICK_EFFECT_KEYS.includes(item.effectClass);
  });

  // 2. Eksik olan yeni nick efektlerini ekle
  const existingNickKeys = new Set(
    cleanedCatalog.filter((i: any) => i.type === 'nick_effect').map((i: any) => i.effectClass)
  );
  const missingNickItems = nickEffectItems.filter((i) => !existingNickKeys.has(i.effectClass));

  // 3. Eksik olan yeni text efektlerini ekle
  const existingTextKeys = new Set(
    cleanedCatalog.filter((i: any) => i.type === 'text_effect').map((i: any) => i.effectClass)
  );
  const missingTextItems = textEffectItems.filter((i) => !existingTextKeys.has(i.effectClass));

  // Eğer değişiklik varsa güncelle
  if (missingNickItems.length > 0 || missingTextItems.length > 0 || cleanedCatalog.length !== dbCatalog.length) {
    const newCatalog = [...cleanedCatalog, ...missingNickItems, ...missingTextItems];
    const newStoreConfig = { ...storeConfig, catalogItems: newCatalog };
    
    db.prepare('UPDATE settings SET store_config_json = ? WHERE id = ?').run(
      JSON.stringify(newStoreConfig),
      row.id
    );
    console.log(`[StoreSync] Optimized catalog: Added ${missingNickItems.length} nick, ${missingTextItems.length} text effects. Removed ${dbCatalog.length - cleanedCatalog.length} old effects.`);
  }
};

