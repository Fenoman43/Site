import { Router } from 'express';
import JSZip from 'jszip';
import { db } from './database';
import {
  requireAdmin,
  requireAnyRole,
  requireCommentAccess,
  requireReviewAccess,
  requireUser,
  type SessionUser,
  updateOwnProfile,
  getRequestIp,
  createSessionToken,
  findUserByEmail,
  findUserById,
  requireChatAccess,
  hashPassword,
  setSessionCookie,
  verifyPassword,
  loginAttempts,
} from './auth';
import {
  createInboxItem,
  createId,
  createSecurityLog,
  findChapterById,
  findChapterBySeriesAndId,
  findCommentById,
  findFollowByUserAndSeries,
  findHistoryByUserAndSeries,
  findReviewBySeriesAndUser,
  findSeriesById,
  findSettingsRow,
  findCustomPageById,
  findCustomPageBySlug,
  listInboxByUserStmt,
  listCommentsStmt,
  listCustomPagesStmt,
  listPublishedCustomPagesStmt,
  listReportsStmt,
  listSeriesStmt,
  listTagsStmt,
  listTierSettingsStmt,
  listUsersStmt,
  mapChapter,
  mapComment,
  mapCustomPage,
  mapInboxItem,
  mapReport,
  mapSeries,
  mapSettings,
  mapTag,
  mapUser,
  nowIso,
  DEFAULT_SYSTEM_CONFIG,
  DEFAULT_STORE_CONFIG,
  DEFAULT_THEME_CONFIG,
} from './dataService';

const router = Router();

const parseBodyArray = (value: unknown) => (Array.isArray(value) ? value : []);
const parseStringArray = (value: string | null | undefined) => {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
};
const mapContactMessage = (row: any) => ({
  id: row.id,
  userId: row.user_id || null,
  name: row.name,
  email: row.email,
  subject: row.subject,
  message: row.message,
  status: row.status,
  createdAt: row.created_at,
});
const normalizeRoleCatalog = (value: unknown) => {
  const defaults = [...new Set((DEFAULT_SYSTEM_CONFIG.roleCatalog || []).map(String))];
  const next = [...new Set(parseBodyArray(value).map((item) => String(item || '').trim()).filter(Boolean))];
  const merged = next.length ? next : defaults;
  if (!merged.includes('üye')) merged.unshift('üye');
  if (!merged.includes('admin')) merged.push('admin');
  return [...new Set(merged)];
};
const getSessionUser = (req: any) => req.user as SessionUser | undefined;
const json = (value: unknown) => JSON.stringify(value);
const DAY_MS = 86400000;
const TURKEY_UTC_OFFSET_MS = 3 * 60 * 60 * 1000;
const parseStoreConfig = () => mapSettings(findSettingsRow.get('global')).storeConfig || DEFAULT_STORE_CONFIG;
const contactAttemptWindowMs = 10 * 60 * 1000;
const contactAttemptLimit = 5;
const contactAttempts = new Map<string, { count: number; startAt: number }>();
const normalizeAgeRating = (value: string | null | undefined) => {
  const key = String(value || '').trim().toLocaleLowerCase('tr-TR');
  if (['adult_18', 'adult18', 'yetiskin', 'yetiskin-18', '18+', 'r', 'r+'].includes(key)) return 'adult_18';
  if (['guided_13', 'guided13', 'rehberli', 'rehberli-13', '13+', 'pg', 'pg-13'].includes(key)) return 'guided_13';
  return 'general';
};
const slugifyTag = (value: string) =>
  value
    .normalize('NFC')
    .replace(/^#+/, '')
    .toLocaleLowerCase('tr-TR')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
const formatTagName = (value: string, type: 'category' | 'hashtag') => {
  const cleaned = value.replace(/^#+/, '').trim().toLocaleUpperCase('tr-TR');
  return type === 'hashtag' ? `#${cleaned}` : cleaned;
};
const parseJsonIds = (value: string | null | undefined) => {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
};
const getPeriodWindowStartIso = (period: 'day' | 'week' | 'month') => {
  if (period === 'day') {
    const shiftedNow = new Date(Date.now() + TURKEY_UTC_OFFSET_MS);
    shiftedNow.setUTCHours(0, 0, 0, 0);
    return new Date(shiftedNow.getTime() - TURKEY_UTC_OFFSET_MS).toISOString();
  }

  const rollingWindowDays = period === 'week' ? 7 : 30;
  return new Date(Date.now() - (rollingWindowDays - 1) * DAY_MS).toISOString();
};
const listPopularSeriesForPeriod = (type: 'manga' | 'novel', period: 'day' | 'week' | 'month' | 'all', limit: number) => {
  if (period === 'all') {
    return db
      .prepare(
        `SELECT *
         FROM series
         WHERE type = ?
         ORDER BY read_count DESC, follow_count DESC, star_average DESC, updated_at DESC
         LIMIT ?`,
      )
      .all(type, limit)
      .map((row: any) => ({
        ...mapSeries(row),
        periodReadCount: Number(row.read_count || 0),
      }));
  }

  const startIso = getPeriodWindowStartIso(period);
  return db
    .prepare(
      `SELECT s.*, COUNT(cr.id) AS period_read_count
       FROM series s
       LEFT JOIN chapter_reads cr
         ON cr.series_id = s.id
        AND cr.counted_at >= ?
       WHERE s.type = ?
       GROUP BY s.id
       HAVING COUNT(cr.id) > 0
       ORDER BY period_read_count DESC, s.follow_count DESC, s.star_average DESC, s.updated_at DESC
       LIMIT ?`,
    )
    .all(startIso, type, limit)
    .map((row: any) => ({
      ...mapSeries(row),
      periodReadCount: Number(row.period_read_count || 0),
    }));
};
const resolveSeriesTagPayload = (payload: any, fallback?: any) => {
  const categoryIds = [...new Set(parseBodyArray(payload?.categoryIds ?? parseJsonIds(fallback?.category_ids_json)).map(String).filter(Boolean))].slice(0, 4);
  const tagIds = [...new Set(parseBodyArray(payload?.tagIds ?? parseJsonIds(fallback?.tag_ids_json)).map(String).filter(Boolean))].map(String).filter(Boolean);
  const tagRows = [...categoryIds, ...tagIds].length
    ? (db
        .prepare(`SELECT id, name, type FROM tags WHERE id IN (${[...categoryIds, ...tagIds].map(() => '?').join(', ')})`)
        .all(...[...categoryIds, ...tagIds]) as Array<{ id: string; name: string; type: 'category' | 'hashtag' }>)
    : [];
  const tagMap = new Map(tagRows.map((row) => [row.id, row]));
  if (categoryIds.some((id) => tagMap.get(id)?.type !== 'category')) {
    throw new Error('Secilen kategoriler gecersiz.');
  }
  if (tagIds.some((id) => tagMap.get(id)?.type !== 'hashtag')) {
    throw new Error('Secilen etiketler gecersiz.');
  }
  return {
    categoryIds,
    tagIds,
    tags: [...categoryIds.map((id) => tagMap.get(id)?.name).filter(Boolean), ...tagIds.map((id) => tagMap.get(id)?.name).filter(Boolean)],
  };
};
const canManageSeries = (user: SessionUser, seriesRow: any) =>
  user.roles.includes('admin') ||
  seriesRow.author_id === user.uid ||
  (seriesRow.type === 'manga' && user.roles.includes('uploader')) ||
  (seriesRow.type === 'novel' && user.roles.includes('yazar'));
const getAllowedContributorRoles = (seriesType: string) =>
  seriesType === 'novel' ? (['çevirmen', 'yazar'] as const) : (['dizgici', 'çevirmen', 'editör', 'uploader'] as const);
const getDefaultContributorShares = (seriesType: string) =>
  (() => {
    const systemConfig = getSystemConfig();
    return seriesType === 'novel'
      ? { çevirmen: Number(systemConfig.novelShareCevirmen || 50), yazar: Number(systemConfig.novelShareYazar || 50) }
      : {
          dizgici: Number(systemConfig.mangaShareDizgici || 25),
          çevirmen: Number(systemConfig.mangaShareCevirmen || 25),
          editör: Number(systemConfig.mangaShareEditor || 25),
          uploader: Number(systemConfig.mangaShareUploader || 25),
        };
  })();
const normalizeContributorRole = (value: unknown) => {
  const key = String(value || '').trim().toLocaleLowerCase('tr-TR');
  if (['uploader', 'yazar', 'çevirmen', 'editör', 'dizgici'].includes(key)) return key;
  return '';
};
const parseSeriesContributors = (value: string | null | undefined) => {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed)
      ? parsed
          .map((item) => ({
            role: normalizeContributorRole(item?.role),
            userId: String(item?.userId || '').trim(),
            userName: String(item?.userName || '').trim(),
            sharePercent: Number(item?.sharePercent || 0),
          }))
          .filter((item) => item.role && item.userId)
      : [];
  } catch {
    return [];
  }
};
const normalizeSeriesContributors = (
  seriesType: string,
  payload: unknown,
  currentUser?: SessionUser,
  fallback?: any,
  options?: { requireAllRoles?: boolean; enforceTotalShare?: boolean },
) => {
  const allowedRoles = getAllowedContributorRoles(seriesType);
  const defaults = getDefaultContributorShares(seriesType);
  const source = Array.isArray(payload) ? payload : fallback ? parseSeriesContributors(fallback.contributors_json) : [];
  const next = allowedRoles.map((role) => {
    const existing = source.find((item: any) => normalizeContributorRole(item?.role) === role);
    const userId = String(existing?.userId || '').trim() || (currentUser && currentUser.roles.includes(role as any) ? currentUser.uid : '');
    const userName = String(existing?.userName || '').trim() || (userId && currentUser?.uid === userId ? currentUser.displayName : '');
    return {
      role,
      userId,
      userName,
      sharePercent: Number(existing?.sharePercent ?? defaults[role] ?? 0),
    };
  });

  if (options?.requireAllRoles && next.some((item) => !item.userId)) {
    throw new Error('Tum roller icin bir kullanici secmelisin.');
  }
  const filtered = next.filter((item) => item.userId);
  const total = filtered.reduce((sum, item) => sum + item.sharePercent, 0);
  if (!filtered.length) throw new Error('En az bir rol sahibi secmelisin.');
  if ((options?.enforceTotalShare ?? true) && Math.round(total * 100) !== 10000) throw new Error('Rol paylari toplamda %100 olmalidir.');

  const userIds = [...new Set(filtered.map((item) => item.userId))];
  const knownUsers = userIds.length
    ? (db
        .prepare(`SELECT id, display_name, roles_json FROM users WHERE id IN (${userIds.map(() => '?').join(', ')})`)
        .all(...userIds) as Array<{ id: string; display_name: string; roles_json: string }>)
    : [];
  const userMap = new Map(knownUsers.map((item) => [item.id, item]));
  for (const contributor of filtered) {
    const row = userMap.get(contributor.userId);
    if (!row) throw new Error('Secilen rol sahibi bulunamadi.');
    const roles = parseStringArray(row.roles_json);
    if (!roles.includes(contributor.role)) {
      throw new Error(`${contributor.role} rolune sahip olmayan kullanici secildi.`);
    }
    contributor.userName = row.display_name;
  }

  return filtered;
};
const rewardSeriesContributors = (seriesRow: any, points: number, chapterRow?: any) => {
  const contributors = chapterRow ? parseSeriesContributors(chapterRow.contributors_json) : parseSeriesContributors(seriesRow.contributors_json);
  if (points <= 0) return;
  const updateStmt = db.prepare('UPDATE users SET creator_daily_points = creator_daily_points + ?, updated_at = ? WHERE id = ?');
  if (!contributors.length) {
    updateStmt.run(points, nowIso(), seriesRow.author_id);
    return;
  }
  for (const contributor of contributors) {
    const sharePoints = (points * Number(contributor.sharePercent || 0)) / 100;
    if (sharePoints > 0) updateStmt.run(sharePoints, nowIso(), contributor.userId);
  }
};
const getPublishedChapterCount = (seriesId: string) =>
  Number(
    (
      db.prepare('SELECT COUNT(*) AS count FROM chapters WHERE series_id = ? AND is_published = 1').get(seriesId) as {
        count: number;
      }
    ).count || 0,
  );
const syncSeriesChapterCount = (seriesId: string) => {
  db.prepare('UPDATE series SET chapter_count = ?, updated_at = ? WHERE id = ?').run(getPublishedChapterCount(seriesId), nowIso(), seriesId);
};
const syncSeriesReadCount = (seriesId: string) => {
  db.prepare('UPDATE series SET read_count = COALESCE((SELECT SUM(read_count) FROM chapters WHERE series_id = ?), 0), updated_at = ? WHERE id = ?').run(seriesId, nowIso(), seriesId);
};
const clearExpiredUserCosmetics = (userId: string) => {
  const now = nowIso();
  let expired = db.prepare('SELECT * FROM user_store_items WHERE user_id = ? AND expires_at IS NOT NULL AND expires_at <= ? AND is_active = 1').all(userId, now) as any[];
  
  // Extra: Disable profile_cover_gif if premium expired
  const activeGifCover = db.prepare("SELECT * FROM user_store_items WHERE user_id = ? AND item_type = 'profile_cover_gif' AND is_active = 1").get(userId) as any;
  if (activeGifCover && !canUsePremiumGifCover(userId)) {
    expired.push(activeGifCover);
  }

  if (!expired.length) return;
  
  const expiredIds = expired.map(i => i.id);
  const placeholders = expiredIds.map(() => '?').join(', ');
  db.prepare(`UPDATE user_store_items SET is_active = 0, updated_at = ? WHERE id IN (${placeholders})`).run(now, ...expiredIds);

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!userRow) return;
  
  const updates: any = {
    active_avatar_effect: userRow.active_avatar_effect,
    active_nick_effect: userRow.active_nick_effect,
    active_text_effect: userRow.active_text_effect,
    active_profile_cover: userRow.active_profile_cover,
  };
  
  if (expired.some((item) => item.item_type === 'avatar_effect')) updates.active_avatar_effect = null;
  if (expired.some((item) => item.item_type === 'nick_effect')) updates.active_nick_effect = null;
  if (expired.some((item) => item.item_type === 'text_effect')) updates.active_text_effect = null;
  if (expired.some((item) => ['profile_cover', 'profile_cover_gif'].includes(item.item_type))) updates.active_profile_cover = null;
  db.prepare('UPDATE users SET active_avatar_effect = ?, active_nick_effect = ?, active_text_effect = ?, active_profile_cover = ?, updated_at = ? WHERE id = ?')
    .run(updates.active_avatar_effect, updates.active_nick_effect, updates.active_text_effect, updates.active_profile_cover, now, userId);
};
const activateStoreItemForUser = (userId: string, item: any) => {
  const now = nowIso();
  const reset = {
    avatar: ['avatar_effect'],
    nick: ['nick_effect'],
    text: ['text_effect'],
    cover: ['profile_cover', 'profile_cover_gif'],
  };
  if (reset.avatar.includes(item.type)) db.prepare(`UPDATE user_store_items SET is_active = 0, updated_at = ? WHERE user_id = ? AND item_type IN ('avatar_effect')`).run(now, userId);
  if (reset.nick.includes(item.type)) db.prepare(`UPDATE user_store_items SET is_active = 0, updated_at = ? WHERE user_id = ? AND item_type IN ('nick_effect')`).run(now, userId);
  if (reset.text.includes(item.type)) db.prepare(`UPDATE user_store_items SET is_active = 0, updated_at = ? WHERE user_id = ? AND item_type IN ('text_effect')`).run(now, userId);
  if (reset.cover.includes(item.type)) db.prepare(`UPDATE user_store_items SET is_active = 0, updated_at = ? WHERE user_id = ? AND item_type IN ('profile_cover', 'profile_cover_gif')`).run(now, userId);
  if (item.type === 'avatar_effect') db.prepare('UPDATE users SET active_avatar_effect = ?, updated_at = ? WHERE id = ?').run(item.effectClass || '', now, userId);
  if (item.type === 'nick_effect') db.prepare('UPDATE users SET active_nick_effect = ?, updated_at = ? WHERE id = ?').run(item.effectClass || '', now, userId);
  if (item.type === 'text_effect') db.prepare('UPDATE users SET active_text_effect = ?, updated_at = ? WHERE id = ?').run(item.effectClass || '', now, userId);
  if (['profile_cover', 'profile_cover_gif'].includes(item.type)) db.prepare('UPDATE users SET active_profile_cover = ?, updated_at = ? WHERE id = ?').run(item.assetUrl || '', now, userId);
};
const userHasActiveStoreType = (userId: string, itemTypes: string[]) => {
  if (!itemTypes.length) return false;
  const placeholders = itemTypes.map(() => '?').join(', ');
  const row = db
    .prepare(
      `SELECT 1
       FROM user_store_items
       WHERE user_id = ?
         AND item_type IN (${placeholders})
         AND is_active = 1
         AND (expires_at IS NULL OR expires_at > ?)
       LIMIT 1`,
    )
    .get(userId, ...itemTypes, nowIso());
  return Boolean(row);
};
const canUsePremiumGifCover = (userId: string) =>
  userHasActiveStoreType(userId, ['premium', 'premium_plus']);
export const publishDueScheduledChapters = (seriesId?: string) => {
  const now = nowIso();
  const dueChapters = (
    seriesId
      ? db
          .prepare(
            'SELECT id, series_id, number, title FROM chapters WHERE series_id = ? AND is_published = 0 AND scheduled_publish_at IS NOT NULL AND scheduled_publish_at <= ? ORDER BY sort_order ASC, number ASC, created_at ASC',
          )
          .all(seriesId, now)
      : db
          .prepare(
            'SELECT id, series_id, number, title FROM chapters WHERE is_published = 0 AND scheduled_publish_at IS NOT NULL AND scheduled_publish_at <= ? ORDER BY series_id ASC, sort_order ASC, number ASC, created_at ASC',
          )
          .all(now)
  ) as Array<{ id: string; series_id: string; number: number; title: string }>;
  if (!dueChapters.length) return 0;
  const publishStmt = db.prepare('UPDATE chapters SET is_published = 1, updated_at = ?, scheduled_publish_at = NULL WHERE id = ?');
  const updatedSeriesIds = new Set<string>();
  for (const chapter of dueChapters) {
    publishStmt.run(now, chapter.id);
    updatedSeriesIds.add(chapter.series_id);
    const seriesRow = findSeriesById.get(chapter.series_id) as any;
    const publishedChapter = findChapterBySeriesAndId.get(chapter.series_id, chapter.id) as any;
    if (!seriesRow) continue;
    rewardSeriesContributors(seriesRow, getChapterPublishRewardPoints(seriesRow.type), publishedChapter);
    createInboxForUsers(getSeriesFollowerIds(chapter.series_id), {
      kind: 'notification',
      category: 'new_chapter',
      title: `${seriesRow.title} icin yeni bolum`,
      body: `Bolum ${Number(chapter.number || 1)} ${String(chapter.title || '').trim() || 'yayinlandi'}.`,
      linkUrl: `/series/${chapter.series_id}?chapter=${encodeURIComponent(chapter.id)}`,
      metadata: {
        seriesId: chapter.series_id,
        chapterId: chapter.id,
        chapterNumber: Number(chapter.number || 1),
      },
      dedupeKey: `chapter:${chapter.id}`,
    });
  }
  updatedSeriesIds.forEach((id) => syncSeriesChapterCount(id));
  return dueChapters.length;
};
const sanitizeText = (value: string) => value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const getNovelWordCount = (content: string[]) => {
  const text = sanitizeText(content.join(' '));
  return text ? text.split(/\s+/).length : 0;
};
const getMinimumReadSeconds = (seriesType: string, chapterContent: string[]) => {
  const systemConfig = getSystemConfig();
  if (seriesType === 'manga') {
    return Math.max(Number(systemConfig.minMangaReadSeconds || 40), chapterContent.length * Number(systemConfig.mangaSecondsPerPage || 2));
  }
  const wordCount = getNovelWordCount(chapterContent);
  return Math.max(Number(systemConfig.minMangaReadSeconds || 40), Math.ceil((wordCount / Math.max(1, Number(systemConfig.novelWordsPerMinute || 150))) * 60));
};
const getReaderRewardPoints = (seriesType: string) => {
  const systemConfig = getSystemConfig();
  return seriesType === 'novel' ? Number(systemConfig.readerPointsNovel || 3) : Number(systemConfig.readerPointsManga || 1);
};
const getCreatorRewardPoints = (seriesType: string) => {
  const systemConfig = getSystemConfig();
  return seriesType === 'novel' ? Number(systemConfig.creatorPointsNovel || 0.3) : Number(systemConfig.creatorPointsManga || 0.1);
};
const getChapterPublishRewardPoints = (seriesType: string) => {
  const systemConfig = getSystemConfig();
  return seriesType === 'novel'
    ? Number(systemConfig.chapterPublishPointsNovel || 3)
    : Number(systemConfig.chapterPublishPointsManga || 1);
};
const escapeXml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
const stripHtmlToText = (value: string) =>
  String(value || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|blockquote|h1|h2|h3|h4|h5|h6|tr)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]*>/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
const buildDocxBuffer = async (content: string) => {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`,
  );
  zip.folder('_rels')?.file(
    '.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`,
  );
  zip.folder('docProps')?.file(
    'core.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:title>Novel Export</dc:title>
  <dc:creator>Mangarsiv</dc:creator>
</cp:coreProperties>`,
  );
  zip.folder('docProps')?.file(
    'app.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>Mangarsiv</Application>
</Properties>`,
  );
  zip.folder('word')?.file(
    'document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${content
      .split(/\n/)
      .map((line) => `<w:p><w:r><w:t xml:space="preserve">${escapeXml(line || ' ')}</w:t></w:r></w:p>`)
      .join('')}
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>
  </w:body>
</w:document>`,
  );
  zip.folder('word')?.folder('_rels')?.file(
    'document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`,
  );
  zip.folder('word')?.file(
    'styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"></w:styles>`,
  );
  return zip.generateAsync({ type: 'nodebuffer' });
};
const buildEpubBuffer = async (title: string, author: string, chapters: Array<{ fileName: string; title: string; bodyHtml: string }>) => {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.folder('META-INF')?.file(
    'container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`,
  );
  const oebps = zip.folder('OEBPS');
  const manifest = chapters
    .map((chapter, index) => `<item id="chapter-${index + 1}" href="${chapter.fileName}" media-type="application/xhtml+xml"/>`)
    .join('');
  const spine = chapters.map((_, index) => `<itemref idref="chapter-${index + 1}"/>`).join('');
  const navPoints = chapters
    .map((chapter, index) => `<navPoint id="navPoint-${index + 1}" playOrder="${index + 1}"><navLabel><text>${escapeXml(chapter.title)}</text></navLabel><content src="${chapter.fileName}"/></navPoint>`)
    .join('');
  oebps?.file(
    'toc.ncx',
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head><meta name="dtb:uid" content="${escapeXml(title)}"/></head>
  <docTitle><text>${escapeXml(title)}</text></docTitle>
  <navMap>${navPoints}</navMap>
</ncx>`,
  );
  oebps?.file(
    'content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package version="2.0" xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookId">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>${escapeXml(title)}</dc:title>
    <dc:creator>${escapeXml(author || 'Mangarsiv')}</dc:creator>
    <dc:language>tr</dc:language>
    <dc:identifier id="BookId">${escapeXml(`mangarsiv-${title}`)}</dc:identifier>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    ${manifest}
  </manifest>
  <spine toc="ncx">${spine}</spine>
</package>`,
  );
  chapters.forEach((chapter) => {
    oebps?.file(
      chapter.fileName,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" lang="tr">
  <head>
    <title>${escapeXml(chapter.title)}</title>
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>
  </head>
  <body>${chapter.bodyHtml}</body>
</html>`,
    );
  });
  return zip.generateAsync({ type: 'nodebuffer' });
};
const recalcUserTier = (userId: string) => {
  const userRow = db.prepare('SELECT read_series_count, read_chapters_count FROM users WHERE id = ?').get(userId) as { read_series_count: number; read_chapters_count: number } | undefined;
  if (!userRow) return;
  const tierRow = db
    .prepare(
      `SELECT slug
       FROM tier_settings
       WHERE min_series <= ? AND min_chapters <= ?
       ORDER BY sort_order DESC, min_series DESC, min_chapters DESC
       LIMIT 1`,
    )
    .get(userRow.read_series_count || 0, userRow.read_chapters_count || 0) as { slug: string } | undefined;
  db.prepare('UPDATE users SET tier_slug = ?, updated_at = ? WHERE id = ?').run(tierRow?.slug || 'uye', nowIso(), userId);
};

const getSettings = () => mapSettings(findSettingsRow.get('global'));
const getSystemConfig = () => ({ ...DEFAULT_SYSTEM_CONFIG, ...getSettings().systemConfig });
const getStoreConfig = () => ({ ...DEFAULT_STORE_CONFIG, ...getSettings().storeConfig });
const getThemeConfig = () => ({ ...DEFAULT_THEME_CONFIG, ...getSettings().themeConfig });
const getAllUserIds = () => (db.prepare('SELECT id FROM users').all() as Array<{ id: string }>).map((row) => row.id);
const getAdminUserIds = () =>
  (db.prepare(`SELECT id FROM users WHERE roles_json LIKE '%admin%'`).all() as Array<{ id: string }>).map((row) => row.id);
const TEAM_ROLE_KEYS = new Set(['admin', 'uploader', 'yazar', 'çevirmen', 'editör', 'dizgici']);
const normalizeRoleKey = (value: unknown) => {
  const key = String(value || '').trim().normalize('NFC').toLocaleLowerCase('tr-TR');
  const skeleton = key
    .replace(/ã§/g, 'ç')
    .replace(/ã¼/g, 'ü')
    .replace(/ã¶/g, 'ö')
    .replace(/ã±/g, 'ı')
    .replace(/[?]/g, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/g, '');
  if (['cevirmen', 'evirmen'].includes(skeleton)) return 'çevirmen';
  if (['uye', 'ye'].includes(skeleton)) return 'üye';
  if (['editor', 'ditor'].includes(skeleton)) return 'editör';
  if (['kidemli', 'demli'].includes(skeleton)) return 'kıdemli';
  if (['buyukusta', 'uyukusta'].includes(skeleton)) return 'büyük usta';
  return key;
};
const hasTeamRole = (roles: string[] = []) => roles.some((role) => TEAM_ROLE_KEYS.has(normalizeRoleKey(role)));
const requireTeamMember = (req: any, res: any, next: any) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: 'Giris gerekli.' });
  if (!hasTeamRole(user.roles)) return res.status(403).json({ error: 'Bu alan sadece ekip uyeleri icindir.' });
  next();
};
const mapTeamChatChannel = (row: any) => ({
  id: row.id,
  name: row.name,
  sortOrder: Number(row.sort_order || 0),
  isDefault: row.id === 'team-general',
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});
const mapTeamChatMessage = (row: any) => ({
  id: row.id,
  channelId: row.channel_id,
  userId: row.user_id,
  userName: row.display_name || row.user_name || '',
  userPhoto: row.photo_url || '',
  userRoles: parseStringArray(row.roles_json),
  activeAvatarEffect: row.active_avatar_effect || null,
  activeNickEffect: row.active_nick_effect || null,
  activeTextEffect: row.active_text_effect || null,
  content: row.content,
  createdAt: row.created_at,
});
const getSeriesFollowerIds = (seriesId: string) =>
  (db.prepare('SELECT user_id FROM follows WHERE series_id = ?').all(seriesId) as Array<{ user_id: string }>).map((row) => row.user_id);
const createInboxForUsers = (
  userIds: string[],
  payload: {
    kind?: 'notification' | 'message';
    category: string;
    title: string;
    body: string;
    linkUrl?: string;
    metadata?: Record<string, unknown>;
    dedupeKey?: string | null;
  },
) => {
  const uniqueUserIds = [...new Set(userIds.filter(Boolean))];
  for (const userId of uniqueUserIds) {
    createInboxItem({
      userId,
      ...payload,
      dedupeKey: payload.dedupeKey ? `${payload.dedupeKey}:${userId}` : null,
    });
  }
};

const describeBanState = (label: string, previousValue: string | null, nextValue: string | null) => {
  if (!previousValue && nextValue) {
    return `${label} engeli ${new Date(nextValue).toLocaleString('tr-TR')} tarihine kadar uygulandi.`;
  }
  if (previousValue && !nextValue) {
    return `${label} engeli kaldirildi.`;
  }
  if (previousValue !== nextValue && nextValue) {
    return `${label} engeli ${new Date(nextValue).toLocaleString('tr-TR')} tarihine kadar guncellendi.`;
  }
  return '';
};

router.get('/settings', (_req, res) => {
  res.json({ settings: getSettings() });
});

router.get('/pages', (_req, res) => {
  res.json({ items: (listPublishedCustomPagesStmt.all() as any[]).map(mapCustomPage) });
});

router.get('/pages/:slug', (req, res) => {
  const key = String(req.params.slug || '').trim().toLowerCase();
  const row = (findCustomPageBySlug.get(key) || findCustomPageById.get(req.params.slug)) as any;
  if (!row || !row.is_published) {
    res.status(404).json({ error: 'Page not found.' });
    return;
  }
  res.json({ page: mapCustomPage(row) });
});

router.put('/settings', requireAdmin, (req, res) => {
  const input = req.body || {};
  const previousSettings = getSettings();
  const nextSystemConfig = { ...DEFAULT_SYSTEM_CONFIG, ...(input.systemConfig || {}) } as any;
  nextSystemConfig.roleCatalog = normalizeRoleCatalog(nextSystemConfig.roleCatalog);
  db.prepare(
    `UPDATE settings
     SET site_name = ?,
         site_title_text = ?,
         announcement = ?,
         slider_series_ids_json = ?,
         maintenance_mode = ?,
         discord_url = ?,
         instagram_url = ?,
         twitter_url = ?,
         tiktok_url = ?,
         youtube_url = ?,
         facebook_url = ?,
         favicon_url = ?,
         logo_url = ?,
         homepage_layout = ?,
         ad_settings_json = ?,
         system_config_json = ?,
         store_config_json = ?,
         theme_config_json = ?,
         quotes_json = ?,
         updated_at = ?
     WHERE id = 'global'`,
  ).run(
    String(input.siteName || 'Mangarsiv'),
    String(input.siteTitleText || input.siteName || 'Mangarsiv'),
    String(input.announcement || ''),
    json(parseBodyArray(input.sliderSeriesIds)),
    input.maintenanceMode ? 1 : 0,
    String(input.discordUrl || ''),
    String(input.instagramUrl || ''),
    String(input.twitterUrl || ''),
    String(input.tiktokUrl || ''),
    String(input.youtubeUrl || ''),
    String(input.facebookUrl || ''),
    String(input.faviconURL || ''),
    String(input.logoURL || ''),
    String(input.homepageLayout || 'grid'),
    json(input.adSettings || { enabled: false }),
    json(nextSystemConfig),
    json({ ...DEFAULT_STORE_CONFIG, ...(input.storeConfig || {}) }),
    json({ ...DEFAULT_THEME_CONFIG, ...(input.themeConfig || {}) }),
    json(parseBodyArray(input.quotes)),
    nowIso(),
  );

  const allowedRoles = new Set(nextSystemConfig.roleCatalog as string[]);
  const userRows = db.prepare('SELECT id, roles_json FROM users').all() as Array<{ id: string; roles_json: string }>;
  const updateUserRolesStmt = db.prepare('UPDATE users SET roles_json = ?, updated_at = ? WHERE id = ?');
  for (const row of userRows) {
    const nextRoles = parseStringArray(row.roles_json).filter((role) => allowedRoles.has(role));
    const safeRoles = nextRoles.length ? [...new Set(nextRoles)] : ['üye'];
    updateUserRolesStmt.run(json(safeRoles), nowIso(), row.id);
  }

  const tierRows = db.prepare('SELECT id, roles_json FROM tier_settings').all() as Array<{ id: string; roles_json: string }>;
  const updateTierRolesStmt = db.prepare('UPDATE tier_settings SET roles_json = ?, updated_at = ? WHERE id = ?');
  for (const row of tierRows) {
    const nextRoles = parseStringArray(row.roles_json).filter((role) => allowedRoles.has(role));
    updateTierRolesStmt.run(json([...new Set(nextRoles)]), nowIso(), row.id);
  }

  const nextAnnouncement = String(input.announcement || '').trim();
  if (nextAnnouncement && nextAnnouncement !== previousSettings.announcement.trim()) {
    createInboxForUsers(getAllUserIds(), {
      kind: 'message',
      category: 'announcement',
      title: 'Yeni duyuru yayinlandi',
      body: nextAnnouncement,
      linkUrl: '/',
      metadata: { announcement: nextAnnouncement },
      dedupeKey: `announcement:${Buffer.from(nextAnnouncement).toString('base64').slice(0, 32)}`,
    });
  }

  res.json({ settings: getSettings() });
});

router.get('/series', (req, res) => {
  publishDueScheduledChapters();
  const type = typeof req.query.type === 'string' ? req.query.type : '';
  const limit = Number(req.query.limit || 0);
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const authorId = typeof req.query.authorId === 'string' ? req.query.authorId : '';
  const status = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
  const rows = listSeriesStmt.all() as any[];

  let items = rows.map((row) => mapSeries({ ...row, chapter_count: getPublishedChapterCount(row.id) }));
  if (type) items = items.filter((item) => item.type === type);
  if (authorId) items = items.filter((item) => item.authorId === authorId);
  if (status) items = items.filter((item) => item.status.toLowerCase() === status);
  if (search) items = items.filter((item) => item.title.toLowerCase().includes(search));
  if (limit > 0) items = items.slice(0, limit);

  res.json({ items });
});

router.get('/popular-series-periods', (req, res) => {
  const type = String(req.query.type || '').trim();
  const limit = Math.max(5, Math.min(20, Number(req.query.limit || 10)));

  if (type !== 'manga' && type !== 'novel') {
    res.status(400).json({ error: 'Invalid series type.' });
    return;
  }

  res.json({
    periods: {
      day: listPopularSeriesForPeriod(type, 'day', limit),
      week: listPopularSeriesForPeriod(type, 'week', limit),
      month: listPopularSeriesForPeriod(type, 'month', limit),
      all: listPopularSeriesForPeriod(type, 'all', limit),
    },
  });
});

router.get('/chat', (req, res) => {
  const before = req.query.before ? String(req.query.before) : null;
  let query = 'SELECT * FROM global_chat';
  const params: any[] = [];
  if (before) {
    query += ' WHERE created_at < ?';
    params.push(before);
  }
  query += ' ORDER BY created_at DESC LIMIT 50';
  
  const messages = db.prepare(query).all(...params) as any[];
  res.json({
    messages: messages.reverse().map(row => ({
      id: row.id,
      userId: row.user_id,
      userName: row.user_name,
      userPhoto: row.user_photo,
      userRoles: parseStringArray(row.user_roles_json),
      activeAvatarEffect: row.active_avatar_effect,
      activeNickEffect: row.active_nick_effect,
      activeTextEffect: row.active_text_effect,
      tierSlug: row.tier_slug,
      isPremium: Boolean(row.is_premium),
      content: row.content,
      createdAt: row.created_at,
    }))
  });
});

router.post('/chat/ban', requireAdmin, (req, res) => {
  const { userId, type, days } = req.body;
  if (!userId) return res.status(400).json({ error: 'User ID required' });
  const column = type === 'chat' ? 'chat_ban_until' : type === 'comment' ? 'comment_ban_until' : 'review_ban_until';
  const until = days ? new Date(Date.now() + days * 86400000).toISOString() : null;
  
  const banTypeLabel = type === 'chat' ? 'Sohbet' : type === 'comment' ? 'Yorum' : 'Inceleme';

  if (until) {
    db.prepare(`UPDATE users SET ${column} = ?, total_ban_count = total_ban_count + 1 WHERE id = ?`).run(until, userId);
    createInboxItem({
      userId,
      kind: 'notification',
      category: 'ban_update',
      title: `${banTypeLabel} Engeli Uygulandı`,
      body: `${new Date(until).toLocaleString('tr-TR')} tarihine kadar ${banTypeLabel.toLowerCase()} yetkiniz askıya alındı.`,
      linkUrl: type === 'chat' ? '/chat' : '/',
    });
  } else {
    db.prepare(`UPDATE users SET ${column} = ? WHERE id = ?`).run(until, userId);
    createInboxItem({
      userId,
      kind: 'notification',
      category: 'ban_update',
      title: `${banTypeLabel} Engeli Kaldırıldı`,
      body: `${banTypeLabel} engeli bir admin tarafından kaldırıldı. Artık tekrar paylaşım yapabilirsiniz.`,
      linkUrl: type === 'chat' ? '/chat' : '/',
    });
  }
  
  res.json({ success: true });
});

router.post('/chat/delete', requireAdmin, (req, res) => {
  const { id } = req.body;
  if (!id) return res.status(400).json({ error: 'Message ID required' });
  db.prepare('DELETE FROM global_chat WHERE id = ?').run(id);
  res.json({ success: true });
});

router.post('/chat/clear', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM global_chat').run();
  res.json({ success: true });
});

router.post('/chat', requireUser, requireChatAccess, (req, res) => {
  const user = getSessionUser(req)!;
  const content = String(req.body.content || '').trim();
  if (!content) return res.status(400).json({ error: 'Mesaj bos olamaz' });
  if (content.length > 500) return res.status(400).json({ error: 'Mesaj cok uzun' });

  // Sadece admin @all atabilir
  if (content.includes('@all') && !user.roles.includes('admin')) {
    return res.status(403).json({ error: 'Sadece adminler @all etiketini kullanabilir.' });
  }

  const userRow = findUserById.get(user.uid) as any;
  const isPremium = userHasActiveStoreType(user.uid, ['premium', 'premium_plus']) ? 1 : 0;
  
  const msgId = createId();
  db.prepare(`
    INSERT INTO global_chat 
    (id, user_id, user_name, user_photo, user_roles_json, active_avatar_effect, active_nick_effect, active_text_effect, tier_slug, is_premium, content, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    msgId, user.uid, user.displayName, userRow?.photo_url || '', userRow?.roles_json || '[]',
    userRow?.active_avatar_effect, userRow?.active_nick_effect, userRow?.active_text_effect,
    userRow?.tier_slug, isPremium, content, nowIso()
  );

  res.json({ success: true, id: msgId });
});

router.get('/team-chat/channels', requireUser, requireTeamMember, (_req, res) => {
  const rows = db.prepare('SELECT * FROM team_chat_channels ORDER BY sort_order ASC, created_at ASC').all() as any[];
  res.json({ items: rows.map(mapTeamChatChannel) });
});

router.post('/team-chat/channels', requireUser, requireTeamMember, (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 40);
  if (!name) return res.status(400).json({ error: 'Sohbet adi gerekli.' });
  const id = createId();
  const now = nowIso();
  const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max_sort FROM team_chat_channels').get() as { max_sort: number };
  db.prepare('INSERT INTO team_chat_channels (id, name, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(id, name, Number(maxSort.max_sort || 0) + 1, now, now);
  res.status(201).json({ channel: mapTeamChatChannel(db.prepare('SELECT * FROM team_chat_channels WHERE id = ?').get(id)) });
});

router.patch('/team-chat/channels/:id', requireUser, requireTeamMember, (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 40);
  if (!name) return res.status(400).json({ error: 'Sohbet adi gerekli.' });
  const channel = db.prepare('SELECT * FROM team_chat_channels WHERE id = ?').get(req.params.id);
  if (!channel) return res.status(404).json({ error: 'Sohbet bulunamadi.' });
  db.prepare('UPDATE team_chat_channels SET name = ?, updated_at = ? WHERE id = ?').run(name, nowIso(), req.params.id);
  res.json({ channel: mapTeamChatChannel(db.prepare('SELECT * FROM team_chat_channels WHERE id = ?').get(req.params.id)) });
});

router.delete('/team-chat/channels/:id', requireUser, requireTeamMember, (req, res) => {
  const user = getSessionUser(req)!;
  const channel = db.prepare('SELECT * FROM team_chat_channels WHERE id = ?').get(req.params.id) as any;
  if (!channel) return res.status(404).json({ error: 'Sohbet bulunamadi.' });
  if (channel.id === 'team-general') return res.status(400).json({ error: 'Varsayilan sohbet silinemez.' });
  db.prepare('DELETE FROM team_chat_channels WHERE id = ?').run(req.params.id);
  if (!user.roles.includes('admin')) {
    // no-op placeholder: team members can delete custom tabs to keep the workflow manageable
  }
  res.status(204).end();
});

router.get('/team-chat/channels/:id/messages', requireUser, requireTeamMember, (req, res) => {
  const channel = db.prepare('SELECT id FROM team_chat_channels WHERE id = ?').get(req.params.id);
  if (!channel) return res.status(404).json({ error: 'Sohbet bulunamadi.' });
  const rows = db.prepare(
    `SELECT m.*, u.display_name, u.photo_url, u.roles_json, u.active_avatar_effect, u.active_nick_effect, u.active_text_effect
     FROM team_chat_messages m
     LEFT JOIN users u ON u.id = m.user_id
     WHERE m.channel_id = ?
     ORDER BY m.created_at DESC
     LIMIT 80`,
  ).all(req.params.id) as any[];
  res.json({ items: rows.reverse().map(mapTeamChatMessage) });
});

router.post('/team-chat/channels/:id/messages', requireUser, requireTeamMember, (req, res) => {
  const user = getSessionUser(req)!;
  const content = String(req.body?.content || '').trim();
  if (!content) return res.status(400).json({ error: 'Mesaj bos olamaz.' });
  if (content.length > 700) return res.status(400).json({ error: 'Mesaj cok uzun.' });
  const channel = db.prepare('SELECT id FROM team_chat_channels WHERE id = ?').get(req.params.id);
  if (!channel) return res.status(404).json({ error: 'Sohbet bulunamadi.' });
  const id = createId();
  db.prepare('INSERT INTO team_chat_messages (id, channel_id, user_id, content, created_at) VALUES (?, ?, ?, ?, ?)').run(id, req.params.id, user.uid, content, nowIso());
  const row = db.prepare(
    `SELECT m.*, u.display_name, u.photo_url, u.roles_json, u.active_avatar_effect, u.active_nick_effect, u.active_text_effect
     FROM team_chat_messages m
     LEFT JOIN users u ON u.id = m.user_id
     WHERE m.id = ?`,
  ).get(id);
  res.status(201).json({ message: mapTeamChatMessage(row) });
});

router.delete('/team-chat/channels/:channelId/messages/:messageId', requireUser, requireTeamMember, (req, res) => {
  const user = getSessionUser(req)!;
  const row = db
    .prepare('SELECT * FROM team_chat_messages WHERE id = ? AND channel_id = ?')
    .get(req.params.messageId, req.params.channelId) as any;
  if (!row) return res.status(404).json({ error: 'Mesaj bulunamadi.' });
  if (row.user_id !== user.uid && !user.roles.includes('admin')) {
    return res.status(403).json({ error: 'Bu mesaji silme yetkin yok.' });
  }
  db.prepare('DELETE FROM team_chat_messages WHERE id = ? AND channel_id = ?').run(req.params.messageId, req.params.channelId);
  res.status(204).end();
});

router.get('/series-latest-updates', (req, res) => {
  const type = String(req.query.type || '').trim();
  const limit = Math.max(4, Math.min(24, Number(req.query.limit || 8)));

  if (type !== 'manga' && type !== 'novel') {
    res.status(400).json({ error: 'Invalid series type.' });
    return;
  }

  const items = db
    .prepare(
      `SELECT
         s.*,
         c.id AS chapter_id,
         c.title AS chapter_title,
         c.number AS chapter_number,
         COALESCE(c.updated_at, c.created_at) AS chapter_updated_at
       FROM series s
       INNER JOIN chapters c
         ON c.id = (
           SELECT c2.id
           FROM chapters c2
           WHERE c2.series_id = s.id
             AND c2.is_published = 1
           ORDER BY COALESCE(c2.updated_at, c2.created_at) DESC, c2.sort_order DESC, c2.number DESC, c2.created_at DESC
           LIMIT 1
         )
       WHERE s.type = ?
       ORDER BY datetime(COALESCE(c.updated_at, c.created_at)) DESC, s.updated_at DESC
       LIMIT ?`,
    )
    .all(type, limit)
    .map((row: any) => {
      const latestChapter = {
        id: row.chapter_id,
        title: row.chapter_title || `Bolum ${Number(row.chapter_number || 0)}`,
        number: Number(row.chapter_number || 0),
        updatedAt: row.chapter_updated_at,
      };
      // Fetch up to 2 previous published chapters for this series
      const prevRows = (db
        .prepare(
          `SELECT id, title, number, COALESCE(updated_at, created_at) AS updated_at
           FROM chapters
           WHERE series_id = ? AND is_published = 1 AND id != ?
           ORDER BY COALESCE(updated_at, created_at) DESC, sort_order DESC, number DESC
           LIMIT 2`,
        )
        .all(row.id, row.chapter_id) as any[]);
      const previousChapters = prevRows.map((ch) => ({
        id: ch.id,
        title: ch.title || `Bolum ${Number(ch.number || 0)}`,
        number: Number(ch.number || 0),
        updatedAt: ch.updated_at,
      }));
      return {
        series: mapSeries({ ...row, chapter_count: getPublishedChapterCount(row.id) }),
        latestChapter,
        previousChapters,
      };
    });

  res.json({ items });
});

const seriesRateLimitMap = new Map<string, { count: number; windowStart: number; history: string[] }>();

const checkScraperRateLimit = (req: import('express').Request, res: import('express').Response, next: import('express').NextFunction) => {
  const ip = getRequestIp(req);
  if (!ip || ip === '127.0.0.1' || ip === '::1') return next();

  const user = (req as any).user;
  if (user?.roles.includes('admin')) return next();

  const now = Date.now();
  const windowTime = 5 * 60 * 1000;
  const limit = 40;

  let record = seriesRateLimitMap.get(ip);
  if (!record) {
    record = { count: 0, windowStart: now, history: [] };
    seriesRateLimitMap.set(ip, record);
  }

  if (now - record.windowStart > windowTime) {
    record.count = 1;
    record.windowStart = now;
    record.history = [];
  } else {
    record.count++;
  }

  record.history = record.history.concat(`${req.method} ${req.path}`).slice(-5);

  if (record.count > limit) {
    try {
      const historyJson = JSON.stringify(record.history);
      db.prepare('INSERT OR IGNORE INTO banned_ips (ip, reason, activity_log_json, created_at) VALUES (?, ?, ?, ?)')
        .run(ip, 'Scraper rate limit exceeded', historyJson, new Date().toISOString());
      
      createSecurityLog({
        type: 'scraper',
        ip,
        userId: user?.uid,
        details: `Rate limit hit: ${record.count} reqs. Last 5: ${historyJson}`,
        userAgent: req.headers['user-agent'],
      });
    } catch {}
    res.status(403).json({ error: 'You have been banned for scraping content.' });
    return;
  }
  next();
};

router.get('/series/:id', checkScraperRateLimit, (req, res) => {
  publishDueScheduledChapters(req.params.id);
  const row = findSeriesById.get(req.params.id) as any;
  if (!row) {
    res.status(404).json({ error: 'Series not found.' });
    return;
  }

  const series = mapSeries({ ...row, chapter_count: getPublishedChapterCount(row.id) });
  const chapters = db
    .prepare(`SELECT * FROM chapters WHERE series_id = ? AND is_published = 1 ORDER BY sort_order ASC, number ASC, created_at ASC`)
    .all(req.params.id)
    .map((row) => {
      const mapped = mapChapter(row);
      mapped.content = mapped.isLocked ? [] : mapped.content.map(txt => Buffer.from(encodeURIComponent(txt)).toString('base64'));
      return mapped;
    });
  const reviews = db
    .prepare(`
      SELECT 
        r.*,
        u.display_name AS user_name,
        u.photo_url AS user_photo,
        u.roles_json AS user_roles_json
      FROM reviews r
      LEFT JOIN users u ON u.id = r.user_id
      WHERE r.series_id = ?
      ORDER BY r.created_at DESC
    `)
    .all(req.params.id)
    .map(mapReviewRow);

  res.json({ series, chapters, reviews });
});

function mapReviewRow(row: any) {
  return {
    id: row.id,
    userId: row.user_id,
    seriesId: row.series_id,
    rating: row.rating,
    storyRating: Number(row.story_rating || 0),
    characterRating: Number(row.character_rating || 0),
    worldRating: Number(row.world_rating || 0),
    languageRating: Number(row.language_rating || 0),
    comment: row.comment,
    userName: row.user_name,
    userPhoto: row.user_photo,
    userRoles: JSON.parse(row.user_roles_json || '[]'),
    likes: Number(row.likes || 0),
    dislikes: Number(row.dislikes || 0),
    likedBy: JSON.parse(row.liked_by_json || '[]'),
    dislikedBy: JSON.parse(row.disliked_by_json || '[]'),
    createdAt: row.created_at,
  };
}

router.post('/series', requireAnyRole(['admin', 'uploader', 'yazar']), (req, res) => {
  const user = getSessionUser(req)!;
  const input = req.body || {};
  const type = String(input.type || '');

  if (!['manga', 'novel'].includes(type)) {
    res.status(400).json({ error: 'Invalid series type.' });
    return;
  }

  if (type === 'manga' && !user.roles.includes('admin') && !user.roles.includes('uploader')) {
    res.status(403).json({ error: 'Manga upload permission required.' });
    return;
  }

  if (type === 'novel' && !user.roles.includes('admin') && !user.roles.includes('yazar')) {
    res.status(403).json({ error: 'Novel upload permission required.' });
    return;
  }

  const id = createId();
  const now = nowIso();
  const normalizedAgeRating = normalizeAgeRating(String(input.ageRating || 'guided_13'));
  let contributors;
  let tagPayload;
  try {
    tagPayload = resolveSeriesTagPayload(input);
    contributors = normalizeSeriesContributors(type, input.contributors, user, undefined, {
      enforceTotalShare: false,
    });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Seri verileri gecersiz.' });
    return;
  }
  db.prepare(
    `INSERT INTO series (
      id, title, description, type, cover_url, author_id, author_name, category_ids_json, tag_ids_json, tags_json, contributors_json,
      copyright_type, adult_content, age_rating, status, view_count, star_count, star_average, chapter_count,
      seo_keywords_json, seo_description, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, ?, ?, ?, ?)`,
  ).run(
    id,
    String(input.title || '').trim(),
    String(input.description || '').trim(),
    type,
    String(input.coverURL || ''),
    user.uid,
    user.displayName,
    json(tagPayload.categoryIds),
    json(tagPayload.tagIds),
    json(tagPayload.tags),
    json(contributors),
    String(input.copyrightType || ''),
    normalizedAgeRating === 'adult_18' || input.adultContent ? 1 : 0,
    normalizedAgeRating,
    String(input.status || 'devam ediyor'),
    json(parseBodyArray(input.seoKeywords)),
    String(input.seoDescription || ''),
    now,
    now,
  );

  res.status(201).json({ series: mapSeries(findSeriesById.get(id)) });
});

router.put('/series/:id', requireAnyRole(['admin', 'uploader', 'yazar']), (req, res) => {
  const existing = findSeriesById.get(req.params.id) as any;
  const user = getSessionUser(req)!;
  if (!existing) {
    res.status(404).json({ error: 'Series not found.' });
    return;
  }

  const type = String(req.body?.type || existing.type);
  const canEdit = canManageSeries(user, { ...existing, type });
  if (!canEdit) {
    res.status(403).json({ error: 'Insufficient permissions.' });
    return;
  }

  let contributors;
  let tagPayload;
  try {
    tagPayload = resolveSeriesTagPayload(req.body, existing);
    contributors = normalizeSeriesContributors(type, req.body?.contributors, user, existing, {
      enforceTotalShare: false,
    });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Seri verileri gecersiz.' });
    return;
  }

  const normalizedAgeRating = normalizeAgeRating(String(req.body?.ageRating || existing.age_rating));
  db.prepare(
    `UPDATE series
     SET title = ?, description = ?, type = ?, cover_url = ?, category_ids_json = ?, tag_ids_json = ?, tags_json = ?, contributors_json = ?, copyright_type = ?, adult_content = ?, age_rating = ?,
         status = ?, seo_keywords_json = ?, seo_description = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    String(req.body?.title || existing.title).trim(),
    String(req.body?.description || existing.description).trim(),
    type,
    String(req.body?.coverURL || existing.cover_url),
    json(tagPayload.categoryIds),
    json(tagPayload.tagIds),
    json(tagPayload.tags),
    json(contributors),
    String(req.body?.copyrightType ?? existing.copyright_type ?? ''),
    normalizedAgeRating === 'adult_18'
      ? 1
      : req.body?.adultContent === undefined
        ? Number(existing.adult_content || 0)
        : req.body?.adultContent
          ? 1
          : 0,
    normalizedAgeRating,
    String(req.body?.status || existing.status),
    json(parseBodyArray(req.body?.seoKeywords ?? JSON.parse(existing.seo_keywords_json || '[]'))),
    String(req.body?.seoDescription || existing.seo_description || ''),
    nowIso(),
    req.params.id,
  );

  res.json({ series: mapSeries(findSeriesById.get(req.params.id)) });
});

router.delete('/series/:id', requireAnyRole(['admin', 'uploader', 'yazar']), (req, res) => {
  const existing = findSeriesById.get(req.params.id) as any;
  const user = getSessionUser(req)!;
  if (!existing) {
    res.status(404).json({ error: 'Series not found.' });
    return;
  }
  if (!canManageSeries(user, existing)) {
    res.status(403).json({ error: 'Insufficient permissions.' });
    return;
  }
  db.prepare('DELETE FROM series WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

router.get('/series/:id/chapters', (req, res) => {
  publishDueScheduledChapters(req.params.id);
  const seriesRow = findSeriesById.get(req.params.id) as any;
  if (!seriesRow) {
    res.status(404).json({ error: 'Series not found.' });
    return;
  }
  const sessionUser = getSessionUser(req);
  const manageMode = req.query.manage === 'true';
  const canViewDrafts = manageMode && sessionUser ? canManageSeries(sessionUser, seriesRow) : false;
  const items = db
    .prepare(`SELECT * FROM chapters WHERE series_id = ? ${canViewDrafts ? '' : 'AND is_published = 1'} ORDER BY sort_order ASC, number ASC, created_at ASC`)
    .all(req.params.id)
    .map(mapChapter);
  res.json({ items });
});

router.post('/series/:id/chapters', requireAnyRole(['admin', 'uploader', 'yazar']), (req, res) => {
  const seriesRow = findSeriesById.get(req.params.id) as any;
  const user = getSessionUser(req)!;
  if (!seriesRow) {
    res.status(404).json({ error: 'Series not found.' });
    return;
  }

  if (seriesRow.type === 'manga' && !user.roles.includes('admin') && !user.roles.includes('uploader')) {
    res.status(403).json({ error: 'Manga chapter permission required.' });
    return;
  }
  if (seriesRow.type === 'novel' && !user.roles.includes('admin') && !user.roles.includes('yazar')) {
    res.status(403).json({ error: 'Novel chapter permission required.' });
    return;
  }

  const id = createId();
  const now = nowIso();
  const scheduledPublishAtRaw = req.body?.scheduledPublishAt ? String(req.body.scheduledPublishAt) : null;
  const scheduledPublishAt = scheduledPublishAtRaw && new Date(scheduledPublishAtRaw).getTime() > Date.now() ? new Date(scheduledPublishAtRaw).toISOString() : null;
  const isPublished = scheduledPublishAt ? 0 : req.body?.isPublished === false ? 0 : 1;
  let contributors;
  try {
    contributors = normalizeSeriesContributors(seriesRow.type, req.body?.contributors, user, seriesRow, {
      requireAllRoles: true,
      enforceTotalShare: false,
    });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Rol paylasimi gecersiz.' });
    return;
  }
  const sortRow = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS maxSort FROM chapters WHERE series_id = ?').get(req.params.id) as { maxSort: number };
  db.prepare(
    `INSERT INTO chapters (id, series_id, number, title, content_json, contributors_json, is_published, is_locked, sort_order, scheduled_publish_at, view_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
  ).run(
    id,
    req.params.id,
    Number(req.body?.number || 1),
    String(req.body?.title || ''),
    json(parseBodyArray(req.body?.content)),
    json(contributors),
    isPublished,
    req.body?.isLocked ? 1 : 0,
    Number(req.body?.sortOrder ?? sortRow.maxSort + 1),
    scheduledPublishAt,
    now,
    now,
  );
  syncSeriesChapterCount(req.params.id);
  if (isPublished) {
    rewardSeriesContributors(seriesRow, getChapterPublishRewardPoints(seriesRow.type), findChapterBySeriesAndId.get(req.params.id, id));
  }

  const followerIds = getSeriesFollowerIds(req.params.id);
  if (isPublished) {
    createInboxForUsers(followerIds, {
      kind: 'notification',
      category: 'new_chapter',
      title: `${seriesRow.title} icin yeni bolum`,
      body: `Bolum ${Number(req.body?.number || 1)} ${String(req.body?.title || '').trim() || 'yayinlandi'}.`,
      linkUrl: `/series/${req.params.id}?chapter=${encodeURIComponent(id)}`,
      metadata: {
        seriesId: req.params.id,
        chapterId: id,
        chapterNumber: Number(req.body?.number || 1),
      },
      dedupeKey: `chapter:${id}`,
    });
  }

  res.status(201).json({ chapter: mapChapter(findChapterBySeriesAndId.get(req.params.id, id)) });
});

router.put('/series/:id/chapters/:chapterId', requireAnyRole(['admin', 'uploader', 'yazar']), (req, res) => {
  const seriesRow = findSeriesById.get(req.params.id) as any;
  const user = getSessionUser(req)!;
  const chapterRow = findChapterBySeriesAndId.get(req.params.id, req.params.chapterId) as any;
  if (!seriesRow || !chapterRow) {
    res.status(404).json({ error: 'Chapter not found.' });
    return;
  }
  if (!canManageSeries(user, seriesRow)) {
    res.status(403).json({ error: 'Insufficient permissions.' });
    return;
  }

  const scheduledPublishAtRaw = req.body?.scheduledPublishAt === undefined ? chapterRow.scheduled_publish_at : req.body?.scheduledPublishAt ? String(req.body.scheduledPublishAt) : null;
  const scheduledPublishAt = scheduledPublishAtRaw && new Date(scheduledPublishAtRaw).getTime() > Date.now() ? new Date(scheduledPublishAtRaw).toISOString() : null;
  const nextIsPublished = scheduledPublishAt ? 0 : req.body?.isPublished === undefined ? chapterRow.is_published : req.body?.isPublished ? 1 : 0;
  const becamePublished = !Boolean(chapterRow.is_published) && Boolean(nextIsPublished);
  let contributors;
  try {
    contributors = normalizeSeriesContributors(seriesRow.type, req.body?.contributors, user, { contributors_json: chapterRow.contributors_json || seriesRow.contributors_json }, {
      requireAllRoles: true,
      enforceTotalShare: false,
    });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Rol paylasimi gecersiz.' });
    return;
  }
  db.prepare(
    `UPDATE chapters
     SET number = ?, title = ?, content_json = ?, contributors_json = ?, is_published = ?, is_locked = ?, sort_order = ?, scheduled_publish_at = ?, updated_at = ?
     WHERE id = ? AND series_id = ?`,
  ).run(
    Number(req.body?.number || chapterRow.number),
    String(req.body?.title || chapterRow.title),
    json(parseBodyArray(req.body?.content)),
    json(contributors),
    nextIsPublished,
    req.body?.isLocked === undefined ? Number(chapterRow.is_locked || 0) : req.body?.isLocked ? 1 : 0,
    Number(req.body?.sortOrder ?? chapterRow.sort_order ?? chapterRow.number),
    scheduledPublishAt,
    nowIso(),
    req.params.chapterId,
    req.params.id,
  );
  syncSeriesChapterCount(req.params.id);
  if (becamePublished) {
    rewardSeriesContributors(seriesRow, getChapterPublishRewardPoints(seriesRow.type), findChapterBySeriesAndId.get(req.params.id, req.params.chapterId));
  }
  res.json({ chapter: mapChapter(findChapterBySeriesAndId.get(req.params.id, req.params.chapterId)) });
});

router.delete('/series/:id/chapters/:chapterId', requireAnyRole(['admin', 'uploader', 'yazar']), (req, res) => {
  const seriesRow = findSeriesById.get(req.params.id) as any;
  const user = getSessionUser(req)!;
  if (!seriesRow) {
    res.status(404).json({ error: 'Series not found.' });
    return;
  }
  if (!canManageSeries(user, seriesRow)) {
    res.status(403).json({ error: 'Insufficient permissions.' });
    return;
  }
  db.prepare('DELETE FROM chapters WHERE id = ? AND series_id = ?').run(req.params.chapterId, req.params.id);
  syncSeriesChapterCount(req.params.id);
  res.status(204).end();
});

router.post('/series/:id/chapters/reorder', requireAnyRole(['admin', 'uploader', 'yazar']), (req, res) => {
  const seriesRow = findSeriesById.get(req.params.id) as any;
  const user = getSessionUser(req)!;
  if (!seriesRow) {
    res.status(404).json({ error: 'Series not found.' });
    return;
  }
  if (!canManageSeries(user, seriesRow)) {
    res.status(403).json({ error: 'Insufficient permissions.' });
    return;
  }

  const chapterIds = Array.isArray(req.body?.chapterIds) ? req.body.chapterIds.map(String) : [];
  const items = db.prepare('SELECT * FROM chapters WHERE series_id = ? ORDER BY sort_order ASC, number ASC, created_at ASC').all(req.params.id) as any[];
  const knownIds = new Set(items.map((item) => item.id));
  const orderedIds = chapterIds.filter((id) => knownIds.has(id));
  const remainingIds = items.map((item) => item.id).filter((id) => !orderedIds.includes(id));
  const finalIds = [...orderedIds, ...remainingIds];
  const updateStmt = db.prepare('UPDATE chapters SET sort_order = ?, updated_at = ? WHERE id = ? AND series_id = ?');
  finalIds.forEach((id, index) => updateStmt.run(index + 1, nowIso(), id, req.params.id));
  db.prepare('UPDATE series SET updated_at = ? WHERE id = ?').run(nowIso(), req.params.id);
  res.json({
    items: db.prepare('SELECT * FROM chapters WHERE series_id = ? ORDER BY sort_order ASC, number ASC, created_at ASC').all(req.params.id).map(mapChapter),
  });
});

router.get('/series/:id/export-novel', requireAnyRole(['admin', 'yazar']), async (req, res) => {
  const user = getSessionUser(req)!;
  const seriesRow = findSeriesById.get(req.params.id) as any;
  const formatParam = String(req.query.format || 'txt').toLowerCase();
  const format = formatParam === 'docx' ? 'docx' : formatParam === 'epub' ? 'epub' : 'txt';
  if (!seriesRow) {
    res.status(404).json({ error: 'Series not found.' });
    return;
  }
  if (seriesRow.type !== 'novel') {
    res.status(400).json({ error: 'Sadece noveller export edilebilir.' });
    return;
  }
  if (!user.roles.includes('admin') && seriesRow.author_id !== user.uid) {
    res.status(403).json({ error: 'Insufficient permissions.' });
    return;
  }

  const chapterRows = db
    .prepare('SELECT * FROM chapters WHERE series_id = ? ORDER BY sort_order ASC, number ASC, created_at ASC')
    .all(req.params.id) as any[];

  const zip = new JSZip();
  const epubChapters: Array<{ fileName: string; title: string; bodyHtml: string }> = [];
  for (const chapterRow of chapterRows) {
    const chapter = mapChapter(chapterRow);
    const cleanTitle = String(chapter.title || '')
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const displayNumber = String(chapter.number).padStart(2, '0');
    const baseName = cleanTitle ? `${displayNumber} - ${cleanTitle}` : `${displayNumber}`;
    const content = stripHtmlToText(chapter.content.join('\n\n'));
    const bodyHtml = chapter.content
      .join('\n')
      .split(/\n{2,}/)
      .map((block) => `<p>${escapeXml(stripHtmlToText(block) || ' ')}</p>`)
      .join('');
    if (format === 'docx') {
      zip.file(`${baseName}.docx`, await buildDocxBuffer(content));
    } else if (format === 'epub') {
      epubChapters.push({
        fileName: `chapter-${displayNumber}.xhtml`,
        title: cleanTitle ? `${displayNumber} - ${cleanTitle}` : `Bolum ${displayNumber}`,
        bodyHtml,
      });
    } else {
      zip.file(`${baseName}.txt`, content);
    }
  }

  if (format === 'epub') {
    const epubBuffer = await buildEpubBuffer(String(seriesRow.title || 'Novel'), String(seriesRow.author_name || user.displayName || 'Mangarsiv'), epubChapters);
    zip.file(
      `${String(seriesRow.title || 'Novel')
        .replace(/[\\/:*?"<>|]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim() || 'novel'}.epub`,
      epubBuffer,
    );
  }

  const archive = await zip.generateAsync({ type: 'nodebuffer' });
  const safeSeriesTitle = String(seriesRow.title || 'novel')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${safeSeriesTitle}-${format}.zip"`);
  res.send(archive);
});

router.post('/series/:id/follow', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const seriesRow = findSeriesById.get(req.params.id) as any;
  if (!seriesRow) {
    res.status(404).json({ error: 'Series not found.' });
    return;
  }
  if (seriesRow.author_id === user.uid) {
    res.status(403).json({ error: 'Kendi serini listene ekleyemezsin.' });
    return;
  }
  const status = String(req.body?.status || 'reading');
  const followId = `${user.uid}_${req.params.id}`;
  const existing = findFollowByUserAndSeries.get(user.uid, req.params.id);
  if (existing) {
    db.prepare('UPDATE follows SET status = ?, created_at = ? WHERE id = ?').run(status, nowIso(), followId);
  } else {
    db.prepare('INSERT INTO follows (id, user_id, series_id, status, created_at) VALUES (?, ?, ?, ?, ?)').run(
      followId,
      user.uid,
      req.params.id,
      status,
      nowIso(),
    );
    db.prepare('UPDATE series SET follow_count = follow_count + 1, updated_at = ? WHERE id = ?').run(nowIso(), req.params.id);
    db.prepare('UPDATE users SET following_count = following_count + 1, updated_at = ? WHERE id = ?').run(nowIso(), user.uid);
  }
  res.json({ ok: true, status });
});

router.delete('/series/:id/follow', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const existing = findFollowByUserAndSeries.get(user.uid, req.params.id);
  db.prepare('DELETE FROM follows WHERE user_id = ? AND series_id = ?').run(user.uid, req.params.id);
  if (existing) {
    db.prepare('UPDATE series SET follow_count = MAX(follow_count - 1, 0), updated_at = ? WHERE id = ?').run(nowIso(), req.params.id);
    db.prepare('UPDATE users SET following_count = MAX(following_count - 1, 0), updated_at = ? WHERE id = ?').run(nowIso(), user.uid);
  }
  res.status(204).end();
});

router.post('/series/:id/reviews', requireReviewAccess, (req, res) => {
  const user = getSessionUser(req)!;
  const storyRating = Number(req.body?.storyRating || 0);
  const characterRating = Number(req.body?.characterRating || 0);
  const worldRating = Number(req.body?.worldRating || 0);
  const languageRating = Number(req.body?.languageRating || 0);
  const rating = Number((((storyRating + characterRating + worldRating + languageRating) / 4) || 0).toFixed(2));
  const comment = String(req.body?.comment || '').trim();
  const reviewId = `${user.uid}_${req.params.id}`;
  const now = nowIso();

  const ratingValues = [storyRating, characterRating, worldRating, languageRating];
  if (ratingValues.some((value) => value < 1 || value > 5) || comment.length < 30) {
    res.status(400).json({ error: 'Invalid review payload.' });
    return;
  }

  const existing = findReviewBySeriesAndUser.get(req.params.id, user.uid) as any;
  if (existing) {
    res.status(409).json({ error: 'Bu seri icin zaten bir inceleme gonderdin.' });
    return;
  }

  db.prepare(
    'INSERT INTO reviews (id, user_id, series_id, rating, story_rating, character_rating, world_rating, language_rating, comment, user_name, user_photo, user_roles_json, likes, dislikes, liked_by_json, disliked_by_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)',
  ).run(reviewId, user.uid, req.params.id, rating, storyRating, characterRating, worldRating, languageRating, comment, user.displayName, user.photoURL, json(user.roles), '[]', '[]', now);

  const stats = db
    .prepare('SELECT COUNT(*) AS starCount, COALESCE(AVG(rating), 0) AS starAverage FROM reviews WHERE series_id = ?')
    .get(req.params.id) as any;
  db.prepare('UPDATE series SET star_count = ?, star_average = ?, updated_at = ? WHERE id = ?').run(
    stats.starCount,
    Number(Number(stats.starAverage).toFixed(2)),
    now,
    req.params.id,
  );

  res.json({
    review: mapReviewRow(
      db.prepare('SELECT * FROM reviews WHERE id = ?').get(reviewId),
    ),
    starCount: stats.starCount,
    starAverage: Number(Number(stats.starAverage).toFixed(2)),
  });
});

router.post('/series/:id/reviews/:reviewId/vote', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const reviewRow = db.prepare('SELECT * FROM reviews WHERE id = ? AND series_id = ?').get(req.params.reviewId, req.params.id) as any;
  if (!reviewRow) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }

  const mode = String(req.body?.mode || '');
  let likedBy = JSON.parse(reviewRow.liked_by_json || '[]') as string[];
  let dislikedBy = JSON.parse(reviewRow.disliked_by_json || '[]') as string[];
  let likes = Number(reviewRow.likes || 0);
  let dislikes = Number(reviewRow.dislikes || 0);

  if (mode === 'like') {
    if (likedBy.includes(user.uid)) {
      likedBy = likedBy.filter((id) => id !== user.uid);
      likes = Math.max(0, likes - 1);
    } else {
      likedBy.push(user.uid);
      likes += 1;
      if (dislikedBy.includes(user.uid)) {
        dislikedBy = dislikedBy.filter((id) => id !== user.uid);
        dislikes = Math.max(0, dislikes - 1);
      }
    }
  } else if (mode === 'dislike') {
    if (dislikedBy.includes(user.uid)) {
      dislikedBy = dislikedBy.filter((id) => id !== user.uid);
      dislikes = Math.max(0, dislikes - 1);
    } else {
      dislikedBy.push(user.uid);
      dislikes += 1;
      if (likedBy.includes(user.uid)) {
        likedBy = likedBy.filter((id) => id !== user.uid);
        likes = Math.max(0, likes - 1);
      }
    }
  } else {
    res.status(400).json({ error: 'Invalid vote mode.' });
    return;
  }

  db.prepare('UPDATE reviews SET likes = ?, dislikes = ?, liked_by_json = ?, disliked_by_json = ? WHERE id = ?').run(
    likes,
    dislikes,
    json(likedBy),
    json(dislikedBy),
    req.params.reviewId,
  );

  res.json({ review: mapReviewRow(db.prepare('SELECT * FROM reviews WHERE id = ?').get(req.params.reviewId)) });
});

router.delete('/series/:id/reviews/:reviewId', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const reviewRow = db.prepare('SELECT * FROM reviews WHERE id = ? AND series_id = ?').get(req.params.reviewId, req.params.id) as any;
  if (!reviewRow) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  if (!user.roles.includes('admin') && reviewRow.user_id !== user.uid) {
    res.status(403).json({ error: 'Insufficient permissions.' });
    return;
  }

  db.prepare('DELETE FROM reviews WHERE id = ? AND series_id = ?').run(req.params.reviewId, req.params.id);
  const stats = db
    .prepare('SELECT COUNT(*) AS starCount, COALESCE(AVG(rating), 0) AS starAverage FROM reviews WHERE series_id = ?')
    .get(req.params.id) as any;
  db.prepare('UPDATE series SET star_count = ?, star_average = ?, updated_at = ? WHERE id = ?').run(
    stats.starCount,
    Number(Number(stats.starAverage).toFixed(2)),
    nowIso(),
    req.params.id,
  );

  res.status(204).end();
});

router.get('/comments', (req, res) => {
  const chapterId = String(req.query.chapterId || '');
  const selectCommentsSql = `
    SELECT
      comments.*,
      users.display_name AS user_name,
      users.photo_url AS user_photo,
      users.roles_json AS user_roles_json,
      users.active_avatar_effect,
      users.active_nick_effect,
      users.active_text_effect
    FROM comments
    LEFT JOIN users ON users.id = comments.user_id
  `;
  if (!chapterId) {
    const items = db.prepare(`${selectCommentsSql} ORDER BY comments.created_at DESC LIMIT 50`).all().map(mapComment);
    res.json({ items });
    return;
  }
  const items = db
    .prepare(`${selectCommentsSql} WHERE comments.chapter_id = ? ORDER BY comments.created_at DESC`)
    .all(chapterId)
    .map(mapComment);
  res.json({ items });
});

router.post('/comments', requireCommentAccess, (req, res) => {
  const user = getSessionUser(req)!;
  const id = createId();
  const requestedParentId = req.body?.parentId ? String(req.body.parentId) : null;
  const targetComment = requestedParentId ? (findCommentById.get(requestedParentId) as any) : null;
  const parentId = targetComment ? targetComment.parent_id || targetComment.id : null;
  const replyToUserId = targetComment?.user_id || null;
  const replyToUserName = targetComment?.user_name || null;
  db.prepare(
    `INSERT INTO comments (
      id, chapter_id, series_id, user_id, user_name, user_photo, user_roles_json,
      text, parent_id, reply_to_user_id, reply_to_user_name, likes, dislikes, liked_by_json, disliked_by_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, '[]', '[]', ?)`,
  ).run(
    id,
    String(req.body?.chapterId || ''),
    String(req.body?.seriesId || ''),
    user.uid,
    user.displayName,
    user.photoURL,
    json(user.roles),
    String(req.body?.text || '').trim(),
    parentId,
    replyToUserId,
    replyToUserName,
    nowIso(),
  );

  if (targetComment && targetComment.user_id !== user.uid) {
      createInboxItem({
        userId: targetComment.user_id,
        kind: 'notification',
        category: 'comment_reply',
        title: 'Yorumuna yanit geldi',
        body: `${user.displayName} yorumuna yanit verdi.`,
        linkUrl: `/read/${targetComment.series_id}/${targetComment.chapter_id}#comment-${id}`,
        metadata: {
          seriesId: targetComment.series_id,
          chapterId: targetComment.chapter_id,
          commentId: id,
          parentCommentId: parentId,
          repliedCommentId: targetComment.id,
        },
        dedupeKey: `reply:${id}`,
      });
  }
  res.status(201).json({
    comment: mapComment(
      db
        .prepare(`
          SELECT
            comments.*,
            users.active_avatar_effect,
            users.active_nick_effect,
            users.active_text_effect
          FROM comments
          LEFT JOIN users ON users.id = comments.user_id
          WHERE comments.id = ?
        `)
        .get(id),
    ),
  });
});

router.post('/comments/:id/vote', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const row = db.prepare('SELECT * FROM comments WHERE id = ?').get(req.params.id) as any;
  if (!row) {
    res.status(404).json({ error: 'Comment not found.' });
    return;
  }

  const mode = String(req.body?.mode || '');
  let likedBy = JSON.parse(row.liked_by_json || '[]') as string[];
  let dislikedBy = JSON.parse(row.disliked_by_json || '[]') as string[];
  let likes = Number(row.likes || 0);
  let dislikes = Number(row.dislikes || 0);

  if (mode === 'like') {
    if (likedBy.includes(user.uid)) {
      likedBy = likedBy.filter((id) => id !== user.uid);
      likes = Math.max(0, likes - 1);
    } else {
      likedBy.push(user.uid);
      likes += 1;
      if (dislikedBy.includes(user.uid)) {
        dislikedBy = dislikedBy.filter((id) => id !== user.uid);
        dislikes = Math.max(0, dislikes - 1);
      }
    }
  } else if (mode === 'dislike') {
    if (dislikedBy.includes(user.uid)) {
      dislikedBy = dislikedBy.filter((id) => id !== user.uid);
      dislikes = Math.max(0, dislikes - 1);
    } else {
      dislikedBy.push(user.uid);
      dislikes += 1;
      if (likedBy.includes(user.uid)) {
        likedBy = likedBy.filter((id) => id !== user.uid);
        likes = Math.max(0, likes - 1);
      }
    }
  } else {
    res.status(400).json({ error: 'Invalid vote mode.' });
    return;
  }

  db.prepare('UPDATE comments SET likes = ?, dislikes = ?, liked_by_json = ?, disliked_by_json = ? WHERE id = ?').run(
    likes,
    dislikes,
    json(likedBy),
    json(dislikedBy),
    req.params.id,
  );
  res.json({
    comment: mapComment(
      db
        .prepare(`
          SELECT
            comments.*,
            users.display_name AS user_name,
            users.photo_url AS user_photo,
            users.roles_json AS user_roles_json,
            users.active_avatar_effect,
            users.active_nick_effect,
            users.active_text_effect
          FROM comments
          LEFT JOIN users ON users.id = comments.user_id
          WHERE comments.id = ?
        `)
        .get(req.params.id),
    ),
  });
});

router.delete('/comments/:id', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const comment = db.prepare('SELECT * FROM comments WHERE id = ?').get(req.params.id) as any;
  if (!comment) {
    res.status(404).json({ error: 'Yorum bulunamadi.' });
    return;
  }

  if (comment.user_id !== user.uid && !user.roles.includes('admin')) {
    res.status(403).json({ error: 'Bu yorumu silme yetkin yok.' });
    return;
  }

  db.prepare('DELETE FROM comments WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

router.post('/reports', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const id = createId();
  const targetType = String(req.body?.targetType || 'other');
  const targetId = req.body?.targetId ? String(req.body.targetId) : null;
  const targetSeriesId = req.body?.seriesId ? String(req.body.seriesId) : null;
  const targetChapterId = req.body?.chapterId ? String(req.body.chapterId) : null;
  const targetCommentId = req.body?.commentId ? String(req.body.commentId) : null;
  let targetUserId = '';
  let targetUserName = '';
  let targetBody = '';

  if (targetType === 'review' && targetId) {
    const reviewRow = db.prepare('SELECT * FROM reviews WHERE id = ?').get(targetId) as any;
    if (reviewRow) {
      targetUserId = String(reviewRow.user_id || '');
      targetUserName = String(reviewRow.user_name || '');
      targetBody = String(reviewRow.comment || '');
    }
  }

  if (targetType === 'comment' && targetCommentId) {
    const commentRow = db.prepare('SELECT * FROM comments WHERE id = ?').get(targetCommentId) as any;
    if (commentRow) {
      targetUserId = String(commentRow.user_id || '');
      targetUserName = String(commentRow.user_name || '');
      targetBody = String(commentRow.text || '');
    }
  }
  if (targetType === 'post' && targetId) {
    const postRow = db.prepare(`
      SELECT p.*, u.display_name
      FROM posts p
      LEFT JOIN users u ON u.id = p.user_id
      WHERE p.id = ?
    `).get(targetId) as any;
    if (postRow) {
      targetUserId = String(postRow.user_id || '');
      targetUserName = String(postRow.display_name || '');
      targetBody = String(postRow.content || '');
    }
  }
  if (targetType === 'post_comment' && targetId) {
    const postCommentRow = db.prepare(`
      SELECT pc.*, u.display_name
      FROM post_comments pc
      LEFT JOIN users u ON u.id = pc.user_id
      WHERE pc.id = ?
    `).get(targetId) as any;
    if (postCommentRow) {
      targetUserId = String(postCommentRow.user_id || '');
      targetUserName = String(postCommentRow.display_name || '');
      targetBody = String(postCommentRow.content || '');
    }
  }

  db.prepare(
    'INSERT INTO reports (id, type, description, user_id, user_name, target_user_id, target_user_name, target_body, target_id, target_type, series_id, chapter_id, comment_id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(
    id,
    String(req.body?.type || 'other'),
    String(req.body?.description || '').trim(),
    user.uid,
    targetType === 'review' && targetUserName ? targetUserName : user.displayName,
    targetUserId,
    targetUserName,
    targetBody,
    targetId,
    targetType,
    targetSeriesId,
    targetChapterId,
    targetCommentId,
    'pending',
    nowIso(),
  );
  res.status(201).json({ report: mapReport(db.prepare('SELECT * FROM reports WHERE id = ?').get(id)) });
});

router.post('/contact', (req, res) => {
  const ip = getRequestIp(req) || 'unknown';
  const now = Date.now();
  const record = contactAttempts.get(ip) || { count: 0, startAt: now };
  if (now - record.startAt > contactAttemptWindowMs) {
    record.count = 0;
    record.startAt = now;
  }
  record.count += 1;
  contactAttempts.set(ip, record);
  if (record.count > contactAttemptLimit) {
    res.status(429).json({ error: 'Cok fazla iletisim mesaji gonderdiniz. Lutfen daha sonra tekrar deneyin.' });
    return;
  }

  const sessionUser = getSessionUser(req);
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim();
  const subject = String(req.body?.subject || '').trim();
  const message = String(req.body?.message || '').trim();
  const userId = sessionUser?.uid || null;

  if (!name || !email || !subject || !message) {
    res.status(400).json({ error: 'Tum iletisim alanlari zorunludur.' });
    return;
  }

  const id = createId();
  db.prepare(
    'INSERT INTO contact_messages (id, user_id, name, email, subject, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(
    id,
    userId,
    name,
    email,
    subject,
    message,
    'unread',
    nowIso(),
  );
  res.status(201).json({ ok: true });
});

router.get('/me/follows', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const items = db
    .prepare('SELECT * FROM follows WHERE user_id = ? ORDER BY created_at DESC')
    .all(user.uid)
    .map((row: any) => ({
      userId: row.user_id,
      seriesId: row.series_id,
      status: row.status,
      createdAt: row.created_at,
    }));
  res.json({ items });
});

router.get('/me/history', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const items = db
    .prepare('SELECT * FROM history WHERE user_id = ? ORDER BY updated_at DESC LIMIT 20')
    .all(user.uid)
    .map((row: any) => ({
      userId: row.user_id,
      seriesId: row.series_id,
      chapterId: row.chapter_id,
      chapterNumber: row.chapter_number,
      updatedAt: row.updated_at,
      finished: Boolean(row.finished),
      counted: Boolean(row.finished),
    }));
  res.json({ items });
});

router.post('/history', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const seriesId = String(req.body?.seriesId || '');
  const chapterId = String(req.body?.chapterId || '');
  const chapterRow = findChapterById.get(chapterId) as any;
  const seriesRow = findSeriesById.get(seriesId) as any;
  if (!seriesId || !chapterId || !chapterRow || !seriesRow || chapterRow.series_id !== seriesId) {
    res.status(400).json({ error: 'Gecersiz okuma payload.' });
    return;
  }

  const existing = findHistoryByUserAndSeries.get(user.uid, seriesId) as any;
  const historyId = `${user.uid}_${seriesId}`;
  const durationSeconds = Math.max(0, Math.floor(Number(req.body?.durationSeconds || 0)));
  const maxScrollPercent = Math.max(0, Math.min(100, Number(req.body?.maxScrollPercent || 0)));
  const linearScrollPercent = Math.max(0, Math.min(100, Number(req.body?.linearScrollPercent || 0)));
  const activeSeconds = Math.max(0, Math.floor(Number(req.body?.activeSeconds || 0)));
  const chapterNumber = Number(req.body?.chapterNumber || chapterRow.number || 0);
  const minimumSeconds = getMinimumReadSeconds(seriesRow.type, JSON.parse(chapterRow.content_json || '[]'));
  const systemConfig = getSystemConfig();
  const lastRead = db.prepare('SELECT * FROM chapter_reads WHERE user_id = ? AND chapter_id = ? LIMIT 1').get(user.uid, chapterId) as any;
  const hasReadSeriesBefore = Boolean(
    db.prepare('SELECT 1 FROM chapter_reads WHERE user_id = ? AND series_id = ? LIMIT 1').get(user.uid, seriesId),
  );
  const countedRecently = lastRead ? Date.now() - new Date(lastRead.counted_at).getTime() < Number(systemConfig.duplicateReadWindowDays || 30) * DAY_MS : false;
  const isTooFast = Boolean(systemConfig.ignoreRapidReads) && durationSeconds > 0 && durationSeconds < Math.max(10, Math.floor(minimumSeconds * 0.4));
  const canCountRead =
    Boolean(req.body?.finished) &&
    durationSeconds >= minimumSeconds &&
    activeSeconds >= minimumSeconds &&
    maxScrollPercent >= Number(systemConfig.minimumScrollPercent || 60) &&
    linearScrollPercent >= Number(systemConfig.minimumLinearScrollPercent || 60) &&
    !countedRecently &&
    !isTooFast;

  const payload = [
    historyId,
    user.uid,
    seriesId,
    chapterId,
    chapterNumber,
    nowIso(),
    req.body?.finished ? 1 : 0,
  ];
  if (existing) {
    db.prepare(
      'UPDATE history SET chapter_id = ?, chapter_number = ?, updated_at = ?, finished = ? WHERE id = ?',
    ).run(chapterId, chapterNumber, nowIso(), req.body?.finished ? 1 : existing.finished, historyId);
  } else {
    db.prepare(
      'INSERT INTO history (id, user_id, series_id, chapter_id, chapter_number, updated_at, finished) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run(...payload);
  }

  if (canCountRead) {
    if (lastRead) {
      db.prepare(
        `UPDATE chapter_reads
         SET counted_at = ?, duration_seconds = ?, max_scroll_percent = ?, linear_scroll_percent = ?, active_seconds = ?
         WHERE id = ?`,
      ).run(nowIso(), durationSeconds, maxScrollPercent, linearScrollPercent, activeSeconds, lastRead.id);
    } else {
      db.prepare(
        `INSERT INTO chapter_reads (
          id, user_id, series_id, chapter_id, counted_at, duration_seconds, max_scroll_percent, linear_scroll_percent, active_seconds
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(createId(), user.uid, seriesId, chapterId, nowIso(), durationSeconds, maxScrollPercent, linearScrollPercent, activeSeconds);
    }

    db.prepare(
      `UPDATE users
       SET read_chapters_count = read_chapters_count + 1,
           read_series_count = read_series_count + ?,
           daily_reading_points = daily_reading_points + ?,
           updated_at = ?
       WHERE id = ?`,
    ).run(hasReadSeriesBefore ? 0 : 1, getReaderRewardPoints(seriesRow.type), nowIso(), user.uid);
    rewardSeriesContributors(seriesRow, getCreatorRewardPoints(seriesRow.type));
    db.prepare('UPDATE chapters SET read_count = read_count + 1, updated_at = ? WHERE id = ?').run(nowIso(), chapterId);
    syncSeriesReadCount(seriesId);
    recalcUserTier(user.uid);
  }

  res.json({
    ok: true,
    counted: canCountRead,
    reason: canCountRead
      ? ''
      : isTooFast
        ? 'Okuma cok hizli gorundugu icin sayilmadi.'
      : countedRecently
        ? 'Bu bolum son 30 gunde zaten sayildi.'
        : 'Okuma kosullari tamamlanmadi.',
  });
});

router.get('/users/me', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  clearExpiredUserCosmetics(user.uid);
  res.json({ user: mapUser(db.prepare('SELECT * FROM users WHERE id = ?').get(user.uid)) });
});

router.get('/users/:uid/public-profile', (req, res) => {
  const uid = req.params.uid;
  if (!uid) return res.status(400).json({ error: 'Eksik parametre' });
  clearExpiredUserCosmetics(uid);
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(uid);
  if (!row) return res.status(404).json({ error: 'Kullanici bulunamadi' });
  const user = mapUser(row);
  const publicUser = {
    uid: user.uid,
    displayName: user.displayName,
    photoURL: user.photoURL,
    roles: user.roles,
    bio: user.bio,
    createdAt: user.createdAt,
    followingCount: user.followingCount,
    readSeriesCount: user.readSeriesCount,
    readChaptersCount: user.readChaptersCount,
    tierSlug: user.tierSlug,
    activeAvatarEffect: user.activeAvatarEffect,
    activeNickEffect: user.activeNickEffect,
    activeTextEffect: user.activeTextEffect,
    activeProfileCover: user.activeProfileCover,
    isBanned: user.isBanned
  };
  res.json({ user: publicUser });
});


router.get('/users/role-directory', requireUser, (_req, res) => {
  const items = (listUsersStmt.all() as any[]).map(mapUser).map((item: any) => ({
    uid: item.uid,
    displayName: item.displayName,
    photoURL: item.photoURL,
    roles: item.roles,
  }));
  res.json({ items });
});

router.get('/me/store-items', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  clearExpiredUserCosmetics(user.uid);
  const items = db.prepare('SELECT * FROM user_store_items WHERE user_id = ? ORDER BY purchased_at DESC').all(user.uid) as any[];
  const storeConfig = parseStoreConfig();
  res.json({
      items: items.map((item) => ({
        id: item.id,
        itemId: item.item_id,
        type: item.item_type,
        title: item.title,
        assetUrl: item.asset_url,
        effectClass: item.effect_class || '',
        purchasedAt: item.purchased_at,
        expiresAt: item.expires_at || null,
        isActive: Boolean(item.is_active),
        price: Number((storeConfig.catalogItems || []).find((entry: any) => entry.id === item.item_id)?.price || 0),
      })),
    });
  });

router.post('/store/purchase', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  clearExpiredUserCosmetics(user.uid);
  const itemId = String(req.body?.itemId || '').trim();
  const storeConfig = parseStoreConfig();
  const item = (storeConfig.catalogItems || []).find((entry: any) => entry.id === itemId && entry.enabled);
  if (!item) {
    res.status(404).json({ error: 'Urun bulunamadi.' });
    return;
  }
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(user.uid) as any;
  
  if (item.type === 'profile_cover_gif' && !canUsePremiumGifCover(user.uid)) {
    res.status(403).json({ error: 'Hareketli (GIF) arkaplanlari almaniz icin oncelikle Premium veya Premium+ uye olmaniz gerekir.' });
    return;
  }

  const durationPackage = String(req.body?.durationPackage || '').trim();
  
  let price = Number(item.price || 0);
  let durationDays = Number(item.durationDays || 7); // Default to 7 as per user request

  if (durationPackage) {
    if (durationPackage === 'monthly') {
      price *= 4;
      durationDays = 30;
    } else if (durationPackage === '3month') {
      price *= 10;
      durationDays = 90;
    } else if (durationPackage === 'yearly') {
      price *= 50;
      durationDays = 365;
    } else if (durationPackage === 'weekly') {
      price *= 1;
      durationDays = 7;
    }
  }

  const existingInventory = db.prepare('SELECT * FROM user_store_items WHERE user_id = ? AND item_id = ? ORDER BY purchased_at DESC LIMIT 1').get(user.uid, item.id) as any;
  
  if (existingInventory) {
    if (!durationDays && !item.durationDays) {
      res.status(400).json({ error: 'Bu urune zaten sahipsiniz.' });
      return;
    }
    // Item expires, so extend it
    if (Number(userRow.coin_balance || 0) < price) {
      res.status(400).json({ error: 'Yeterli puan yok.' });
      return;
    }
    const now = nowIso();
    const currentExpiry = existingInventory.expires_at ? new Date(existingInventory.expires_at) : new Date();
    const baseDate = currentExpiry > new Date(now) ? currentExpiry : new Date(now);
    const newExpiresAt = new Date(baseDate.getTime() + Number(durationDays || item.durationDays) * DAY_MS).toISOString();
    
    db.prepare('UPDATE users SET coin_balance = coin_balance - ?, updated_at = ? WHERE id = ?').run(price, now, user.uid);
    db.prepare('UPDATE user_store_items SET expires_at = ?, is_active = 1, updated_at = ? WHERE id = ?').run(newExpiresAt, now, existingInventory.id);
    activateStoreItemForUser(user.uid, item);
    res.json({ ok: true, user: mapUser(db.prepare('SELECT * FROM users WHERE id = ?').get(user.uid)) });
    return;
  }

  if (Number(userRow.coin_balance || 0) < price) {
    res.status(400).json({ error: 'Yeterli puan yok.' });
    return;
  }
  const now = nowIso();
  const expiresAt = (durationDays || item.durationDays) ? new Date(Date.now() + Number(durationDays || item.durationDays) * DAY_MS).toISOString() : null;
  db.prepare('UPDATE users SET coin_balance = coin_balance - ?, updated_at = ? WHERE id = ?').run(price, now, user.uid);
  db.prepare('INSERT INTO user_store_items (id, user_id, item_id, item_type, title, asset_url, effect_class, purchased_at, expires_at, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)')
      .run(createId(), user.uid, item.id, item.type, item.title, item.assetUrl || '', item.effectClass || '', now, expiresAt, now, now);
  
  activateStoreItemForUser(user.uid, item);
  res.json({ ok: true, user: mapUser(db.prepare('SELECT * FROM users WHERE id = ?').get(user.uid)) });
});

router.post('/store/activate', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  clearExpiredUserCosmetics(user.uid);
  const inventoryId = String(req.body?.inventoryId || '').trim();
  const owned = db.prepare('SELECT * FROM user_store_items WHERE id = ? AND user_id = ?').get(inventoryId, user.uid) as any;
  if (!owned) {
    res.status(404).json({ error: 'Urun envanterde bulunamadi.' });
    return;
  }
  if (owned.expires_at && owned.expires_at <= nowIso()) {
    res.status(400).json({ error: 'Bu urunun suresi dolmus.' });
    return;
  }
  const storeConfig = parseStoreConfig();
  const catalogItem = (storeConfig.catalogItems || []).find((entry: any) => entry.id === owned.item_id);
  
  if (owned.item_type === 'profile_cover_gif' && !canUsePremiumGifCover(user.uid)) {
    res.status(403).json({ error: 'Hareketli (GIF) profil arkaplanlarini sadece Premium veya Premium+ paket sahipleri aktive edebilir.' });
    return;
  }

  const item = {
    id: owned.item_id,
    type: owned.item_type,
    title: owned.title,
    assetUrl: owned.asset_url || catalogItem?.assetUrl || '',
    effectClass: owned.effect_class || catalogItem?.effectClass || '',
  };
  activateStoreItemForUser(user.uid, item);
  db.prepare('UPDATE user_store_items SET is_active = 1, updated_at = ? WHERE id = ?').run(nowIso(), owned.id);
  res.json({ ok: true, user: mapUser(db.prepare('SELECT * FROM users WHERE id = ?').get(user.uid)) });
});

router.post('/store/deactivate', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const inventoryId = String(req.body?.inventoryId || '').trim();
  const owned = db.prepare('SELECT * FROM user_store_items WHERE id = ? AND user_id = ?').get(inventoryId, user.uid) as any;
  if (!owned) {
    res.status(404).json({ error: 'Urun envanterde bulunamadi.' });
    return;
  }
  
  const now = nowIso();
  db.prepare('UPDATE user_store_items SET is_active = 0, updated_at = ? WHERE id = ?').run(now, owned.id);
  
  // Tablodan kullanıcının aktif donanım bilgisini sil
  const reset = {
    avatar: ['avatar_effect'],
    nick: ['nick_effect'],
    text: ['text_effect'],
    cover: ['profile_cover', 'profile_cover_gif'],
  };
  
  if (reset.avatar.includes(owned.item_type)) db.prepare('UPDATE users SET active_avatar_effect = NULL, updated_at = ? WHERE id = ?').run(now, user.uid);
  if (reset.nick.includes(owned.item_type)) db.prepare('UPDATE users SET active_nick_effect = NULL, updated_at = ? WHERE id = ?').run(now, user.uid);
  if (reset.text.includes(owned.item_type)) db.prepare('UPDATE users SET active_text_effect = NULL, updated_at = ? WHERE id = ?').run(now, user.uid);
  if (reset.cover.includes(owned.item_type)) db.prepare('UPDATE users SET active_profile_cover = NULL, updated_at = ? WHERE id = ?').run(now, user.uid);
  
  res.json({ ok: true, user: mapUser(db.prepare('SELECT * FROM users WHERE id = ?').get(user.uid)) });
});

router.delete('/me/store-items/:id', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const inventoryId = req.params.id;
  const owned = db.prepare('SELECT * FROM user_store_items WHERE id = ? AND user_id = ?').get(inventoryId, user.uid) as any;
  if (!owned) {
    res.status(404).json({ error: 'Urun envanterde bulunamadi.' });
    return;
  }
  
  // Deactivate if active before deletion
  if (owned.is_active) {
    const now = nowIso();
    const reset = {
      avatar: ['avatar_effect'],
      nick: ['nick_effect'],
      text: ['text_effect'],
      cover: ['profile_cover', 'profile_cover_gif'],
    };
    if (reset.avatar.includes(owned.item_type)) db.prepare('UPDATE users SET active_avatar_effect = NULL, updated_at = ? WHERE id = ?').run(now, user.uid);
    if (reset.nick.includes(owned.item_type)) db.prepare('UPDATE users SET active_nick_effect = NULL, updated_at = ? WHERE id = ?').run(now, user.uid);
    if (reset.text.includes(owned.item_type)) db.prepare('UPDATE users SET active_text_effect = NULL, updated_at = ? WHERE id = ?').run(now, user.uid);
    if (reset.cover.includes(owned.item_type)) db.prepare('UPDATE users SET active_profile_cover = NULL, updated_at = ? WHERE id = ?').run(now, user.uid);
  }

  db.prepare('DELETE FROM user_store_items WHERE id = ?').run(inventoryId);
  res.json({ ok: true });
});

router.get('/me/inbox', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const kind = typeof req.query.kind === 'string' ? req.query.kind : '';
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
  let items = (listInboxByUserStmt.all(user.uid, limit) as any[]).map(mapInboxItem);
  if (kind === 'notification' || kind === 'message') {
    items = items.filter((item) => item.kind === kind);
  }
  const unreadCount = items.filter((item) => !item.isRead).length;
  res.json({ items, unreadCount });
});

router.post('/me/inbox/:id/read', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  db.prepare('UPDATE inbox_items SET is_read = 1, read_at = ? WHERE id = ? AND user_id = ?').run(nowIso(), req.params.id, user.uid);
  res.json({ ok: true });
});

router.post('/me/inbox/read-all', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const kind = typeof req.body?.kind === 'string' ? req.body.kind : '';
  if (kind === 'notification' || kind === 'message') {
    db.prepare('UPDATE inbox_items SET is_read = 1, read_at = ? WHERE user_id = ? AND kind = ?').run(nowIso(), user.uid, kind);
  } else {
    db.prepare('UPDATE inbox_items SET is_read = 1, read_at = ? WHERE user_id = ?').run(nowIso(), user.uid);
  }
  res.json({ ok: true });
});

router.patch('/users/me', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const updated = updateOwnProfile(user.uid, {
    displayName: String(req.body?.displayName || user.displayName),
    photoURL: String(req.body?.photoURL || user.photoURL),
    bio: String(req.body?.bio || user.bio || ''),
  });
  res.json({ user: updated });
});

router.get('/admin/users', requireAdmin, (_req, res) => {
  res.json({ items: listUsersStmt.all().map(mapUser) });
});

router.patch('/admin/users/:id', requireAdmin, (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as any;
  const actingUser = getSessionUser(req)!;
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (target.id === actingUser.uid && req.body?.isBanned) {
    res.status(400).json({ error: 'You cannot ban your own account.' });
    return;
  }
  if (JSON.parse(target.roles_json || '[]').includes('admin') && req.body?.isBanned) {
    res.status(400).json({ error: 'Admins cannot receive a general ban.' });
    return;
  }
  if (JSON.parse(target.roles_json || '[]').includes('admin') && Object.prototype.hasOwnProperty.call(req.body || {}, 'deleteScheduledFor')) {
    res.status(400).json({ error: 'Admins cannot be deleted.' });
    return;
  }

  const hasOwn = (key: string) => Object.prototype.hasOwnProperty.call(req.body || {}, key);
  const roles = Array.isArray(req.body?.roles) && req.body.roles.length ? req.body.roles : JSON.parse(target.roles_json || '["Ã¼ye"]');
  const previousIsBanned = Boolean(target.is_banned);
  const previousCommentBanUntil = target.comment_ban_until || null;
  const previousReviewBanUntil = target.review_ban_until || null;
  const previousBanIpsJson = target.ban_ip_addresses_json || '[]';
  const previousDeleteScheduledFor = target.delete_scheduled_for || null;
  const nextIsBanned = hasOwn('isBanned') ? Boolean(req.body?.isBanned) : previousIsBanned;
  const nextCommentBanUntil = hasOwn('commentBanUntil') ? req.body?.commentBanUntil ?? null : previousCommentBanUntil;
  const nextReviewBanUntil = hasOwn('reviewBanUntil') ? req.body?.reviewBanUntil ?? null : previousReviewBanUntil;
  const nextDeleteScheduledFor = hasOwn('deleteScheduledFor') ? req.body?.deleteScheduledFor ?? null : previousDeleteScheduledFor;
  let knownIps: string[] = [];
  try {
    knownIps = JSON.parse(target.login_ip_addresses_json || '[]');
  } catch {}
  const nextBanIpsJson = hasOwn('isBanned') ? json(nextIsBanned ? knownIps : []) : previousBanIpsJson;
  db.prepare(
    `UPDATE users
     SET roles_json = ?, is_banned = ?, ban_ip_addresses_json = ?, comment_ban_until = ?, review_ban_until = ?, updated_at = ?, delete_scheduled_for = ?
     WHERE id = ?`,
  ).run(
    json(roles),
    nextIsBanned ? 1 : 0,
    nextBanIpsJson,
    nextCommentBanUntil,
    nextReviewBanUntil,
    nowIso(),
    nextDeleteScheduledFor,
    req.params.id,
  );

  const banMessages = [
    previousIsBanned !== nextIsBanned
      ? nextIsBanned
        ? 'Hesabina genel erisim engeli uygulandi.'
        : 'Hesabindaki genel erisim engeli kaldirildi.'
      : '',
    describeBanState('Yorum', previousCommentBanUntil, nextCommentBanUntil),
    describeBanState('Inceleme', previousReviewBanUntil, nextReviewBanUntil),
  ].filter(Boolean);

  if (banMessages.length > 0) {
    createInboxItem({
      userId: req.params.id,
      kind: 'message',
      category: 'ban_update',
      title: 'Hesap durumun guncellendi',
      body: banMessages.join(' '),
      linkUrl: '/profile?tab=settings',
      metadata: {
        isBanned: nextIsBanned,
        commentBanUntil: nextCommentBanUntil,
        reviewBanUntil: nextReviewBanUntil,
      },
    });
  }

  res.json({ user: mapUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id)) });
});

router.get('/admin/reports', requireAdmin, (_req, res) => {
  res.json({ items: listReportsStmt.all().map(mapReport) });
});

router.patch('/admin/reports/:id', requireAdmin, (req, res) => {
  db.prepare('UPDATE reports SET status = ? WHERE id = ?').run(String(req.body?.status || 'pending'), req.params.id);
  res.json({ report: mapReport(db.prepare('SELECT * FROM reports WHERE id = ?').get(req.params.id)) });
});

router.get('/admin/comments', requireAdmin, (_req, res) => {
  res.json({ items: listCommentsStmt.all().map(mapComment) });
});

router.get('/admin/pages', requireAdmin, (_req, res) => {
  res.json({ items: (listCustomPagesStmt.all() as any[]).map(mapCustomPage) });
});

router.post('/admin/pages', requireAdmin, (req, res) => {
  const id = createId();
  const input = req.body || {};
  const now = nowIso();
  db.prepare(
    `INSERT INTO custom_pages (id, title, slug, location, content_type, body, table_json, is_published, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    String(input.title || '').trim() || 'Yeni Sayfa',
    String(input.slug || '').trim().toLowerCase(),
    ['header', 'footer', 'nav'].includes(String(input.location || 'footer')) ? String(input.location) : 'footer',
    String(input.contentType || 'text') === 'table' ? 'table' : 'text',
    String(input.body || ''),
    json(parseBodyArray(input.table)),
    input.isPublished === false ? 0 : 1,
    Number(input.sortOrder || 0),
    now,
    now,
  );
  res.status(201).json({ page: mapCustomPage(findCustomPageById.get(id)) });
});

router.patch('/admin/pages/:id', requireAdmin, (req, res) => {
  const existing = findCustomPageById.get(req.params.id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Page not found.' });
    return;
  }
  const input = req.body || {};
  db.prepare(
    `UPDATE custom_pages
     SET title = ?, slug = ?, location = ?, content_type = ?, body = ?, table_json = ?, is_published = ?, sort_order = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    String(input.title ?? existing.title).trim() || 'Yeni Sayfa',
    String(input.slug ?? existing.slug).trim().toLowerCase(),
    ['header', 'footer', 'nav'].includes(String(input.location ?? existing.location)) ? String(input.location ?? existing.location) : 'footer',
    String(input.contentType ?? existing.content_type) === 'table' ? 'table' : 'text',
    String(input.body ?? existing.body ?? ''),
    json(parseBodyArray(input.table ?? JSON.parse(existing.table_json || '[]'))),
    input.isPublished === undefined ? existing.is_published : input.isPublished ? 1 : 0,
    Number(input.sortOrder ?? existing.sort_order ?? 0),
    nowIso(),
    req.params.id,
  );
  res.json({ page: mapCustomPage(findCustomPageById.get(req.params.id)) });
});

router.delete('/admin/pages/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM custom_pages WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

router.get('/tags', (_req, res) => {
  res.json({ items: listTagsStmt.all().map(mapTag) });
});

router.post('/tags', requireAdmin, (req, res) => {
  const type = req.body?.type === 'hashtag' ? 'hashtag' : 'category';
  const rawName = String(req.body?.name || '').trim();
  const slug = slugifyTag(rawName);
  if (!slug) {
    res.status(400).json({ error: 'Tag name is required.' });
    return;
  }
  const normalizedName = formatTagName(rawName, type);
  const existing = db.prepare('SELECT * FROM tags WHERE type = ? AND slug = ?').get(type, slug) as any;
  if (existing) {
    res.json({ tag: mapTag(existing) });
    return;
  }
  const id = createId();
  db.prepare('INSERT INTO tags (id, name, type, slug, created_at) VALUES (?, ?, ?, ?, ?)').run(id, normalizedName, type, slug, nowIso());
  res.status(201).json({ tag: mapTag(db.prepare('SELECT * FROM tags WHERE id = ?').get(id)) });
});

router.delete('/tags/:id', requireAdmin, (req, res) => {
  const seriesRows = db.prepare('SELECT id, category_ids_json, tag_ids_json, tags_json FROM series').all() as any[];
  const updateSeriesTagsStmt = db.prepare('UPDATE series SET category_ids_json = ?, tag_ids_json = ?, tags_json = ?, updated_at = ? WHERE id = ?');
  for (const row of seriesRows) {
    const nextCategoryIds = parseJsonIds(row.category_ids_json).filter((id) => id !== req.params.id);
    const nextTagIds = parseJsonIds(row.tag_ids_json).filter((id) => id !== req.params.id);
    if (nextCategoryIds.length !== parseJsonIds(row.category_ids_json).length || nextTagIds.length !== parseJsonIds(row.tag_ids_json).length) {
      const names = [...nextCategoryIds, ...nextTagIds].length
        ? (db
            .prepare(`SELECT name FROM tags WHERE id IN (${[...nextCategoryIds, ...nextTagIds].map(() => '?').join(', ')})`)
            .all(...[...nextCategoryIds, ...nextTagIds]) as Array<{ name: string }>)
            .map((item) => item.name)
        : [];
      updateSeriesTagsStmt.run(json(nextCategoryIds), json(nextTagIds), json(names), nowIso(), row.id);
    }
  }
  db.prepare('DELETE FROM tags WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

router.get('/admin/dashboard', requireAdmin, (_req, res) => {
  const totalUsers = Number((db.prepare('SELECT COUNT(*) AS count FROM users').get() as any).count);
  const totalSeries = Number((db.prepare('SELECT COUNT(*) AS count FROM series').get() as any).count);
  const totalChapters = Number((db.prepare('SELECT COUNT(*) AS count FROM chapters').get() as any).count);
  const totalViews = Number((db.prepare('SELECT COALESCE(SUM(view_count),0) AS count FROM series').get() as any).count);
  res.json({
    stats: {
      totalUsers,
      totalSeries,
      totalChapters,
      totalViews,
      activeUsers: totalUsers,
      newChapters: totalChapters,
    },
  });
});

router.get('/admin/tier-settings', requireAdmin, (_req, res) => {
  const items = (listTierSettingsStmt.all() as any[]).map((row) => ({
    id: row.id,
    slug: row.slug,
    label: row.label,
    minSeries: Number(row.min_series || 0),
    minChapters: Number(row.min_chapters || 0),
    roles: parseStringArray(row.roles_json),
    sortOrder: Number(row.sort_order || 0),
  }));
  res.json({ items });
});

router.put('/admin/tier-settings', requireAdmin, (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  const updateStmt = db.prepare(
    `UPDATE tier_settings
     SET label = ?, min_series = ?, min_chapters = ?, roles_json = ?, sort_order = ?, updated_at = ?
     WHERE id = ?`,
  );
  items.forEach((item: any) => {
    updateStmt.run(
      String(item.label || item.slug || ''),
      Number(item.minSeries || 0),
      Number(item.minChapters || 0),
      json([...new Set(parseBodyArray(item.roles).map(String).filter(Boolean))]),
      Number(item.sortOrder || 0),
      nowIso(),
      String(item.id),
    );
  });
  const nextItems = (listTierSettingsStmt.all() as any[]).map((row) => ({
    id: row.id,
    slug: row.slug,
    label: row.label,
    minSeries: Number(row.min_series || 0),
    minChapters: Number(row.min_chapters || 0),
    roles: parseStringArray(row.roles_json),
    sortOrder: Number(row.sort_order || 0),
  }));
  res.json({ items: nextItems });
});

router.get('/admin/contact-messages', requireAdmin, (_req, res) => {
  const items = (db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 50').all() as any[]).map(mapContactMessage);
  res.json({ items });
});

router.delete('/admin/contact-messages/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM contact_messages WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

router.post('/admin/contact-messages/:id/process', requireAdmin, (req, res) => {
  const { status, bonusPoints, replyMessage, jsCode } = req.body as { status: string; bonusPoints?: number; replyMessage?: string; jsCode?: string };
  const messageId = req.params.id;

  try {
    const contactMessageRow = db.prepare('SELECT user_id, subject, status FROM contact_messages WHERE id = ?').get(messageId) as { user_id?: string | null; subject: string; status: string } | undefined;
    if (!contactMessageRow) {
      res.status(404).json({ error: 'Iletisim mesaji bulunamadi.' });
      return;
    }
    if (!['unread', 'read'].includes(String(contactMessageRow.status))) {
      res.status(409).json({ error: 'Bu iletisim mesaji zaten tamamlanmis.' });
      return;
    }

    const nextStatus = ['unread', 'read', 'replied', 'approved', 'rejected'].includes(String(status))
      ? String(status)
      : 'read';
    const trimmedReply = String(replyMessage || '').trim();
    const normalizedBonusPoints = Math.max(0, Math.floor(Number(bonusPoints || 0)));

    db.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').run(nextStatus, messageId);

    if (contactMessageRow.user_id) {
      if (trimmedReply) {
        createInboxItem({
          userId: contactMessageRow.user_id,
          kind: 'message',
          category: 'contact_reply',
          title: `Iletisim talebiniz hakkinda: ${contactMessageRow.subject}`,
          body: trimmedReply,
          linkUrl: '/inbox?kind=message',
          jsCode: jsCode || null,
        });
      }

      if (normalizedBonusPoints > 0) {
        db.prepare('UPDATE users SET coin_balance = coin_balance + ?, updated_at = ? WHERE id = ?').run(
          normalizedBonusPoints,
          nowIso(),
          contactMessageRow.user_id,
        );
        createInboxItem({
          userId: contactMessageRow.user_id,
          kind: 'notification',
          category: 'reward',
          title: 'Iletisim mesajiniz icin odul tanimlandi',
          body: `Iletisim mesajiniz sonrasinda hesabina ${normalizedBonusPoints} puan eklendi.`,
          linkUrl: '/profile',
          bonusPoints: normalizedBonusPoints,
        });
      }
    }

    res.json({ success: true });
    return;

    const contactMsg = db.prepare('SELECT user_id, subject FROM contact_messages WHERE id = ?').get(messageId) as { user_id?: string; subject: string };
    
    db.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').run(status, messageId);

    if (contactMsg?.user_id) {
      const userId = contactMsg.user_id;

      // 1. Reply Message
      if (replyMessage) {
        db.prepare('INSERT INTO inbox_items (id, user_id, kind, category, title, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
          crypto.randomUUID(), userId, 'message', 'contact_reply', `İletişim Talebiniz Hakkında: ${contactMsg.subject}`, replyMessage, new Date().toISOString()
        );
      }

      // 2. Bonus Points
      if (bonusPoints && bonusPoints > 0) {
        db.prepare('UPDATE users SET coin_balance = coin_balance + ? WHERE id = ?').run(bonusPoints, userId);
        db.prepare('INSERT INTO inbox_items (id, user_id, kind, category, title, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
          crypto.randomUUID(), userId, 'notification', 'reward', 'Tebrikler! Ödül Kazandınız', `İletişim mesajınız olumlu sonuçlandığı için hesabınıza ${bonusPoints} puan eklendi.`, new Date().toISOString()
        );
      }
    }

    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/admin/bulk-message', requireAdmin, (req, res) => {
  const { title, body, kind, category, targetRoles, bonusPoints, jsCode } = req.body as { 
    title: string; 
    body: string; 
    kind: string; 
    category: string;
    targetRoles?: string[];
    bonusPoints?: number;
    jsCode?: string;
  };

  if (!title || !body) return res.status(400).json({ error: 'Başlık ve içerik zorunludur' });

  try {
    let users = db.prepare('SELECT id, roles_json FROM users').all() as { id: string; roles_json: string }[];
    
    // Filter by roles if specified
    if (targetRoles && targetRoles.length > 0) {
      users = users.filter((u) => {
        const roles = parseStringArray(u.roles_json);
        return targetRoles.some((tr) => roles.includes(tr));
      });
    }

    const stmt = db.prepare('INSERT INTO inbox_items (id, user_id, kind, category, title, body, js_code, bonus_points, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    const pointsStmt = db.prepare('UPDATE users SET coin_balance = coin_balance + ?, updated_at = ? WHERE id = ?');
    const now = new Date().toISOString();

    for (const user of users) {
      const inboxId = createId();
      stmt.run(inboxId, user.id, kind || 'notification', category || 'announcement', title, body, jsCode || null, bonusPoints || 0, now);
      
      if (bonusPoints && bonusPoints > 0) {
        pointsStmt.run(bonusPoints, now, user.id);
      }
    }

    res.json({ success: true, count: users.length });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/admin/security-logs', requireAdmin, (_req, res) => {
  const items = (db.prepare('SELECT * FROM security_logs ORDER BY updated_at DESC LIMIT 200').all() as any[]).map((row) => ({
    id: row.id,
    type: row.type,
    ip: row.ip,
    userId: row.user_id || null,
    details: row.details,
    userAgent: row.user_agent || '',
    count: Number(row.count || 1),
    updatedAt: row.updated_at,
    createdAt: row.created_at,
  }));
  res.json({ items });
});

router.get('/admin/banned-ips', requireAdmin, (_req, res) => {
  const items = (db.prepare('SELECT * FROM banned_ips ORDER BY created_at DESC').all() as any[]).map((row) => ({
    ip: row.ip,
    reason: row.reason || '',
    createdAt: row.created_at,
    activityLogJson: row.activity_log_json || '[]',
  }));
  res.json({ items });
});

router.delete('/admin/banned-ips/:ip', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM banned_ips WHERE ip = ?').run(req.params.ip);
  res.json({ success: true });
});

router.get('/admin/login-attempts', requireAdmin, (_req, res) => {
  const items = Array.from(loginAttempts.entries()).map(([key, record]) => {
    const [scope, ip] = key.includes(':') ? key.split(/:(.+)/) : ['auth', key];
    return {
      key,
      scope,
      ip,
      count: record.count,
      windowStartedAt: new Date(record.windowStartedAt).toISOString(),
      blockedUntil: record.blockedUntil ? new Date(record.blockedUntil).toISOString() : null,
    };
  }).sort((a, b) => new Date(b.windowStartedAt).getTime() - new Date(a.windowStartedAt).getTime());
  res.json({ items });
});

router.delete('/admin/login-attempts', requireAdmin, (req, res) => {
  const { ip, key } = req.body as { ip?: string; key?: string };
  if (key) {
    loginAttempts.delete(key);
  } else if (ip) {
    Array.from(loginAttempts.keys())
      .filter((entryKey) => entryKey === ip || entryKey.endsWith(`:${ip}`))
      .forEach((entryKey) => loginAttempts.delete(entryKey));
  } else {
    loginAttempts.clear();
  }
  res.json({ success: true });
});

// ==== SOCİAL & Pofiles API ====
router.post('/users/follow/:id', (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const targetId = req.params.id;
  const userId = user.uid;
  if (targetId === userId) return res.status(400).json({ error: 'Kendinizi takip edemezsiniz.' });
  try {
    db.prepare('INSERT OR IGNORE INTO user_follows (follower_id, following_id, created_at) VALUES (?, ?, ?)').run(userId, targetId, new Date().toISOString());
    db.exec('UPDATE users SET following_count = (SELECT COUNT(*) FROM user_follows WHERE follower_id = users.id)');
    db.exec('UPDATE users SET followers_count = (SELECT COUNT(*) FROM user_follows WHERE following_id = users.id)');
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/users/follow/:id', (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const targetId = req.params.id;
  const userId = user.uid;
  try {
    db.prepare('DELETE FROM user_follows WHERE follower_id = ? AND following_id = ?').run(userId, targetId);
    db.exec('UPDATE users SET following_count = (SELECT COUNT(*) FROM user_follows WHERE follower_id = users.id)');
    db.exec('UPDATE users SET followers_count = (SELECT COUNT(*) FROM user_follows WHERE following_id = users.id)');
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/users/block/:id', (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const targetId = req.params.id;
  const userId = user.uid;
  if (targetId === userId) return res.status(400).json({ error: 'Kendinizi engelleyemezsiniz.' });
  try {
    const row = db.prepare('SELECT blocked_users_json FROM users WHERE id = ?').get(userId) as { blocked_users_json: string };
    const list = JSON.parse(row.blocked_users_json || '[]');
    if (!list.includes(targetId)) list.push(targetId);
    db.prepare('UPDATE users SET blocked_users_json = ? WHERE id = ?').run(JSON.stringify(list), userId);
    res.json({ success: true, blockedUsers: list });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/users/block/:id', (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const targetId = req.params.id;
  const userId = user.uid;
  try {
    const row = db.prepare('SELECT blocked_users_json FROM users WHERE id = ?').get(userId) as { blocked_users_json: string };
    const list = JSON.parse(row.blocked_users_json || '[]').filter((id: string) => id !== targetId);
    db.prepare('UPDATE users SET blocked_users_json = ? WHERE id = ?').run(JSON.stringify(list), userId);
    res.json({ success: true, blockedUsers: list });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/store/gift', (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const { recipientId, itemId } = req.body;
  const buyerId = user.uid;
  if (buyerId === recipientId) return res.status(400).json({ error: 'Kendinize hediye gönderemezsiniz.' });
  try {
    const recipient = db.prepare('SELECT id FROM users WHERE id = ?').get(String(recipientId || '').trim()) as { id: string } | undefined;
    if (!recipient) return res.status(404).json({ error: 'Hediye alicisi bulunamadi.' });
    const storeConfig = parseStoreConfig();
    const item = (storeConfig.catalogItems || []).find((entry: any) => entry.id === String(itemId || '').trim() && entry.enabled);
    if (!item) return res.status(404).json({ error: 'Urun bulunamadi.' });
    if (item.durationDays) return res.status(400).json({ error: 'Sureli urunler hediye edilemez.' });

    const cost = Number(item.price || 0);
    if (!Number.isFinite(cost) || cost < 0) return res.status(400).json({ error: 'Gecersiz urun fiyati.' });
    const buyer = db.prepare('SELECT coin_balance FROM users WHERE id = ?').get(buyerId) as { coin_balance: number };
    if (buyer.coin_balance < cost) return res.status(400).json({ error: 'Yetersiz bakiye.' });
    
    db.prepare('UPDATE users SET coin_balance = coin_balance - ? WHERE id = ?').run(cost, buyerId);
    
    // Add item to targets inventory
    db.prepare('INSERT OR IGNORE INTO user_store_items (id, user_id, item_id, item_type, purchased_at) VALUES (?, ?, ?, ?, ?)').run(
      crypto.randomUUID(), recipient.id, item.id, item.type, new Date().toISOString()
    );

    // Notify target
    db.prepare('INSERT INTO inbox_items (id, user_id, category, title, body, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      crypto.randomUUID(), recipient.id, 'notification', 'Yeni Hediye!', 'Bir kullanıcı sana mağazadan hediye gönderdi. Profilinden eşyayı kullanabilirsin.', new Date().toISOString()
    );
    res.json({ success: true });
  } catch(error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/feed', (req, res) => {
  const user = getSessionUser(req);
  const filter = String(req.query.filter || 'all');
  const targetId = String(req.query.userId || '');
  const userId = user?.uid;
  let sql = `
    SELECT
      p.id, p.user_id, p.content, p.attachment_url, p.likes, p.dislikes, p.liked_by_json, p.disliked_by_json, p.comment_count, p.created_at,
      u.display_name, u.photo_url, u.roles_json, u.active_avatar_effect, u.active_nick_effect, u.active_text_effect, u.tier_slug
    FROM posts p
    JOIN users u ON u.id = p.user_id
  `;
  const params: any[] = [];
  
  if (filter === 'following' && userId) {
    sql += ` WHERE p.user_id IN (SELECT following_id FROM user_follows WHERE follower_id = ?) OR u.roles_json LIKE '%admin%'`;
    params.push(userId);
  } else if (filter === 'user' && targetId) {
    sql += ` WHERE p.user_id = ?`;
    params.push(targetId);
  }
  
  sql += ' ORDER BY p.created_at DESC LIMIT 50';
  const rows = db.prepare(sql).all(...params) as any[];
  const posts = rows.map(r => ({
    id: r.id, userId: r.user_id, content: r.content, attachmentUrl: r.attachment_url,
    likes: r.likes, dislikes: r.dislikes,
    likedBy: JSON.parse(r.liked_by_json || '[]'),
    dislikedBy: JSON.parse(r.disliked_by_json || '[]'),
    commentCount: r.comment_count, createdAt: r.created_at,
    userName: r.display_name, userPhoto: r.photo_url,
    userRoles: JSON.parse(r.roles_json || '[]'),
    activeAvatarEffect: r.active_avatar_effect,
    activeNickEffect: r.active_nick_effect,
    activeTextEffect: r.active_text_effect,
    tierSlug: r.tier_slug
  }));
  res.json({ posts });
});

router.post('/posts', (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const { content, attachmentUrl } = req.body;
  const userId = user.uid;
  if (!content) return res.status(400).json({ error: 'İçerik boş olamaz' });
  const postId = crypto.randomUUID();
  try {
    db.prepare('INSERT INTO posts (id, user_id, content, attachment_url, created_at) VALUES (?, ?, ?, ?, ?)').run(
      postId, userId, content, attachmentUrl || null, new Date().toISOString()
    );
    
    // Notify followers
    const followers = db.prepare('SELECT follower_id FROM user_follows WHERE following_id = ?').all(userId) as any[];
    for(const f of followers) {
       db.prepare('INSERT INTO inbox_items (id, user_id, category, title, body, link_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
         crypto.randomUUID(), f.follower_id, 'notification', 'Yeni Gönderi', `Takip ettiğiniz ${user.displayName || 'Biri'} yeni bir gönderi paylaştı!`, '/feed', new Date().toISOString()
       );
    }

    res.json({ success: true, postId });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

const mapFeedPost = (row: any) => ({
  id: row.id,
  userId: row.user_id,
  content: row.content,
  attachmentUrl: row.attachment_url || null,
  likes: Number(row.likes || 0),
  dislikes: Number(row.dislikes || 0),
  likedBy: parseJsonIds(row.liked_by_json),
  dislikedBy: parseJsonIds(row.disliked_by_json),
  commentCount: Number(row.comment_count || 0),
  createdAt: row.created_at,
  userName: row.display_name || 'Biri',
  userPhoto: row.photo_url || '',
  userRoles: parseStringArray(row.roles_json),
  activeAvatarEffect: row.active_avatar_effect || null,
  activeNickEffect: row.active_nick_effect || null,
  activeTextEffect: row.active_text_effect || null,
  tierSlug: row.tier_slug || '',
});

const mapFeedPostComment = (row: any) => ({
  id: row.id,
  postId: row.post_id,
  userId: row.user_id,
  userName: row.display_name || 'Biri',
  userPhoto: row.photo_url || '',
  userRoles: parseStringArray(row.roles_json),
  activeAvatarEffect: row.active_avatar_effect || null,
  activeNickEffect: row.active_nick_effect || null,
  activeTextEffect: row.active_text_effect || null,
  content: row.content,
  parentId: row.parent_id || undefined,
  replyToUserId: row.reply_to_user_id || null,
  replyToUserName: row.reply_to_user_name || null,
  likes: Number(row.likes || 0),
  dislikes: Number(row.dislikes || 0),
  likedBy: parseJsonIds(row.liked_by_json),
  dislikedBy: parseJsonIds(row.disliked_by_json),
  createdAt: row.created_at,
});

router.post('/posts/:id/vote', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const postRow = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id) as any;
  if (!postRow) return res.status(404).json({ error: 'Gonderi bulunamadi.' });
  const mode = String(req.body?.mode || '');
  let likedBy = parseJsonIds(postRow.liked_by_json);
  let dislikedBy = parseJsonIds(postRow.disliked_by_json);
  let likes = Number(postRow.likes || 0);
  let dislikes = Number(postRow.dislikes || 0);

  if (mode === 'like') {
    if (likedBy.includes(user.uid)) {
      likedBy = likedBy.filter((id) => id !== user.uid);
      likes = Math.max(0, likes - 1);
    } else {
      likedBy = [...likedBy, user.uid];
      likes += 1;
      if (dislikedBy.includes(user.uid)) {
        dislikedBy = dislikedBy.filter((id) => id !== user.uid);
        dislikes = Math.max(0, dislikes - 1);
      }
    }
  } else if (mode === 'dislike') {
    if (dislikedBy.includes(user.uid)) {
      dislikedBy = dislikedBy.filter((id) => id !== user.uid);
      dislikes = Math.max(0, dislikes - 1);
    } else {
      dislikedBy = [...dislikedBy, user.uid];
      dislikes += 1;
      if (likedBy.includes(user.uid)) {
        likedBy = likedBy.filter((id) => id !== user.uid);
        likes = Math.max(0, likes - 1);
      }
    }
  } else {
    return res.status(400).json({ error: 'Gecersiz oy tipi.' });
  }

  db.prepare('UPDATE posts SET likes = ?, dislikes = ?, liked_by_json = ?, disliked_by_json = ? WHERE id = ?').run(
    likes,
    dislikes,
    json(likedBy),
    json(dislikedBy),
    req.params.id,
  );

  const row = db.prepare(`
    SELECT
      p.id, p.user_id, p.content, p.attachment_url, p.likes, p.dislikes, p.liked_by_json, p.disliked_by_json, p.comment_count, p.created_at,
      u.display_name, u.photo_url, u.roles_json, u.active_avatar_effect, u.active_nick_effect, u.active_text_effect, u.tier_slug
    FROM posts p
    JOIN users u ON u.id = p.user_id
    WHERE p.id = ?
  `).get(req.params.id);
  res.json({ post: mapFeedPost(row) });
});

router.delete('/posts/:id', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const postRow = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id) as any;
  if (!postRow) return res.status(404).json({ error: 'Gonderi bulunamadi.' });
  if (postRow.user_id !== user.uid && !user.roles.includes('admin')) {
    return res.status(403).json({ error: 'Bu gonderiyi silme yetkin yok.' });
  }
  db.prepare('DELETE FROM post_comments WHERE post_id = ?').run(req.params.id);
  db.prepare('DELETE FROM posts WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

router.get('/posts/:id/comments', (req, res) => {
  const items = db.prepare(`
      SELECT
        pc.*,
        u.display_name,
        u.photo_url,
        u.roles_json,
        u.active_avatar_effect,
        u.active_nick_effect,
        u.active_text_effect
      FROM post_comments pc
      LEFT JOIN users u ON u.id = pc.user_id
      WHERE pc.post_id = ?
      ORDER BY pc.created_at ASC
    `).all(req.params.id).map(mapFeedPostComment);
  res.json({ items });
});

router.post('/posts/:id/comments', requireCommentAccess, (req, res) => {
  const user = getSessionUser(req)!;
  const postRow = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id) as any;
  if (!postRow) return res.status(404).json({ error: 'Gonderi bulunamadi.' });
  const content = String(req.body?.content || '').trim();
  if (!content) return res.status(400).json({ error: 'Yorum bos olamaz.' });
  const parentId = req.body?.parentId ? String(req.body.parentId) : null;
  const parentRow = parentId ? (db.prepare('SELECT * FROM post_comments WHERE id = ? AND post_id = ?').get(parentId, req.params.id) as any) : null;
  const replyUserRow = parentRow?.user_id
    ? (db.prepare('SELECT id, display_name FROM users WHERE id = ?').get(parentRow.user_id) as { id: string; display_name: string } | undefined)
    : undefined;
  const id = createId();
  db.prepare(`
    INSERT INTO post_comments
    (id, post_id, user_id, content, parent_id, reply_to_user_id, reply_to_user_name, likes, dislikes, liked_by_json, disliked_by_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, '[]', '[]', ?)
  `).run(
    id,
    req.params.id,
    user.uid,
    content,
    parentRow?.parent_id || parentId,
    parentRow ? String(parentRow.user_id || '') : req.body?.replyToUserId ? String(req.body.replyToUserId) : null,
    parentRow ? String(replyUserRow?.display_name || req.body?.replyToUserName || '') : req.body?.replyToUserName ? String(req.body.replyToUserName) : null,
    nowIso(),
  );
  db.prepare('UPDATE posts SET comment_count = COALESCE((SELECT COUNT(*) FROM post_comments WHERE post_id = ?), 0) WHERE id = ?').run(req.params.id, req.params.id);

  if (parentRow && parentRow.user_id && parentRow.user_id !== user.uid) {
    createInboxItem({
      userId: String(parentRow.user_id),
      kind: 'notification',
      category: 'comment_reply',
      title: 'Akis yorumuna yanit geldi',
      body: `${user.displayName} sana yanit verdi.`,
      linkUrl: `/feed?post=${req.params.id}&comment=${id}`,
      metadata: {
        postId: req.params.id,
        commentId: id,
        repliedCommentId: parentRow.id,
      },
      dedupeKey: `post-reply:${id}`,
    });
  } else if (!parentRow && postRow.user_id && postRow.user_id !== user.uid) {
    createInboxItem({
      userId: String(postRow.user_id),
      kind: 'notification',
      category: 'post_comment',
      title: 'Gonderine yorum geldi',
      body: `${user.displayName} gonderine yorum yapti.`,
      linkUrl: `/feed?post=${req.params.id}&comment=${id}`,
      metadata: {
        postId: req.params.id,
        commentId: id,
      },
      dedupeKey: `post-comment:${id}`,
    });
  }

  const row = db.prepare(`
      SELECT
        pc.*,
        u.display_name,
        u.photo_url,
        u.roles_json,
        u.active_avatar_effect,
        u.active_nick_effect,
        u.active_text_effect
      FROM post_comments pc
      LEFT JOIN users u ON u.id = pc.user_id
      WHERE pc.id = ?
    `).get(id);
  res.status(201).json({ comment: mapFeedPostComment(row) });
});

router.post('/post-comments/:id/vote', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const commentRow = db.prepare('SELECT * FROM post_comments WHERE id = ?').get(req.params.id) as any;
  if (!commentRow) return res.status(404).json({ error: 'Yorum bulunamadi.' });
  const mode = String(req.body?.mode || '');
  let likedBy = parseJsonIds(commentRow.liked_by_json);
  let dislikedBy = parseJsonIds(commentRow.disliked_by_json);
  let likes = Number(commentRow.likes || 0);
  let dislikes = Number(commentRow.dislikes || 0);

  if (mode === 'like') {
    if (likedBy.includes(user.uid)) {
      likedBy = likedBy.filter((id) => id !== user.uid);
      likes = Math.max(0, likes - 1);
    } else {
      likedBy = [...likedBy, user.uid];
      likes += 1;
      if (dislikedBy.includes(user.uid)) {
        dislikedBy = dislikedBy.filter((id) => id !== user.uid);
        dislikes = Math.max(0, dislikes - 1);
      }
    }
  } else if (mode === 'dislike') {
    if (dislikedBy.includes(user.uid)) {
      dislikedBy = dislikedBy.filter((id) => id !== user.uid);
      dislikes = Math.max(0, dislikes - 1);
    } else {
      dislikedBy = [...dislikedBy, user.uid];
      dislikes += 1;
      if (likedBy.includes(user.uid)) {
        likedBy = likedBy.filter((id) => id !== user.uid);
        likes = Math.max(0, likes - 1);
      }
    }
  } else {
    return res.status(400).json({ error: 'Gecersiz oy tipi.' });
  }

  db.prepare('UPDATE post_comments SET likes = ?, dislikes = ?, liked_by_json = ?, disliked_by_json = ? WHERE id = ?').run(
    likes,
    dislikes,
    json(likedBy),
    json(dislikedBy),
    req.params.id,
  );
  const row = db.prepare(`
      SELECT
        pc.*,
        u.display_name,
        u.photo_url,
        u.roles_json,
        u.active_avatar_effect,
        u.active_nick_effect,
        u.active_text_effect
      FROM post_comments pc
      LEFT JOIN users u ON u.id = pc.user_id
      WHERE pc.id = ?
    `).get(req.params.id);
  res.json({ comment: mapFeedPostComment(row) });
});

router.delete('/post-comments/:id', requireUser, (req, res) => {
  const user = getSessionUser(req)!;
  const commentRow = db.prepare('SELECT * FROM post_comments WHERE id = ?').get(req.params.id) as any;
  if (!commentRow) return res.status(404).json({ error: 'Yorum bulunamadi.' });
  if (commentRow.user_id !== user.uid && !user.roles.includes('admin')) {
    return res.status(403).json({ error: 'Bu yorumu silme yetkin yok.' });
  }
  db.prepare('DELETE FROM post_comments WHERE parent_id = ?').run(req.params.id);
  db.prepare('DELETE FROM post_comments WHERE id = ?').run(req.params.id);
  db.prepare('UPDATE posts SET comment_count = COALESCE((SELECT COUNT(*) FROM post_comments WHERE post_id = ?), 0) WHERE id = ?').run(commentRow.post_id, commentRow.post_id);
  res.status(204).end();
});

export { router as dataRouter };
