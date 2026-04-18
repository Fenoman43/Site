import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const dataDir = path.join(process.cwd(), 'data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'app.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const slugifyTag = (value: string) =>
  value
    .normalize('NFC')
    .replace(/^#+/, '')
    .toLocaleLowerCase('tr-TR')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

const runMigrations = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_follows (
      follower_id TEXT NOT NULL,
      following_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (follower_id, following_id),
      FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      content TEXT NOT NULL,
      attachment_url TEXT,
      likes INTEGER NOT NULL DEFAULT 0,
      dislikes INTEGER NOT NULL DEFAULT 0,
      liked_by_json TEXT NOT NULL DEFAULT '[]',
      disliked_by_json TEXT NOT NULL DEFAULT '[]',
      comment_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS post_comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      content TEXT NOT NULL,
      parent_id TEXT,
      reply_to_user_id TEXT,
      reply_to_user_name TEXT,
      likes INTEGER NOT NULL DEFAULT 0,
      dislikes INTEGER NOT NULL DEFAULT 0,
      liked_by_json TEXT NOT NULL DEFAULT '[]',
      disliked_by_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS banned_ips (
      ip TEXT PRIMARY KEY,
      reason TEXT,
      activity_log_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS security_logs (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      ip TEXT NOT NULL,
      user_id TEXT,
      details TEXT NOT NULL,
      user_agent TEXT,
      count INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- Ensure missing columns exist in existing tables
    -- (No ADD COLUMN IF NOT EXISTS in SQLite, using individual execs for safety)
  `);

  try { db.exec('ALTER TABLE banned_ips ADD COLUMN reason TEXT'); } catch (_) {}
  try { db.exec("ALTER TABLE banned_ips ADD COLUMN activity_log_json TEXT NOT NULL DEFAULT '[]'"); } catch (_) {}
  try { db.exec('ALTER TABLE users ADD COLUMN ban_reason TEXT'); } catch (_) {}
  try { db.exec("ALTER TABLE users ADD COLUMN ban_activity_log_json TEXT NOT NULL DEFAULT '[]'"); } catch (_) {}
  try { db.exec('ALTER TABLE users ADD COLUMN chat_ban_until TEXT'); } catch (_) {}
  try { db.exec('ALTER TABLE users ADD COLUMN total_ban_count INTEGER NOT NULL DEFAULT 0'); } catch (_) {}

  db.exec(`

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      photo_url TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      roles_json TEXT NOT NULL DEFAULT '["üye"]',
      is_banned INTEGER NOT NULL DEFAULT 0,
      ban_ip_addresses_json TEXT NOT NULL DEFAULT '[]',
      login_ip_addresses_json TEXT NOT NULL DEFAULT '[]',
      comment_ban_until TEXT,
      review_ban_until TEXT,
      chat_ban_until TEXT,
      total_ban_count INTEGER NOT NULL DEFAULT 0,
      ban_reason TEXT,
      ban_activity_log_json TEXT NOT NULL DEFAULT '[]',
      delete_scheduled_for TEXT,
      following_count INTEGER NOT NULL DEFAULT 0,
      read_series_count INTEGER NOT NULL DEFAULT 0,
      read_chapters_count INTEGER NOT NULL DEFAULT 0,
      daily_reading_points REAL NOT NULL DEFAULT 0,
      creator_daily_points REAL NOT NULL DEFAULT 0,
      coin_balance INTEGER NOT NULL DEFAULT 0,
      tier_slug TEXT NOT NULL DEFAULT 'uye',
      active_avatar_effect TEXT,
      active_nick_effect TEXT,
      active_text_effect TEXT,
      active_profile_cover TEXT,
      last_points_settlement_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      id TEXT PRIMARY KEY,
      site_name TEXT NOT NULL DEFAULT 'Mangarsiv',
      site_title_text TEXT NOT NULL DEFAULT 'Mangarsiv',
      announcement TEXT NOT NULL DEFAULT '',
      slider_series_ids_json TEXT NOT NULL DEFAULT '[]',
      maintenance_mode INTEGER NOT NULL DEFAULT 0,
      discord_url TEXT NOT NULL DEFAULT '',
      instagram_url TEXT NOT NULL DEFAULT '',
      twitter_url TEXT NOT NULL DEFAULT '',
      tiktok_url TEXT NOT NULL DEFAULT '',
      youtube_url TEXT NOT NULL DEFAULT '',
      facebook_url TEXT NOT NULL DEFAULT '',
      favicon_url TEXT NOT NULL DEFAULT '',
      logo_url TEXT NOT NULL DEFAULT '',
      homepage_layout TEXT NOT NULL DEFAULT 'grid',
      ad_settings_json TEXT NOT NULL DEFAULT '{"enabled":false}',
      system_config_json TEXT NOT NULL DEFAULT '{}',
      store_config_json TEXT NOT NULL DEFAULT '{}',
      theme_config_json TEXT NOT NULL DEFAULT '{}',
      quotes_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS custom_pages (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      location TEXT NOT NULL DEFAULT 'footer',
      content_type TEXT NOT NULL DEFAULT 'text',
      body TEXT NOT NULL DEFAULT '',
      table_json TEXT NOT NULL DEFAULT '[]',
      is_published INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS series (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      type TEXT NOT NULL,
      cover_url TEXT NOT NULL DEFAULT '',
      author_id TEXT NOT NULL,
      author_name TEXT NOT NULL,
      category_ids_json TEXT NOT NULL DEFAULT '[]',
      tag_ids_json TEXT NOT NULL DEFAULT '[]',
      tags_json TEXT NOT NULL DEFAULT '[]',
      contributors_json TEXT NOT NULL DEFAULT '[]',
      copyright_type TEXT NOT NULL DEFAULT '',
      adult_content INTEGER NOT NULL DEFAULT 0,
      age_rating TEXT NOT NULL DEFAULT 'guided_13',
      status TEXT NOT NULL DEFAULT 'devam ediyor',
      view_count INTEGER NOT NULL DEFAULT 0,
      read_count INTEGER NOT NULL DEFAULT 0,
      follow_count INTEGER NOT NULL DEFAULT 0,
      star_count INTEGER NOT NULL DEFAULT 0,
      star_average REAL NOT NULL DEFAULT 0,
      chapter_count INTEGER NOT NULL DEFAULT 0,
      seo_keywords_json TEXT NOT NULL DEFAULT '[]',
      seo_description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chapters (
      id TEXT PRIMARY KEY,
      series_id TEXT NOT NULL,
      number REAL NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      content_json TEXT NOT NULL DEFAULT '[]',
      contributors_json TEXT NOT NULL DEFAULT '[]',
      is_published INTEGER NOT NULL DEFAULT 1,
      is_locked INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      scheduled_publish_at TEXT,
      view_count INTEGER NOT NULL DEFAULT 0,
      read_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (series_id) REFERENCES series(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS follows (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      series_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'reading',
      created_at TEXT NOT NULL,
      UNIQUE(user_id, series_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (series_id) REFERENCES series(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      series_id TEXT NOT NULL,
      chapter_id TEXT NOT NULL,
      chapter_number REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      finished INTEGER NOT NULL DEFAULT 0,
      UNIQUE(user_id, series_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (series_id) REFERENCES series(id) ON DELETE CASCADE,
      FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      series_id TEXT NOT NULL,
      rating INTEGER NOT NULL,
      story_rating INTEGER NOT NULL DEFAULT 0,
      character_rating INTEGER NOT NULL DEFAULT 0,
      world_rating INTEGER NOT NULL DEFAULT 0,
      language_rating INTEGER NOT NULL DEFAULT 0,
      comment TEXT NOT NULL,
      user_name TEXT NOT NULL,
      user_photo TEXT NOT NULL DEFAULT '',
      user_roles_json TEXT NOT NULL DEFAULT '[]',
      likes INTEGER NOT NULL DEFAULT 0,
      dislikes INTEGER NOT NULL DEFAULT 0,
      liked_by_json TEXT NOT NULL DEFAULT '[]',
      disliked_by_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      UNIQUE(user_id, series_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (series_id) REFERENCES series(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      chapter_id TEXT NOT NULL,
      series_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      user_photo TEXT NOT NULL DEFAULT '',
      user_roles_json TEXT NOT NULL DEFAULT '[]',
      text TEXT NOT NULL,
      parent_id TEXT,
      reply_to_user_id TEXT,
      reply_to_user_name TEXT,
      likes INTEGER NOT NULL DEFAULT 0,
      dislikes INTEGER NOT NULL DEFAULT 0,
      liked_by_json TEXT NOT NULL DEFAULT '[]',
      disliked_by_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE,
      FOREIGN KEY (series_id) REFERENCES series(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      description TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      target_user_id TEXT,
      target_user_name TEXT NOT NULL DEFAULT '',
      target_body TEXT NOT NULL DEFAULT '',
      target_id TEXT,
      target_type TEXT NOT NULL,
      series_id TEXT,
      chapter_id TEXT,
      comment_id TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL DEFAULT 'category',
      slug TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS global_chat (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      user_photo TEXT NOT NULL DEFAULT '',
      user_roles_json TEXT NOT NULL DEFAULT '[]',
      active_avatar_effect TEXT,
      active_nick_effect TEXT,
      active_text_effect TEXT,
      tier_slug TEXT,
      is_premium INTEGER NOT NULL DEFAULT 0,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS team_chat_channels (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS team_chat_messages (
      id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (channel_id) REFERENCES team_chat_channels(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'unread',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inbox_items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'notification',
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link_url TEXT NOT NULL DEFAULT '',
      js_code TEXT,
      bonus_points INTEGER DEFAULT 0,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      dedupe_key TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      read_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, dedupe_key)
    );

    CREATE TABLE IF NOT EXISTS chapter_reads (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      series_id TEXT NOT NULL,
      chapter_id TEXT NOT NULL,
      counted_at TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      max_scroll_percent REAL NOT NULL DEFAULT 0,
      linear_scroll_percent REAL NOT NULL DEFAULT 0,
      active_seconds INTEGER NOT NULL DEFAULT 0,
      UNIQUE(user_id, chapter_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (series_id) REFERENCES series(id) ON DELETE CASCADE,
      FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tier_settings (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      min_series INTEGER NOT NULL DEFAULT 0,
      min_chapters INTEGER NOT NULL DEFAULT 0,
      roles_json TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_store_items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      item_id TEXT NOT NULL,
      item_type TEXT NOT NULL,
      title TEXT NOT NULL,
      asset_url TEXT NOT NULL DEFAULT '',
      effect_class TEXT NOT NULL DEFAULT '',
      purchased_at TEXT NOT NULL,
      expires_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_series_updated_at ON series(updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_series_type ON series(type);
    CREATE INDEX IF NOT EXISTS idx_chapters_series_id ON chapters(series_id);
    CREATE INDEX IF NOT EXISTS idx_chapters_series_number ON chapters(series_id, number DESC);
    CREATE INDEX IF NOT EXISTS idx_chapter_reads_user_counted ON chapter_reads(user_id, counted_at DESC);
    CREATE INDEX IF NOT EXISTS idx_chapter_reads_series ON chapter_reads(series_id, counted_at DESC);
    CREATE INDEX IF NOT EXISTS idx_comments_chapter_created ON comments(chapter_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_reviews_series_created ON reviews(series_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_follows_user_id ON follows(user_id);
    CREATE INDEX IF NOT EXISTS idx_history_user_updated ON history(user_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_reports_created ON reports(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_inbox_user_created ON inbox_items(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_inbox_user_kind_read ON inbox_items(user_id, kind, is_read, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_custom_pages_location_order ON custom_pages(location, sort_order ASC, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_team_chat_messages_channel_created ON team_chat_messages(channel_id, created_at DESC);

    INSERT OR IGNORE INTO settings (id, updated_at) VALUES ('global', datetime('now'));
    INSERT OR IGNORE INTO team_chat_channels (id, name, sort_order, created_at, updated_at) VALUES
      ('team-general', 'Ekip Genel', 1, datetime('now'), datetime('now'));
    INSERT OR IGNORE INTO tier_settings (id, slug, label, min_series, min_chapters, sort_order, created_at, updated_at) VALUES
      ('tier-uye', 'uye', 'Uye', 0, 0, 1, datetime('now'), datetime('now')),
      ('tier-kidemli', 'kidemli', 'Kidemli', 20, 500, 2, datetime('now'), datetime('now')),
      ('tier-usta', 'usta', 'Usta', 100, 3000, 3, datetime('now'), datetime('now')),
      ('tier-buyuk-usta', 'buyuk-usta', 'Buyuk Usta', 250, 8000, 4, datetime('now'), datetime('now'));
  `);

  const seriesColumns = db.prepare(`PRAGMA table_info(series)`).all() as Array<{ name: string }>;
  if (!seriesColumns.some((column) => column.name === 'follow_count')) {
    db.exec(`ALTER TABLE series ADD COLUMN follow_count INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!seriesColumns.some((column) => column.name === 'copyright_type')) {
    db.exec(`ALTER TABLE series ADD COLUMN copyright_type TEXT NOT NULL DEFAULT '';`);
  }
  if (!seriesColumns.some((column) => column.name === 'adult_content')) {
    db.exec(`ALTER TABLE series ADD COLUMN adult_content INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!seriesColumns.some((column) => column.name === 'category_ids_json')) {
    db.exec(`ALTER TABLE series ADD COLUMN category_ids_json TEXT NOT NULL DEFAULT '[]';`);
  }
  if (!seriesColumns.some((column) => column.name === 'tag_ids_json')) {
    db.exec(`ALTER TABLE series ADD COLUMN tag_ids_json TEXT NOT NULL DEFAULT '[]';`);
  }
  if (!seriesColumns.some((column) => column.name === 'contributors_json')) {
    db.exec(`ALTER TABLE series ADD COLUMN contributors_json TEXT NOT NULL DEFAULT '[]';`);
  }

  const userColumns = db.prepare(`PRAGMA table_info(users)`).all() as Array<{ name: string }>;
  const settingsColumns = db.prepare(`PRAGMA table_info(settings)`).all() as Array<{ name: string }>;
  const chapterColumns = db.prepare(`PRAGMA table_info(chapters)`).all() as Array<{ name: string }>;
  const commentColumns = db.prepare(`PRAGMA table_info(comments)`).all() as Array<{ name: string }>;
  const postCommentColumns = db.prepare(`PRAGMA table_info(post_comments)`).all() as Array<{ name: string }>;
  const tagColumns = db.prepare(`PRAGMA table_info(tags)`).all() as Array<{ name: string }>;
  const reportColumns = db.prepare(`PRAGMA table_info(reports)`).all() as Array<{ name: string }>;
  const tierColumns = db.prepare(`PRAGMA table_info(tier_settings)`).all() as Array<{ name: string }>;
  if (!commentColumns.some((column) => column.name === 'reply_to_user_id')) {
    db.exec(`ALTER TABLE comments ADD COLUMN reply_to_user_id TEXT;`);
  }
  if (!commentColumns.some((column) => column.name === 'reply_to_user_name')) {
    db.exec(`ALTER TABLE comments ADD COLUMN reply_to_user_name TEXT;`);
  }
  if (!postCommentColumns.some((column) => column.name === 'parent_id')) {
    db.exec(`ALTER TABLE post_comments ADD COLUMN parent_id TEXT;`);
  }
  if (!postCommentColumns.some((column) => column.name === 'reply_to_user_id')) {
    db.exec(`ALTER TABLE post_comments ADD COLUMN reply_to_user_id TEXT;`);
  }
  if (!postCommentColumns.some((column) => column.name === 'reply_to_user_name')) {
    db.exec(`ALTER TABLE post_comments ADD COLUMN reply_to_user_name TEXT;`);
  }
  if (!postCommentColumns.some((column) => column.name === 'likes')) {
    db.exec(`ALTER TABLE post_comments ADD COLUMN likes INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!postCommentColumns.some((column) => column.name === 'dislikes')) {
    db.exec(`ALTER TABLE post_comments ADD COLUMN dislikes INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!postCommentColumns.some((column) => column.name === 'liked_by_json')) {
    db.exec(`ALTER TABLE post_comments ADD COLUMN liked_by_json TEXT NOT NULL DEFAULT '[]';`);
  }
  if (!postCommentColumns.some((column) => column.name === 'disliked_by_json')) {
    db.exec(`ALTER TABLE post_comments ADD COLUMN disliked_by_json TEXT NOT NULL DEFAULT '[]';`);
  }
  if (!userColumns.some((column) => column.name === 'ban_ip_addresses_json')) {
    db.exec(`ALTER TABLE users ADD COLUMN ban_ip_addresses_json TEXT NOT NULL DEFAULT '[]';`);
  }
  if (!userColumns.some((column) => column.name === 'blocked_users_json')) {
    db.exec(`ALTER TABLE users ADD COLUMN blocked_users_json TEXT NOT NULL DEFAULT '[]';`);
  }
  if (!userColumns.some((column) => column.name === 'ban_reason')) {
    db.exec(`ALTER TABLE users ADD COLUMN ban_reason TEXT;`);
  }
  if (!userColumns.some((column) => column.name === 'ban_activity_log_json')) {
    db.exec(`ALTER TABLE users ADD COLUMN ban_activity_log_json TEXT NOT NULL DEFAULT '[]';`);
  }
  const bannedIpsColumns = db.prepare(`PRAGMA table_info(banned_ips)`).all() as Array<{ name: string }>;
  if (!bannedIpsColumns.some((column) => column.name === 'reason')) {
    db.exec(`ALTER TABLE banned_ips ADD COLUMN reason TEXT;`);
  }
  if (!bannedIpsColumns.some((column) => column.name === 'activity_log_json')) {
    db.exec(`ALTER TABLE banned_ips ADD COLUMN activity_log_json TEXT NOT NULL DEFAULT '[]';`);
  }
  if (!userColumns.some((column) => column.name === 'followers_count')) {
    db.exec(`ALTER TABLE users ADD COLUMN followers_count INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!userColumns.some((column) => column.name === 'login_ip_addresses_json')) {
    db.exec(`ALTER TABLE users ADD COLUMN login_ip_addresses_json TEXT NOT NULL DEFAULT '[]';`);
  }
  if (!userColumns.some((column) => column.name === 'delete_scheduled_for')) {
    db.exec(`ALTER TABLE users ADD COLUMN delete_scheduled_for TEXT;`);
  }
  if (!userColumns.some((column) => column.name === 'daily_reading_points')) {
    db.exec(`ALTER TABLE users ADD COLUMN daily_reading_points REAL NOT NULL DEFAULT 0;`);
  }
  if (!userColumns.some((column) => column.name === 'creator_daily_points')) {
    db.exec(`ALTER TABLE users ADD COLUMN creator_daily_points REAL NOT NULL DEFAULT 0;`);
  }
  if (!userColumns.some((column) => column.name === 'coin_balance')) {
    db.exec(`ALTER TABLE users ADD COLUMN coin_balance INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!userColumns.some((column) => column.name === 'active_avatar_effect')) {
    db.exec(`ALTER TABLE users ADD COLUMN active_avatar_effect TEXT;`);
  }
  if (!userColumns.some((column) => column.name === 'active_nick_effect')) {
    db.exec(`ALTER TABLE users ADD COLUMN active_nick_effect TEXT;`);
  }
  if (!userColumns.some((column) => column.name === 'active_text_effect')) {
    db.exec(`ALTER TABLE users ADD COLUMN active_text_effect TEXT;`);
  }
  if (!userColumns.some((column) => column.name === 'active_profile_cover')) {
    db.exec(`ALTER TABLE users ADD COLUMN active_profile_cover TEXT;`);
  }
  if (!userColumns.some((column) => column.name === 'tier_slug')) {
    db.exec(`ALTER TABLE users ADD COLUMN tier_slug TEXT NOT NULL DEFAULT 'uye';`);
  }

  const securityLogsColumns = db.prepare(`PRAGMA table_info(security_logs)`).all() as Array<{ name: string }>;
  if (!securityLogsColumns.some((column) => column.name === 'count')) {
    db.exec(`ALTER TABLE security_logs ADD COLUMN count INTEGER NOT NULL DEFAULT 1;`);
  }
  if (!securityLogsColumns.some((column) => column.name === 'updated_at')) {
    db.exec(`ALTER TABLE security_logs ADD COLUMN updated_at TEXT;`);
    db.exec(`UPDATE security_logs SET updated_at = created_at WHERE updated_at IS NULL;`);
  }

  const contactMessagesColumns = db.prepare(`PRAGMA table_info(contact_messages)`).all() as Array<{ name: string }>;
  if (!contactMessagesColumns.some((column) => column.name === 'user_id')) {
    db.exec(`ALTER TABLE contact_messages ADD COLUMN user_id TEXT;`);
  }
  if (!userColumns.some((column) => column.name === 'last_points_settlement_at')) {
    db.exec(`ALTER TABLE users ADD COLUMN last_points_settlement_at TEXT;`);
  }
  if (!settingsColumns.some((column) => column.name === 'site_title_text')) {
    db.exec(`ALTER TABLE settings ADD COLUMN site_title_text TEXT NOT NULL DEFAULT 'Mangarsiv';`);
  }
  if (!settingsColumns.some((column) => column.name === 'twitter_url')) {
    db.exec(`ALTER TABLE settings ADD COLUMN twitter_url TEXT NOT NULL DEFAULT '';`);
  }
  if (!settingsColumns.some((column) => column.name === 'tiktok_url')) {
    db.exec(`ALTER TABLE settings ADD COLUMN tiktok_url TEXT NOT NULL DEFAULT '';`);
  }
  if (!settingsColumns.some((column) => column.name === 'youtube_url')) {
    db.exec(`ALTER TABLE settings ADD COLUMN youtube_url TEXT NOT NULL DEFAULT '';`);
  }
  if (!settingsColumns.some((column) => column.name === 'facebook_url')) {
    db.exec(`ALTER TABLE settings ADD COLUMN facebook_url TEXT NOT NULL DEFAULT '';`);
  }
  if (!settingsColumns.some((column) => column.name === 'favicon_url')) {
    db.exec(`ALTER TABLE settings ADD COLUMN favicon_url TEXT NOT NULL DEFAULT '';`);
  }
  if (!settingsColumns.some((column) => column.name === 'system_config_json')) {
    db.exec(`ALTER TABLE settings ADD COLUMN system_config_json TEXT NOT NULL DEFAULT '{}';`);
  }
  if (!settingsColumns.some((column) => column.name === 'store_config_json')) {
    db.exec(`ALTER TABLE settings ADD COLUMN store_config_json TEXT NOT NULL DEFAULT '{}';`);
  }
  if (!settingsColumns.some((column) => column.name === 'theme_config_json')) {
    db.exec(`ALTER TABLE settings ADD COLUMN theme_config_json TEXT NOT NULL DEFAULT '{}';`);
  }
  if (!settingsColumns.some((column) => column.name === 'quotes_json')) {
    db.exec(`ALTER TABLE settings ADD COLUMN quotes_json TEXT NOT NULL DEFAULT '[]';`);
  }
  if (!tierColumns.some((column) => column.name === 'roles_json')) {
    db.exec(`ALTER TABLE tier_settings ADD COLUMN roles_json TEXT NOT NULL DEFAULT '[]';`);
  }
  if (!tagColumns.some((column) => column.name === 'type')) {
    db.exec(`ALTER TABLE tags ADD COLUMN type TEXT NOT NULL DEFAULT 'category';`);
  }
  if (!tagColumns.some((column) => column.name === 'slug')) {
    db.exec(`ALTER TABLE tags ADD COLUMN slug TEXT NOT NULL DEFAULT '';`);
  }
  if (!reportColumns.some((column) => column.name === 'target_user_name')) {
    db.exec(`ALTER TABLE reports ADD COLUMN target_user_name TEXT NOT NULL DEFAULT '';`);
  }
  if (!reportColumns.some((column) => column.name === 'target_body')) {
    db.exec(`ALTER TABLE reports ADD COLUMN target_body TEXT NOT NULL DEFAULT '';`);
  }
  if (!chapterColumns.some((column) => column.name === 'is_published')) {
    db.exec(`ALTER TABLE chapters ADD COLUMN is_published INTEGER NOT NULL DEFAULT 1;`);
  }
  if (!chapterColumns.some((column) => column.name === 'contributors_json')) {
    db.exec(`ALTER TABLE chapters ADD COLUMN contributors_json TEXT NOT NULL DEFAULT '[]';`);
  }
  if (!chapterColumns.some((column) => column.name === 'sort_order')) {
    db.exec(`ALTER TABLE chapters ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!chapterColumns.some((column) => column.name === 'scheduled_publish_at')) {
    db.exec(`ALTER TABLE chapters ADD COLUMN scheduled_publish_at TEXT;`);
  }
  if (!chapterColumns.some((column) => column.name === 'read_count')) {
    db.exec(`ALTER TABLE chapters ADD COLUMN read_count INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!chapterColumns.some((column) => column.name === 'is_locked')) {
    db.exec(`ALTER TABLE chapters ADD COLUMN is_locked INTEGER NOT NULL DEFAULT 0;`);
  }
  const inboxColumns = db.prepare(`PRAGMA table_info(inbox_items)`).all() as Array<{ name: string }>;
  if (!inboxColumns.some((column) => column.name === 'js_code')) {
    db.exec(`ALTER TABLE inbox_items ADD COLUMN js_code TEXT;`);
  }
  if (!inboxColumns.some((column) => column.name === 'bonus_points')) {
    db.exec(`ALTER TABLE inbox_items ADD COLUMN bonus_points INTEGER DEFAULT 0;`);
  }
  if (!seriesColumns.some((column) => column.name === 'read_count')) {
    db.exec(`ALTER TABLE series ADD COLUMN read_count INTEGER NOT NULL DEFAULT 0;`);
  }
  const reviewColumns = db.prepare(`PRAGMA table_info(reviews)`).all() as Array<{ name: string }>;
  if (!reviewColumns.some((column) => column.name === 'likes')) {
    db.exec(`ALTER TABLE reviews ADD COLUMN likes INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!reviewColumns.some((column) => column.name === 'story_rating')) {
    db.exec(`ALTER TABLE reviews ADD COLUMN story_rating INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!reviewColumns.some((column) => column.name === 'character_rating')) {
    db.exec(`ALTER TABLE reviews ADD COLUMN character_rating INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!reviewColumns.some((column) => column.name === 'world_rating')) {
    db.exec(`ALTER TABLE reviews ADD COLUMN world_rating INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!reviewColumns.some((column) => column.name === 'language_rating')) {
    db.exec(`ALTER TABLE reviews ADD COLUMN language_rating INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!reviewColumns.some((column) => column.name === 'dislikes')) {
    db.exec(`ALTER TABLE reviews ADD COLUMN dislikes INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!reviewColumns.some((column) => column.name === 'liked_by_json')) {
    db.exec(`ALTER TABLE reviews ADD COLUMN liked_by_json TEXT NOT NULL DEFAULT '[]';`);
  }
  if (!reviewColumns.some((column) => column.name === 'disliked_by_json')) {
    db.exec(`ALTER TABLE reviews ADD COLUMN disliked_by_json TEXT NOT NULL DEFAULT '[]';`);
  }
  if (!reportColumns.some((column) => column.name === 'target_user_id')) {
    db.exec(`ALTER TABLE reports ADD COLUMN target_user_id TEXT;`);
  }

  const settingColumns = db.prepare("PRAGMA table_info(settings)").all() as any[];
  if (!settingColumns.some((c) => c.name === 'quotes_json')) {
    db.exec(`ALTER TABLE settings ADD COLUMN quotes_json TEXT NOT NULL DEFAULT '[]'`);
  }

  db.exec(`
    UPDATE series
    SET follow_count = COALESCE((SELECT COUNT(*) FROM follows WHERE follows.series_id = series.id), 0);

    UPDATE series
    SET chapter_count = COALESCE((SELECT COUNT(*) FROM chapters WHERE chapters.series_id = series.id AND chapters.is_published = 1), 0);

    UPDATE users
    SET following_count = COALESCE((SELECT COUNT(*) FROM follows WHERE follows.user_id = users.id), 0);

    UPDATE chapters
    SET sort_order = COALESCE(sort_order, number);

    UPDATE series
    SET read_count = COALESCE((SELECT SUM(read_count) FROM chapters WHERE chapters.series_id = series.id), 0);
  `);

  const tagRows = db.prepare(`SELECT id, name, type, slug FROM tags`).all() as Array<{ id: string; name: string; type: string; slug: string }>;
  const updateTagSlugStmt = db.prepare(`UPDATE tags SET name = ?, slug = ? WHERE id = ?`);
  const findTagByTypeSlugStmt = db.prepare(`SELECT id, name FROM tags WHERE type = ? AND slug = ? AND id != ? LIMIT 1`);
  const findTagByTypeNameStmt = db.prepare(`SELECT id FROM tags WHERE type = ? AND name = ? AND id != ? LIMIT 1`);

  for (const row of tagRows) {
    const baseSlug = row.slug?.trim() || slugifyTag(row.name);
    const normalizedCore = row.name.replace(/^#+/, '').trim().toLocaleUpperCase('tr-TR');
    const normalizedName = row.type === 'hashtag' ? `#${normalizedCore}` : normalizedCore;
    if (!baseSlug) continue;
    const duplicate = findTagByTypeSlugStmt.get(row.type, baseSlug, row.id) as { id: string; name: string } | undefined;
    const nextSlug = duplicate ? `${baseSlug}-${row.id.slice(0, 6)}` : baseSlug;
    const duplicateName = findTagByTypeNameStmt.get(row.type, normalizedName, row.id) as { id: string } | undefined;
    updateTagSlugStmt.run(duplicateName ? row.name : normalizedName, nextSlug, row.id);
  }

  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_tags_type_slug_unique ON tags(type, slug);`);

  const tagsByName = new Map(
    (db.prepare(`SELECT id, name, type FROM tags`).all() as Array<{ id: string; name: string; type: string }>).map((row) => [
      row.name.toLocaleLowerCase('tr-TR'),
      row,
    ]),
  );
  const seriesRows = db.prepare(`SELECT id, tags_json, category_ids_json, tag_ids_json FROM series`).all() as Array<{
    id: string;
    tags_json: string;
    category_ids_json: string;
    tag_ids_json: string;
  }>;
  const updateSeriesTagIdsStmt = db.prepare(`UPDATE series SET category_ids_json = ?, tag_ids_json = ? WHERE id = ?`);

  for (const row of seriesRows) {
    let currentCategoryIds: string[] = [];
    let currentTagIds: string[] = [];
    try {
      currentCategoryIds = JSON.parse(row.category_ids_json || '[]');
    } catch {}
    try {
      currentTagIds = JSON.parse(row.tag_ids_json || '[]');
    } catch {}
    if (currentCategoryIds.length || currentTagIds.length) continue;

    let legacyTags: string[] = [];
    try {
      legacyTags = JSON.parse(row.tags_json || '[]');
    } catch {}

    const categoryIds: string[] = [];
    const tagIds: string[] = [];
    for (const tagName of legacyTags) {
      const normalized = String(tagName || '').trim().toLocaleLowerCase('tr-TR');
      const tagRow = tagsByName.get(normalized);
      if (!tagRow) continue;
      if (tagRow.type === 'category') categoryIds.push(tagRow.id);
      if (tagRow.type === 'hashtag') tagIds.push(tagRow.id);
    }
    updateSeriesTagIdsStmt.run(JSON.stringify([...new Set(categoryIds)]), JSON.stringify([...new Set(tagIds)]), row.id);
  }

  db.prepare(`UPDATE tier_settings SET roles_json = ? WHERE slug = 'uye' AND (roles_json IS NULL OR roles_json = '' OR roles_json = '[]')`).run('["üye"]');
  db.prepare(`UPDATE tier_settings SET roles_json = ? WHERE slug = 'kidemli' AND (roles_json IS NULL OR roles_json = '' OR roles_json = '[]')`).run('["üye","kıdemli"]');
  db.prepare(`UPDATE tier_settings SET roles_json = ? WHERE slug = 'usta' AND (roles_json IS NULL OR roles_json = '' OR roles_json = '[]')`).run('["üye","usta"]');
  db.prepare(`UPDATE tier_settings SET roles_json = ? WHERE slug = 'buyuk-usta' AND (roles_json IS NULL OR roles_json = '' OR roles_json = '[]')`).run('["üye","büyük usta"]');
  db.prepare(`DELETE FROM tier_settings WHERE slug = 'bilge'`).run();
};

runMigrations();
