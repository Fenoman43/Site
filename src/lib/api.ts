import type {
  Chapter,
  Comment,
  ContactMessage,
  Follow,
  InboxItem,
  ReadingHistory,
  Report,
  Review,
  SeriesLatestUpdateItem,
  Series,
  PopularSeriesPeriods,
  StoreInventoryItem,
  CustomPage,
  SiteSettings,
  Tag,
  Post,
  PostComment,
  TierSetting,
  TeamChatChannel,
  TeamChatMessage,
  UserProfile,
  RoleDirectoryUser,
} from '../types';
import { getApiUrl } from './r2Client';

type JsonOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
};

export class ApiError extends Error {
  status: number;
  payload: any;

  constructor(message: string, status: number, payload: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

async function request<T>(path: string, options: JsonOptions = {}): Promise<T> {
  const response = await fetch(getApiUrl(path), {
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (!response.ok) {
    let payload: any = null;
    try {
      payload = await response.json();
    } catch {
      payload = await response.text().catch(() => response.statusText);
    }
    const message =
      typeof payload === 'string' ? payload : String(payload?.error || payload?.message || response.statusText || 'Request failed');
    throw new ApiError(message || `Request failed (${response.status})`, response.status, payload);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const api = {
  request,
  downloadBlob: async (path: string) => {
    const response = await fetch(getApiUrl(path), { credentials: 'include' });
    if (!response.ok) {
      const payload = await response.text().catch(() => response.statusText);
      throw new Error(payload || `Request failed (${response.status})`);
    }
    return response.blob();
  },
  getSettings: () => request<{ settings: SiteSettings }>('/api/settings'),
  updateSettings: (settings: SiteSettings) => request<{ settings: SiteSettings }>('/api/settings', { method: 'PUT', body: settings }),
  getPages: () => request<{ items: CustomPage[] }>('/api/pages'),
  getPageBySlug: (slug: string) => request<{ page: CustomPage }>(`/api/pages/${encodeURIComponent(slug)}`),
  getAdminPages: () => request<{ items: CustomPage[] }>('/api/admin/pages'),
  createAdminPage: (payload: Partial<CustomPage>) => request<{ page: CustomPage }>('/api/admin/pages', { method: 'POST', body: payload }),
  updateAdminPage: (id: string, payload: Partial<CustomPage>) => request<{ page: CustomPage }>(`/api/admin/pages/${id}`, { method: 'PATCH', body: payload }),
  deleteAdminPage: (id: string) => request<void>(`/api/admin/pages/${id}`, { method: 'DELETE' }),
  getSession: () => request<{ user: UserProfile | null }>('/api/auth/me'),
  register: (payload: { email: string; password: string; displayName: string; captchaToken?: string }) =>
    request<{ user: UserProfile }>('/api/auth/register', { method: 'POST', body: payload }),
  login: (payload: { email: string; password: string; captchaToken?: string }) =>
    request<{ user: UserProfile }>('/api/auth/login', { method: 'POST', body: payload }),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ ok: boolean }>('/api/auth/change-password', { method: 'POST', body: payload }),
  getSeries: (params?: { type?: string; limit?: number; search?: string; authorId?: string; status?: string }) => {
    const search = new URLSearchParams();
    if (params?.type) search.set('type', params.type);
    if (params?.limit) search.set('limit', String(params.limit));
    if (params?.search) search.set('search', params.search);
    if (params?.authorId) search.set('authorId', params.authorId);
    if (params?.status) search.set('status', params.status);
    return request<{ items: Series[] }>(`/api/series${search.toString() ? `?${search.toString()}` : ''}`);
  },
  getPopularSeriesPeriods: (type: 'manga' | 'novel', limit = 10) =>
    request<{ periods: PopularSeriesPeriods }>(`/api/popular-series-periods?type=${encodeURIComponent(type)}&limit=${limit}`),
  getSeriesLatestUpdates: (type: 'manga' | 'novel', limit = 8) =>
    request<{ items: SeriesLatestUpdateItem[] }>(`/api/series-latest-updates?type=${encodeURIComponent(type)}&limit=${limit}`),
  getSeriesDetail: (id: string) => request<{ series: Series; chapters: Chapter[]; reviews: Review[] }>(`/api/series/${id}`),
  createSeries: (payload: Partial<Series>) => request<{ series: Series }>('/api/series', { method: 'POST', body: payload }),
  updateSeries: (id: string, payload: Partial<Series>) => request<{ series: Series }>(`/api/series/${id}`, { method: 'PUT', body: payload }),
  deleteSeries: (id: string) => request<void>(`/api/series/${id}`, { method: 'DELETE' }),
  getChapters: (seriesId: string, options?: { manage?: boolean }) =>
    request<{ items: Chapter[] }>(`/api/series/${seriesId}/chapters${options?.manage ? '?manage=true' : ''}`),
  createChapter: (seriesId: string, payload: Partial<Chapter>) =>
    request<{ chapter: Chapter }>(`/api/series/${seriesId}/chapters`, { method: 'POST', body: payload }),
  updateChapter: (seriesId: string, chapterId: string, payload: Partial<Chapter>) =>
    request<{ chapter: Chapter }>(`/api/series/${seriesId}/chapters/${chapterId}`, { method: 'PUT', body: payload }),
  deleteChapter: (seriesId: string, chapterId: string) => request<void>(`/api/series/${seriesId}/chapters/${chapterId}`, { method: 'DELETE' }),
  reorderChapters: (seriesId: string, chapterIds: string[]) =>
    request<{ items: Chapter[] }>(`/api/series/${seriesId}/chapters/reorder`, { method: 'POST', body: { chapterIds } }),
  exportNovel: (seriesId: string, format: 'txt' | 'docx' | 'epub' = 'txt') => api.downloadBlob(`/api/series/${seriesId}/export-novel?format=${format}`),
  getTags: () => request<{ items: Tag[] }>('/api/tags'),
  createTag: (name: string, type: Tag['type'] = 'category') => request<{ tag: Tag }>('/api/tags', { method: 'POST', body: { name, type } }),
  deleteTag: (id: string) => request<void>(`/api/tags/${id}`, { method: 'DELETE' }),
  getComments: (chapterId: string) => request<{ items: Comment[] }>(`/api/comments?chapterId=${encodeURIComponent(chapterId)}`),
  createComment: (payload: Partial<Comment>) => request<{ comment: Comment }>('/api/comments', { method: 'POST', body: payload }),
  voteComment: (id: string, mode: 'like' | 'dislike') =>
    request<{ comment: Comment }>(`/api/comments/${id}/vote`, { method: 'POST', body: { mode } }),
  deleteComment: (id: string) => request<void>(`/api/comments/${id}`, { method: 'DELETE' }),
  createReport: (payload: Partial<Report>) => request<{ report: Report }>('/api/reports', { method: 'POST', body: payload }),
  submitContact: (payload: Omit<ContactMessage, 'id' | 'status' | 'createdAt'>) =>
    request<{ ok: boolean }>('/api/contact', { method: 'POST', body: payload }),
  followSeries: (seriesId: string, status: string) =>
    request<{ ok: boolean; status: string }>(`/api/series/${seriesId}/follow`, { method: 'POST', body: { status } }),
  unfollowSeries: (seriesId: string) => request<void>(`/api/series/${seriesId}/follow`, { method: 'DELETE' }),
  getMyFollows: () => request<{ items: Follow[] }>('/api/me/follows'),
  getMyHistory: () => request<{ items: ReadingHistory[] }>('/api/me/history'),
  getInbox: (params?: { kind?: 'notification' | 'message'; limit?: number }) => {
    const search = new URLSearchParams();
    if (params?.kind) search.set('kind', params.kind);
    if (params?.limit) search.set('limit', String(params.limit));
    return request<{ items: InboxItem[]; unreadCount: number }>(`/api/me/inbox${search.toString() ? `?${search.toString()}` : ''}`);
  },
  markInboxRead: (id: string) => request<{ ok: boolean }>(`/api/me/inbox/${id}/read`, { method: 'POST' }),
  markInboxReadAll: (kind?: 'notification' | 'message') =>
    request<{ ok: boolean }>('/api/me/inbox/read-all', { method: 'POST', body: kind ? { kind } : {} }),
  saveHistory: (payload: Partial<ReadingHistory>) =>
    request<{ ok: boolean; counted: boolean; reason?: string }>('/api/history', { method: 'POST', body: payload }),
  saveReview: (seriesId: string, payload: { rating: number; storyRating: number; characterRating: number; worldRating: number; languageRating: number; comment: string }) =>
    request<{ review: Review; starCount: number; starAverage: number }>(`/api/series/${seriesId}/reviews`, { method: 'POST', body: payload }),
  voteReview: (seriesId: string, reviewId: string, mode: 'like' | 'dislike') =>
    request<{ review: Review }>(`/api/series/${seriesId}/reviews/${reviewId}/vote`, { method: 'POST', body: { mode } }),
  deleteReview: (seriesId: string, reviewId: string) => request<void>(`/api/series/${seriesId}/reviews/${reviewId}`, { method: 'DELETE' }),
  getMe: () => request<{ user: UserProfile }>('/api/users/me'),
  getPublicProfile: (uid: string) => request<{ user: UserProfile }>(`/api/users/${uid}/public-profile`),
  getRoleDirectory: () => request<{ items: RoleDirectoryUser[] }>('/api/users/role-directory'),
  getMyStoreItems: () => request<{ items: StoreInventoryItem[] }>('/api/me/store-items'),
  purchaseStoreItem: (itemId: string, durationPackage?: 'weekly' | 'monthly' | '3month' | 'yearly') => 
    request<{ ok: boolean; user: UserProfile }>('/api/store/purchase', { method: 'POST', body: { itemId, durationPackage } }),
  activateStoreItem: (inventoryId: string) => request<{ ok: boolean; user: UserProfile }>('/api/store/activate', { method: 'POST', body: { inventoryId } }),
  deactivateStoreItem: (inventoryId: string) => request<{ ok: boolean; user: UserProfile }>('/api/store/deactivate', { method: 'POST', body: { inventoryId } }),
  deleteStoreItem: (inventoryId: string) => request<{ ok: boolean }>(`/api/me/store-items/${inventoryId}`, { method: 'DELETE' }),
  updateMe: (payload: Partial<UserProfile>) => request<{ user: UserProfile }>('/api/users/me', { method: 'PATCH', body: payload }),
  getAdminUsers: () => request<{ items: UserProfile[] }>('/api/admin/users'),
  updateAdminUser: (id: string, payload: Partial<UserProfile>) =>
    request<{ user: UserProfile }>(`/api/admin/users/${id}`, { method: 'PATCH', body: payload }),
  getAdminReports: () => request<{ items: Report[] }>('/api/admin/reports'),
  updateAdminReport: (id: string, status: string) =>
    request<{ report: Report }>(`/api/admin/reports/${id}`, { method: 'PATCH', body: { status } }),
  getAdminComments: () => request<{ items: Comment[] }>('/api/admin/comments'),
  getAdminDashboard: () => request<{ stats: any }>('/api/admin/dashboard'),
  getAdminTierSettings: () => request<{ items: TierSetting[] }>('/api/admin/tier-settings'),
  getAdminContactMessages: () => request<{ items: ContactMessage[] }>('/api/admin/contact-messages'),
  deleteAdminContactMessage: (id: string) => request<void>(`/api/admin/contact-messages/${id}`, { method: 'DELETE' }),
  processContactMessage: (id: string, data: { status: string; bonusPoints?: number; replyMessage?: string; jsCode?: string }) => request<void>(`/api/admin/contact-messages/${id}/process`, { method: 'POST', body: data }),
  sendBulkMessage: (payload: { title: string; body: string; kind: string; category: string }) => request<{ success: boolean }>('/api/admin/bulk-message', { method: 'POST', body: payload }),
  updateAdminTierSettings: (items: TierSetting[]) => request<{ items: TierSetting[] }>('/api/admin/tier-settings', { method: 'PUT', body: { items } }),
  getAdminSecurityLogs: () => request<{ items: any[] }>('/api/admin/security-logs'),
  getAdminBannedIps: () => request<{ items: any[] }>('/api/admin/banned-ips'),
  deleteAdminBannedIp: (ip: string) => request<void>(`/api/admin/banned-ips/${encodeURIComponent(ip)}`, { method: 'DELETE' }),
  getAdminLoginAttempts: () => request<{ items: any[] }>('/api/admin/login-attempts'),
  deleteAdminLoginAttempts: (ip?: string) => request<void>('/api/admin/login-attempts', { method: 'DELETE', body: { ip } }),
  getTeamChatChannels: () => request<{ items: TeamChatChannel[] }>('/api/team-chat/channels'),
  createTeamChatChannel: (name: string) => request<{ channel: TeamChatChannel }>('/api/team-chat/channels', { method: 'POST', body: { name } }),
  updateTeamChatChannel: (id: string, name: string) => request<{ channel: TeamChatChannel }>(`/api/team-chat/channels/${id}`, { method: 'PATCH', body: { name } }),
  deleteTeamChatChannel: (id: string) => request<void>(`/api/team-chat/channels/${id}`, { method: 'DELETE' }),
  getTeamChatMessages: (channelId: string) => request<{ items: TeamChatMessage[] }>(`/api/team-chat/channels/${channelId}/messages`),
  createTeamChatMessage: (channelId: string, content: string) =>
    request<{ message: TeamChatMessage }>(`/api/team-chat/channels/${channelId}/messages`, { method: 'POST', body: { content } }),
  deleteTeamChatMessage: (channelId: string, messageId: string) =>
    request<void>(`/api/team-chat/channels/${channelId}/messages/${messageId}`, { method: 'DELETE' }),

  // Social & Profiles
  followUser: (id: string) => request<{ success: boolean }>(`/api/users/follow/${id}`, { method: 'POST' }),
  unfollowUser: (id: string) => request<{ success: boolean }>(`/api/users/follow/${id}`, { method: 'DELETE' }),
  blockUser: (id: string) => request<{ success: boolean; blockedUsers: string[] }>(`/api/users/block/${id}`, { method: 'POST' }),
  unblockUser: (id: string) => request<{ success: boolean; blockedUsers: string[] }>(`/api/users/block/${id}`, { method: 'DELETE' }),
  sendGift: (recipientId: string, itemId: string, itemType: string, cost: number) => 
    request<{ success: boolean }>('/api/store/gift', { method: 'POST', body: { recipientId, itemId, itemType, cost } }),
  getFeed: (filter: 'all' | 'following' | 'user' = 'all', targetUserId?: string) => 
    request<{ posts: Post[] }>(`/api/feed?filter=${filter}${targetUserId ? `&userId=${targetUserId}` : ''}`),
  createPost: (content: string, attachmentUrl?: string) => request<{ success: boolean; postId: string }>('/api/posts', { method: 'POST', body: { content, attachmentUrl } }),
  votePost: (id: string, mode: 'like' | 'dislike') => request<{ post: Post }>(`/api/posts/${id}/vote`, { method: 'POST', body: { mode } }),
  deletePost: (id: string) => request<void>(`/api/posts/${id}`, { method: 'DELETE' }),
  getPostComments: (postId: string) => request<{ items: PostComment[] }>(`/api/posts/${postId}/comments`),
  createPostComment: (postId: string, payload: Partial<PostComment>) => request<{ comment: PostComment }>(`/api/posts/${postId}/comments`, { method: 'POST', body: payload }),
  votePostComment: (id: string, mode: 'like' | 'dislike') => request<{ comment: PostComment }>(`/api/post-comments/${id}/vote`, { method: 'POST', body: { mode } }),
  deletePostComment: (id: string) => request<void>(`/api/post-comments/${id}`, { method: 'DELETE' }),
  getUserInventory: (uid: string) => request<{ items: StoreInventoryItem[] }>(`/api/users/${uid}/inventory`),
};
