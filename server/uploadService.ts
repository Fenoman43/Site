import { nanoid } from 'nanoid';

const ASSET_PREFIX = 'r2:';
const UPLOADABLE_MIME_TYPES = new Set(['image/webp', 'audio/mpeg', 'audio/wav', 'audio/mp3']);
const SAFE_FOLDERS = new Set(['covers', 'chapters', 'uploads', 'audio']);

export const buildAssetRef = (key: string) => `${ASSET_PREFIX}${key}`;

export const extractAssetKey = (value?: string | null) => {
  if (!value) {
    return null;
  }

  if (value.startsWith(ASSET_PREFIX)) {
    return value.slice(ASSET_PREFIX.length);
  }

  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      const key = parsed.searchParams.get('key');
      if (key) {
        return key;
      }

      const pathname = parsed.pathname.replace(/^\/+/, '');
      if (
        parsed.hostname.endsWith('.r2.dev') ||
        parsed.hostname.includes('cloudflarestorage.com')
      ) {
        return pathname;
      }
    } catch {
      return null;
    }
  }

  if (value.includes('/')) {
    return value.replace(/^\/+/, '');
  }

  return null;
};

export const createObjectKey = (folder = 'uploads', contentHash?: string | null, mimeType = 'image/webp') => {
  const normalizedFolder = SAFE_FOLDERS.has(folder) ? folder : 'uploads';
  const ext = mimeType.includes('audio') ? (mimeType.includes('wav') ? 'wav' : 'mp3') : 'webp';
  if (contentHash && /^[a-f0-9]{64}$/i.test(contentHash)) {
    return `${normalizedFolder}/${contentHash.toLowerCase()}.${ext}`;
  }

  return `${normalizedFolder}/${nanoid(32)}.${ext}`;
};

export const validateUploadRequest = (contentType?: string) => {
  if (!contentType || !UPLOADABLE_MIME_TYPES.has(contentType)) {
    throw new Error('Yalnizca .webp, .mp3 veya .wav yuklenebilir: ' + contentType);
  }
};

export const validateManagedKey = (folder: string, key?: string | null) => {
  if (!key) {
    return null;
  }

  const normalizedFolder = SAFE_FOLDERS.has(folder) ? folder : 'uploads';
  if (!new RegExp(`^${normalizedFolder}\\/[a-z0-9_-]+\\.(webp|mp3|wav|mpeg)$`, 'i').test(key)) {
    throw new Error('Invalid managed asset key.');
  }

  return key;
};
