const ASSET_PREFIX = 'r2:';
const PUBLIC_ASSET_BASE_URL = (import.meta.env.VITE_R2_PUBLIC_URL as string | undefined)?.replace(/\/$/, '') || '';

const getBackendBaseUrl = () => {
  const envUrl = import.meta.env.VITE_BACKEND_URL as string | undefined;
  if (!envUrl || envUrl === 'base64') {
    return '';
  }

  if (envUrl.includes('localhost') && !window.location.hostname.includes('localhost')) {
    console.warn('VITE_BACKEND_URL points to localhost while the app is remote. Falling back to same-origin API.');
    return '';
  }

  return envUrl.replace(/\/$/, '');
};

const BACKEND_BASE_URL = getBackendBaseUrl();

export const getApiUrl = (path: string) => `${BACKEND_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
export const getPublicAssetUrl = (key: string) => (PUBLIC_ASSET_BASE_URL ? `${PUBLIC_ASSET_BASE_URL}/${key}` : '');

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
      const keyParam = parsed.searchParams.get('key');
      if (keyParam) {
        return keyParam;
      }

      if (
        parsed.hostname.endsWith('.r2.dev') ||
        parsed.hostname.includes('cloudflarestorage.com')
      ) {
        return parsed.pathname.replace(/^\/+/, '');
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

export const isManagedAsset = (value?: string | null) => Boolean(extractAssetKey(value));

export const resolveAssetUrl = (value?: string | null) => {
  if (!value) {
    return undefined;
  }

  const key = extractAssetKey(value);
  if (!key) {
    return value;
  }

  const publicUrl = getPublicAssetUrl(key);
  if (publicUrl) {
    return publicUrl;
  }

  return getApiUrl(`/api/assets?key=${encodeURIComponent(key)}`);
};

export const resolveAssetUrls = async (values: string[]) => {
  const keys = values
    .map((value) => extractAssetKey(value))
    .filter((value): value is string => Boolean(value));

  if (!keys.length) {
    return new Map<string, string>();
  }

  if (PUBLIC_ASSET_BASE_URL) {
    return new Map(keys.map((key) => [key, `${PUBLIC_ASSET_BASE_URL}/${key}`]));
  }

  const response = await fetch(getApiUrl('/api/assets/read-urls'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ keys }),
  });

  if (!response.ok) {
    throw new Error(`Failed to generate read URLs (${response.status}).`);
  }

  const payload = (await response.json()) as { items: Array<{ key: string; url: string }> };
  return new Map(payload.items.map((item) => [item.key, item.url]));
};
