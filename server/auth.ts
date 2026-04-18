import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { nanoid } from 'nanoid';
import { config } from './config';
import { db } from './database';
import { DEFAULT_SYSTEM_CONFIG, createId, createSecurityLog, mapUser, nowIso } from './dataService';
import { deleteR2Keys } from './r2Client';
import { extractAssetKey } from './uploadService';

const TOKEN_COOKIE = 'manga_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
const jwtSecretRaw =
  config.appJwtSecret || (process.env.NODE_ENV === 'production' ? '' : 'dev-insecure-local-only-secret');
const JWT_SECRET = new TextEncoder().encode(jwtSecretRaw);
const INITIAL_ADMIN_EMAILS = (process.env.INITIAL_ADMIN_EMAILS || '')
  .split(',')
  .map((item) => item.trim().toLowerCase())
  .filter(Boolean);

type UserRow = {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  photo_url: string;
  bio: string;
  roles_json: string;
  is_banned: number;
  ban_ip_addresses_json: string;
  login_ip_addresses_json: string;
  comment_ban_until: string | null;
  review_ban_until: string | null;
  chat_ban_until: string | null;
  following_count: number;
  read_series_count: number;
  read_chapters_count: number;
  daily_reading_points: number;
  creator_daily_points: number;
  coin_balance: number;
  tier_slug: string;
  active_avatar_effect?: string | null;
  active_nick_effect?: string | null;
  active_text_effect?: string | null;
  active_profile_cover?: string | null;
  last_points_settlement_at: string | null;
  created_at: string;
  updated_at: string;
};

export type SessionUser = ReturnType<typeof mapUser>;

export const findUserByEmail = db.prepare('SELECT * FROM users WHERE email = ?');
export const findUserById = db.prepare('SELECT * FROM users WHERE id = ?');
const findBannedUserByIp = db.prepare(`SELECT * FROM users WHERE is_banned = 1 AND ban_ip_addresses_json LIKE ? LIMIT 1`);

const createUserStmt = db.prepare(`
  INSERT INTO users (
    id, email, password_hash, display_name, photo_url, bio, roles_json,
    created_at, updated_at
  ) VALUES (
    @id, @email, @password_hash, @display_name, '', '', @roles_json,
    @created_at, @updated_at
  )
`);

const updateUserProfileStmt = db.prepare(`
  UPDATE users
  SET display_name = @display_name,
      photo_url = @photo_url,
      bio = @bio,
      updated_at = @updated_at
  WHERE id = @id
`);

const updateUserPasswordStmt = db.prepare(`
  UPDATE users
  SET password_hash = @password_hash,
      updated_at = @updated_at
  WHERE id = @id
`);

export const hashPassword = async (password: string) => bcrypt.hash(password, 12);
export const verifyPassword = async (password: string, hash: string) => bcrypt.compare(password, hash);

export const createSessionToken = async (user: SessionUser) =>
  new SignJWT({
    sub: user.uid,
    email: user.email,
    roles: user.roles,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(JWT_SECRET);

export const setSessionCookie = (res: Response, token: string) => {
  res.cookie(TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_SECONDS * 1000,
    path: '/',
  });
};

export const clearSessionCookie = (res: Response) => {
  res.clearCookie(TOKEN_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
};

export const registerUser = async (email: string, password: string, displayName: string) => {
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(password);
  const id = nanoid(24);
  const normalizedEmail = email.toLowerCase().trim();
  const userCount = Number((db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number }).count);
  const roles =
    userCount === 0 || INITIAL_ADMIN_EMAILS.includes(normalizedEmail)
      ? ['üye', 'admin', 'uploader', 'yazar']
      : ['üye'];

  createUserStmt.run({
    id,
    email: normalizedEmail,
    password_hash: passwordHash,
    display_name: displayName.trim(),
    roles_json: JSON.stringify(roles),
    created_at: now,
    updated_at: now,
  });

  const row = findUserById.get(id) as UserRow;
  return mapUser(row);
};

export const authenticateUser = async (email: string, password: string) => {
  const row = findUserByEmail.get(email.toLowerCase().trim()) as UserRow | undefined;
  if (!row) return null;

  const matches = await verifyPassword(password, row.password_hash);
  if (!matches) return null;

  return mapUser(row);
};

const getSettlementDayKey = (date = new Date()) => date.toISOString().slice(0, 10);
const getSystemConfig = () => {
  const row = db.prepare("SELECT system_config_json FROM settings WHERE id = 'global'").get() as { system_config_json?: string } | undefined;
  try {
    return { ...DEFAULT_SYSTEM_CONFIG, ...(row?.system_config_json ? JSON.parse(row.system_config_json) : {}) };
  } catch {
    return { ...DEFAULT_SYSTEM_CONFIG };
  }
};

const clearExpiredCosmeticsIfNeeded = (userId: string) => {
  const now = new Date().toISOString();
  const expired = db.prepare('SELECT item_type FROM user_store_items WHERE user_id = ? AND expires_at IS NOT NULL AND expires_at <= ? AND is_active = 1').all(userId, now) as Array<{ item_type: string }>;
  if (!expired.length) return;
  db.prepare('UPDATE user_store_items SET is_active = 0, updated_at = ? WHERE user_id = ? AND expires_at IS NOT NULL AND expires_at <= ?').run(now, userId, now);
  const resetAvatar = expired.some((item) => item.item_type === 'avatar_effect') ? null : undefined;
  const resetNick = expired.some((item) => item.item_type === 'nick_effect') ? null : undefined;
  const resetText = expired.some((item) => item.item_type === 'text_effect') ? null : undefined;
  const resetCover = expired.some((item) => ['profile_cover', 'profile_cover_gif'].includes(item.item_type)) ? null : undefined;
  const current = findUserById.get(userId) as UserRow | undefined;
  if (!current) return;
  db.prepare('UPDATE users SET active_avatar_effect = ?, active_nick_effect = ?, active_text_effect = ?, active_profile_cover = ?, updated_at = ? WHERE id = ?')
    .run(resetAvatar === undefined ? current.active_avatar_effect || null : null, resetNick === undefined ? current.active_nick_effect || null : null, resetText === undefined ? current.active_text_effect || null : null, resetCover === undefined ? current.active_profile_cover || null : null, now, userId);
};

const settleDailyPointsIfNeeded = (row: UserRow) => {
  const todayKey = getSettlementDayKey();
  const currentKey = row.last_points_settlement_at ? getSettlementDayKey(new Date(row.last_points_settlement_at)) : null;
  if (currentKey === todayKey) return;

  const readingPoints = Number(row.daily_reading_points || 0);
  const creatorPoints = Number(row.creator_daily_points || 0);
  const totalPoints = readingPoints + creatorPoints;
  const systemConfig = getSystemConfig();
  const earnedCoins = Math.floor(totalPoints / Math.max(1, Number(systemConfig.coinPerPoints || 10)));

  db.prepare(
    `UPDATE users
     SET coin_balance = coin_balance + ?,
         daily_reading_points = 0,
         creator_daily_points = 0,
         last_points_settlement_at = ?,
         updated_at = ?
     WHERE id = ?`,
  ).run(earnedCoins, new Date().toISOString(), new Date().toISOString(), row.id);
};

export const attachSessionUser = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const requestIp = getRequestIp(req);
    const isLocalhost = requestIp === '127.0.0.1' || requestIp === '::1' || requestIp === '::ffff:127.0.0.1';

    if (!isLocalhost) {
      const bannedStandaloneIp = requestIp ? db.prepare('SELECT ip FROM banned_ips WHERE ip = ? LIMIT 1').get(requestIp) : undefined;
      if (bannedStandaloneIp) {
        (req as Request & { blockedBan?: { reason: string } }).blockedBan = { reason: 'Anti-Scrape IP ban active.' };
      } else {
        const bannedIpRow = requestIp ? (findBannedUserByIp.get(`%${requestIp}%`) as UserRow | undefined) : undefined;
        if (bannedIpRow) {
          (req as Request & { blockedBan?: { reason: string } }).blockedBan = { reason: 'User IP ban active.' };
        }
      }
    }

    const token = req.cookies?.[TOKEN_COOKIE];
    if (!token) {
      next();
      return;
    }

    const verified = await jwtVerify(token, JWT_SECRET);
    const userId = String(verified.payload.sub);
    const row = findUserById.get(userId) as UserRow | undefined;
    if (row) {
      settleDailyPointsIfNeeded(row);
      clearExpiredCosmeticsIfNeeded(userId);
      const freshRow = findUserById.get(userId) as UserRow;
      (req as Request & { user?: SessionUser }).user = mapUser(freshRow);
      
      const isAdmin = (req as any).user?.roles.includes('admin');
      if (row.is_banned && !isAdmin) {
        (req as Request & { blockedBan?: { reason: string } }).blockedBan = { reason: 'Account ban active.' };
      }

      // If user is admin, they are never blocked by IP or account
      if (isAdmin) {
        delete (req as any).blockedBan;
      }
    }
  } catch {
    // ignore invalid session cookies
  }

  next();
};

export const getRequestIp = (req: Request) =>
  String((req.headers['cf-connecting-ip'] as string) || (req.headers['x-forwarded-for'] as string)?.split(',')[0] || req.ip || '')
    .trim()
    .replace('::ffff:', '');

export const requireNotBanned = (req: Request, res: Response, next: NextFunction) => {
  const user = (req as Request & { user?: SessionUser }).user;
  if (user?.roles.includes('admin')) {
    return next();
  }
  const blocked = (req as Request & { blockedBan?: { reason: string } }).blockedBan;
  if (blocked) {
    res.status(403).json({ error: 'You are banned from accessing this site.' });
    return;
  }
  next();
};

const isFutureDate = (value?: string | null) => Boolean(value && new Date(value).getTime() > Date.now());

export const requireCommentAccess = (req: Request, res: Response, next: NextFunction) => {
  const user = (req as Request & { user?: SessionUser }).user;
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (isFutureDate(user.commentBanUntil)) {
    res.status(403).json({ error: 'Comment ban active.' });
    return;
  }
  next();
};

export const requireChatAccess = (req: Request, res: Response, next: NextFunction) => {
  const user = (req as Request & { user?: SessionUser }).user;
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (isFutureDate(user.chatBanUntil)) {
    res.status(403).json({ error: `Sohbet baniniz bulunmaktadir. Sure sonu: ${new Date(user.chatBanUntil!).toLocaleString('tr-TR')}` });
    return;
  }
  next();
};

export const requireReviewAccess = (req: Request, res: Response, next: NextFunction) => {
  const user = (req as Request & { user?: SessionUser }).user;
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (isFutureDate(user.reviewBanUntil)) {
    res.status(403).json({ error: 'Review ban active.' });
    return;
  }
  next();
};

export const syncUserLoginIp = (userId: string, ip: string) => {
  if (!ip) return;
  const row = findUserById.get(userId) as UserRow | undefined;
  if (!row) return;
  let ips: string[] = [];
  try {
    ips = JSON.parse(row.login_ip_addresses_json || '[]');
  } catch {}
  if (ips.includes(ip)) return;
  db.prepare('UPDATE users SET login_ip_addresses_json = ?, updated_at = ? WHERE id = ?').run(
    JSON.stringify([...ips, ip].slice(-20)),
    new Date().toISOString(),
    userId,
  );
};

export const requireUser = (req: Request, res: Response, next: NextFunction) => {
  if (!(req as Request & { user?: SessionUser }).user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  next();
};

export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
  const user = (req as Request & { user?: SessionUser }).user;
  if (!user || !user.roles.includes('admin')) {
    res.status(403).json({ error: 'Admin role required.' });
    return;
  }
  next();
};

export const requireAnyRole =
  (roles: string[]) => (req: Request, res: Response, next: NextFunction) => {
    const user = (req as Request & { user?: SessionUser }).user;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (!roles.some((role) => user.roles.includes(role))) {
      res.status(403).json({ error: 'Insufficient permissions.' });
      return;
    }

    next();
  };

const maliciousPatterns = [
  /<script/i,
  /union\s+select/i,
  /select\s+.*\s+from/i,
  /insert\s+into/i,
  /delete\s+from/i,
  /drop\s+table/i,
  /update\s+.*\s+set/i,
];

export const detectMaliciousPayload = (req: Request, res: Response, next: NextFunction) => {
  const ip = getRequestIp(req);
  const user = (req as any).user;
  if (user?.roles.includes('admin')) return next();

  const check = (val: any): boolean => {
    if (typeof val === 'string') {
      return maliciousPatterns.some((p) => p.test(val));
    }
    if (typeof val === 'object' && val !== null) {
      return Object.values(val).some(check);
    }
    return false;
  };

  if (check(req.body) || check(req.query)) {
    createSecurityLog({
      type: 'malicious_payload',
      ip,
      userId: user?.uid,
      details: `Suspicious payload detected in ${req.method} ${req.path}`,
      userAgent: req.headers['user-agent'],
    });
    res.status(400).json({ error: 'Malicious activity detected.' });
    return;
  }
  next();
};

type AuthThrottleRecord = {
  count: number;
  windowStartedAt: number;
  blockedUntil: number;
};

export const loginAttempts = new Map<string, AuthThrottleRecord>();

const AUTH_THROTTLE_POLICIES = {
  default: {
    maxAttempts: 30,
    windowMs: 15 * 60 * 1000,
    blockMs: 15 * 60 * 1000,
    label: 'auth',
  },
  login: {
    maxAttempts: 20,
    windowMs: 15 * 60 * 1000,
    blockMs: 30 * 60 * 1000,
    label: 'login',
  },
  register: {
    maxAttempts: 8,
    windowMs: 15 * 60 * 1000,
    blockMs: 60 * 60 * 1000,
    label: 'register',
  },
} as const;

const getAuthThrottlePolicy = (path: string) => {
  if (path.includes('/register')) return AUTH_THROTTLE_POLICIES.register;
  if (path.includes('/login')) return AUTH_THROTTLE_POLICIES.login;
  return AUTH_THROTTLE_POLICIES.default;
};

export const bruteForceProtection = (req: Request, res: Response, next: NextFunction) => {
  const ip = getRequestIp(req);
  const now = Date.now();
  const policy = getAuthThrottlePolicy(req.path);
  const recordKey = `${policy.label}:${ip}`;
  const record = loginAttempts.get(recordKey) || {
    count: 0,
    windowStartedAt: now,
    blockedUntil: 0,
  };

  if (record.blockedUntil > now) {
    const retryAfterSec = Math.max(1, Math.ceil((record.blockedUntil - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      error: 'Too many suspicious attempts. Please try again later.',
      retryAfterSec,
      captchaRequired: true,
    });
    return;
  }

  if (now - record.windowStartedAt > policy.windowMs) {
    record.count = 0;
    record.windowStartedAt = now;
    record.blockedUntil = 0;
  }

  record.count++;
  loginAttempts.set(recordKey, record);

  if (record.count > policy.maxAttempts) {
    record.blockedUntil = now + policy.blockMs;
    loginAttempts.set(recordKey, record);
    const retryAfterSec = Math.max(1, Math.ceil(policy.blockMs / 1000));
    createSecurityLog({
      type: 'brute_force',
      ip,
      details: `Frequent ${policy.label} attempts: ${record.count} in ${Math.round(policy.windowMs / 60000)}m. Blocked for ${Math.round(policy.blockMs / 60000)}m`,
      userAgent: req.headers['user-agent'],
    });
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      error: 'Too many suspicious attempts. Please try again later.',
      retryAfterSec,
      captchaRequired: true,
    });
    return;
  }
  next();
};

export const updateOwnProfile = (userId: string, input: { displayName: string; photoURL: string; bio: string }) => {
  updateUserProfileStmt.run({
    id: userId,
    display_name: input.displayName.trim(),
    photo_url: input.photoURL.trim(),
    bio: input.bio.trim(),
    updated_at: new Date().toISOString(),
  });
  return mapUser(findUserById.get(userId) as UserRow);
};

export const changeOwnPassword = async (userId: string, currentPassword: string, nextPassword: string) => {
  const row = findUserById.get(userId) as UserRow | undefined;
  if (!row) return false;
  const matches = await verifyPassword(currentPassword, row.password_hash);
  if (!matches) return false;
  const passwordHash = await hashPassword(nextPassword);
  updateUserPasswordStmt.run({
    id: userId,
    password_hash: passwordHash,
    updated_at: new Date().toISOString(),
  });
  return true;
};

const collectUserAssetKeys = (userId: string) => {
  const keys = new Set<string>();
  const seriesRows = db.prepare('SELECT id, cover_url FROM series WHERE author_id = ?').all(userId) as Array<{ id: string; cover_url: string }>;
  for (const seriesRow of seriesRows) {
    const coverKey = extractAssetKey(seriesRow.cover_url);
    if (coverKey) keys.add(coverKey);
    const chapterRows = db.prepare('SELECT content_json FROM chapters WHERE series_id = ?').all(seriesRow.id) as Array<{ content_json: string }>;
    for (const chapterRow of chapterRows) {
      try {
        const content = JSON.parse(chapterRow.content_json || '[]');
        if (Array.isArray(content)) {
          for (const item of content) {
            const key = extractAssetKey(String(item || ''));
            if (key) keys.add(key);
          }
        }
      } catch {}
    }
  }
  return [...keys];
};

export const purgeScheduledUsers = async () => {
  const dueUsers = db.prepare('SELECT id FROM users WHERE delete_scheduled_for IS NOT NULL AND delete_scheduled_for <= ?').all(new Date().toISOString()) as Array<{ id: string }>;
  for (const dueUser of dueUsers) {
    const assetKeys = collectUserAssetKeys(dueUser.id);
    if (assetKeys.length) {
      try {
        await deleteR2Keys(assetKeys);
      } catch {}
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(dueUser.id);
  }
};
