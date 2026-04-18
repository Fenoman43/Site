export type UserRole = string;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  roles: UserRole[];
  bio?: string;
  createdAt: string;
  followingCount: number;
  followersCount: number;
  readSeriesCount: number;
  readChaptersCount: number;
  dailyReadingPoints?: number;
  creatorDailyPoints?: number;
  coinBalance?: number;
  tierSlug?: string;
  lastPointsSettlementAt?: string | null;
  lastUsernameChange?: string;
  isBanned?: boolean;
  banReason?: string | null;
  banActivityLog?: string[];
  commentBanUntil?: string | null;
  reviewBanUntil?: string | null;
  chatBanUntil?: string | null;
  totalBanCount?: number;
  deleteScheduledFor?: string | null;
  activeAvatarEffect?: string | null;
  activeNickEffect?: string | null;
  activeTextEffect?: string | null;
  activeProfileCover?: string | null;
  blockedUsers: string[];
  earnedBadges?: string[];
}

export interface Post {
  id: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  userRoles?: string[];
  activeAvatarEffect?: string | null;
  activeNickEffect?: string | null;
  activeTextEffect?: string | null;
  tierSlug?: string;
  content: string;
  attachmentUrl?: string | null;
  likes: number;
  dislikes: number;
  likedBy: string[];
  dislikedBy: string[];
  commentCount: number;
  createdAt: string;
}

export interface PostComment {
  id: string;
  postId: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  userRoles?: string[];
  activeAvatarEffect?: string | null;
  activeNickEffect?: string | null;
  activeTextEffect?: string | null;
  content: string;
  parentId?: string;
  replyToUserId?: string | null;
  replyToUserName?: string | null;
  likes: number;
  dislikes: number;
  likedBy: string[];
  dislikedBy: string[];
  createdAt: string;
}

export interface GlobalChatMessage {
  id: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  userRoles?: string[];
  activeAvatarEffect?: string | null;
  activeNickEffect?: string | null;
  activeTextEffect?: string | null;
  tierSlug?: string;
  isPremium?: boolean;
  content: string;
  createdAt: string;
}

export interface TeamChatChannel {
  id: string;
  name: string;
  sortOrder: number;
  isDefault?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeamChatMessage {
  id: string;
  channelId: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  userRoles?: UserRole[];
  activeAvatarEffect?: string | null;
  activeNickEffect?: string | null;
  activeTextEffect?: string | null;
  content: string;
  createdAt: string;
}

export interface StoreInventoryItem {
  id: string;
  itemId: string;
  type: NonNullable<SiteSettings['storeConfig']>['catalogItems'][number]['type'];
  title: string;
  assetUrl: string;
  effectClass?: string;
  purchasedAt: string;
  expiresAt: string | null;
  isActive: boolean;
  price?: number;
}

export type SeriesType = 'manga' | 'novel';
export type SeriesStatus = 'devam ediyor' | 'b\u0131rak\u0131ld\u0131' | 'tamamland\u0131';
export type AgeRating = 'general' | 'guided_13' | 'adult_18';
export type CopyrightType = '' | 'all_rights_reserved' | 'creative_commons';
export type ContributorRole = 'uploader' | 'yazar' | '\u00e7evirmen' | 'edit\u00f6r' | 'dizgici';

export interface SeriesContributor {
  role: ContributorRole;
  userId: string;
  userName: string;
  sharePercent: number;
}

export interface RoleDirectoryUser {
  uid: string;
  displayName: string;
  photoURL: string;
  roles: UserRole[];
}

export interface Series {
  id: string;
  title: string;
  description: string;
  type: SeriesType;
  coverURL: string;
  authorId: string;
  authorName: string;
  categoryIds: string[];
  tagIds: string[];
  categories: string[];
  hashtags: string[];
  tags: string[];
  copyrightType?: CopyrightType;
  adultContent?: boolean;
  ageRating: AgeRating;
  status: SeriesStatus;
  viewCount: number;
  readCount?: number;
  followCount: number;
  starCount: number;
  starAverage: number;
  chapterCount: number;
  createdAt: string;
  updatedAt: string;
  seoKeywords?: string[];
  seoDescription?: string;
  contributors?: SeriesContributor[];
}

export type PopularSeriesPeriod = 'day' | 'week' | 'month' | 'all';

export interface PopularSeriesEntry extends Series {
  periodReadCount: number;
}

export interface PopularSeriesPeriods {
  day: PopularSeriesEntry[];
  week: PopularSeriesEntry[];
  month: PopularSeriesEntry[];
  all: PopularSeriesEntry[];
}

export interface CategoryPanelItem {
  id: string;
  name: string;
  count: number;
}

export interface SeriesLatestUpdateItem {
  series: Series;
  latestChapter: {
    id: string;
    title: string;
    number: number;
    updatedAt: string;
  };
  previousChapters?: {
    id: string;
    title: string;
    number: number;
    updatedAt: string;
  }[];
}

export type SiteTemplatePageKey = 'home' | 'manga' | 'novel' | 'contact' | 'feed' | 'series_detail' | 'reader';

export interface LayoutStudioSection {
  id: string;
  title: string;
  blockIds: string[];
}

export interface LayoutStudioPage {
  key: SiteTemplatePageKey;
  title: string;
  description: string;
  sections: LayoutStudioSection[];
}

export interface LayoutStudioConfig {
  pages: LayoutStudioPage[];
}

export interface Comment {
  id: string;
  chapterId: string;
  seriesId: string;
  userId: string;
  userName: string;
  userPhoto: string;
  userRoles?: UserRole[];
  activeAvatarEffect?: string | null;
  activeNickEffect?: string | null;
  activeTextEffect?: string | null;
  text: string;
  parentId?: string;
  replyToUserId?: string | null;
  replyToUserName?: string | null;
  likes: number;
  dislikes: number;
  likedBy: string[];
  dislikedBy: string[];
  createdAt: string;
}

export type UserReadingStatus = 'reading' | 'completed' | 'on-hold' | 'dropped' | 'plan-to-read';

export interface Follow {
  userId: string;
  seriesId: string;
  status: UserReadingStatus;
  createdAt: string;
}

export interface ReadingHistory {
  userId: string;
  seriesId: string;
  chapterId: string;
  chapterNumber: number;
  updatedAt: string;
  finished?: boolean;
  counted?: boolean;
  durationSeconds?: number;
  maxScrollPercent?: number;
  linearScrollPercent?: number;
  activeSeconds?: number;
}

export interface Chapter {
  id: string;
  seriesId: string;
  number: number;
  title: string;
  content: string[];
  contributors?: SeriesContributor[];
  isPublished?: boolean;
  isLocked?: boolean;
  sortOrder?: number;
  scheduledPublishAt?: string | null;
  viewCount: number;
  readCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface Review {
  id?: string;
  userId: string;
  seriesId: string;
  rating: number;
  storyRating?: number;
  characterRating?: number;
  worldRating?: number;
  languageRating?: number;
  comment: string;
  userName: string;
  userPhoto: string;
  userRoles?: UserRole[];
  likes?: number;
  dislikes?: number;
  likedBy?: string[];
  dislikedBy?: string[];
  createdAt: string;
}

export interface Tag {
  id: string;
  name: string;
  type: 'category' | 'hashtag';
  slug: string;
  createdAt: string;
}

export interface SiteSettings {
  siteName: string;
  siteTitleText?: string;
  announcement: string;
  sliderSeriesIds: string[];
  maintenanceMode: boolean;
  discordUrl: string;
  instagramUrl: string;
  twitterUrl?: string;
  tiktokUrl?: string;
  youtubeUrl?: string;
  facebookUrl?: string;
  faviconURL?: string;
  logoURL?: string;
  homepageLayout?: 'grid' | 'list' | 'compact';
  adSettings?: {
    topBanner?: string;
    sidebarBanner?: string;
    bottomBanner?: string;
    enabled: boolean;
  };
  systemConfig?: {
    minMangaReadSeconds: number;
    mangaSecondsPerPage: number;
    novelWordsPerMinute: number;
    minimumScrollPercent: number;
    minimumLinearScrollPercent: number;
    duplicateReadWindowDays: number;
      readerPointsManga: number;
      readerPointsNovel: number;
      creatorPointsManga: number;
      creatorPointsNovel: number;
      chapterPublishPointsManga: number;
      chapterPublishPointsNovel: number;
      mangaShareDizgici: number;
      mangaShareCevirmen: number;
      mangaShareEditor: number;
      mangaShareUploader: number;
      novelShareCevirmen: number;
      novelShareYazar: number;
      roleCatalog?: UserRole[];
      coinPerPoints: number;
      ignoreRapidReads: boolean;
      chatAnnouncement?: string;
      chatSoundUrl?: string;
      notificationSoundUrl?: string;
      messageSoundUrl?: string;
    };
  storeConfig?: {
    weeklyPremiumPrice: number;
    weeklyPremiumPlusPrice: number;
    spotlightCommentPrice: number;
    stickerUploadEnabled: boolean;
    giftEnabled: boolean;
    badgeMissions?: Array<{
      id: string;
      title: string;
      description: string;
      missionType: 'comments' | 'chapters_read' | 'reviews' | 'series_followed' | 'daily_login' | 'manga_upload' | 'novel_upload';
      missionValue: number;
      relatedSeriesId?: string;
      badgeAssetUrl: string;
      enabled: boolean;
    }>;
    catalogItems: Array<{
      id: string;
      type: 'sticker' | 'gif' | 'emoji_pack' | 'static_profile_bg' | 'animated_profile_bg' | 'avatar_frame' | 'nick_effect' | 'text_color' | 'badge' | 'premium' | 'premium_plus';
      title: string;
      description: string;
      assetUrl: string;
      price: number;
      enabled: boolean;
      effectClass?: string;
      customCss?: string;
      durationDays?: number;
      missionType?: 'comments' | 'chapters_read' | 'reviews' | 'series_followed' | 'daily_login' | 'manga_upload' | 'novel_upload';
      missionValue?: number;
      relatedSeriesId?: string;
    }>;
  };
  themeConfig?: {
    activeTheme: 'ember' | 'ocean' | 'forest';
    themes: Array<{ key: 'ember' | 'ocean' | 'forest'; label: string; accent: string; background: string }>;
    featuredSeries?: {
      mangaIds: string[];
      novelIds: string[];
    };
    layoutStudio?: LayoutStudioConfig;
  };
  quotes?: string[];
}

export interface TierSetting {
  id: string;
  slug: string;
  label: string;
  minSeries: number;
  minChapters: number;
  sortOrder: number;
  roles: UserRole[];
}

export interface CustomPage {
  id: string;
  title: string;
  slug: string;
  location: 'header' | 'footer' | 'nav';
  contentType: 'text' | 'table';
  body: string;
  table: Array<Array<string | number>>;
  isPublished: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type ReportType = 'broken_image' | 'wrong_translation' | 'toxic_comment' | 'other';
export type ReportStatus = 'pending' | 'resolved' | 'dismissed';

export interface Report {
  id: string;
  type: ReportType;
  description: string;
  userId: string;
  userName: string;
  targetUserId?: string;
  targetUserName?: string;
  targetBody?: string;
  targetId?: string;
  targetType: 'series' | 'chapter' | 'comment' | 'review' | 'post' | 'post_comment' | 'other';
  seriesId?: string;
  chapterId?: string;
  commentId?: string;
  status: ReportStatus;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  userId?: string | null;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'unread' | 'read' | 'replied' | 'approved' | 'rejected';
  createdAt: string;
}

export type InboxKind = 'notification' | 'message';

export interface InboxItem {
  id: string;
  userId: string;
  kind: InboxKind;
  category: 'new_chapter' | 'announcement' | 'ban_update' | 'comment_reply' | 'cloudflare_limit' | string;
  title: string;
  body: string;
  linkUrl: string;
  jsCode?: string | null;
  bonusPoints?: number;
  metadata?: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
  readAt?: string | null;
}
