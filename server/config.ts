import dotenv from 'dotenv';

dotenv.config();

const normalizeUrl = (value?: string) => value?.trim().replace(/\/$/, '') || '';

export const config = {
  port: Number(process.env.PORT || 3000),
  frontendUrl: normalizeUrl(process.env.FRONTEND_URL),
  appJwtSecret: process.env.APP_JWT_SECRET || '',
  turnstile: {
    siteKey: process.env.VITE_TURNSTILE_SITE_KEY || '',
    secretKey: process.env.TURNSTILE_SECRET_KEY || '',
  },
  r2: {
    accountId: process.env.R2_ACCOUNT_ID || '',
    bucketName: process.env.R2_BUCKET_NAME || '',
    endpoint: normalizeUrl(process.env.R2_ENDPOINT),
    publicUrl: normalizeUrl(process.env.R2_PUBLIC_URL),
    accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
  },
  cloudflare: {
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID || '',
    apiToken: process.env.CLOUDFLARE_API_TOKEN || '',
  },
};

export const hasR2Config = () =>
  Boolean(
    config.r2.bucketName &&
      config.r2.endpoint &&
      config.r2.accessKeyId &&
      config.r2.secretAccessKey,
  );

export const requireR2Config = () => {
  const missing = [
    ['R2_BUCKET_NAME', config.r2.bucketName],
    ['R2_ENDPOINT', config.r2.endpoint],
    ['R2_ACCESS_KEY_ID', config.r2.accessKeyId],
    ['R2_SECRET_ACCESS_KEY', config.r2.secretAccessKey],
  ]
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missing.length > 0) {
    throw new Error(`R2 configuration is incomplete. Missing: ${missing.join(', ')}`);
  }
};

export const requireAppJwtSecret = () => {
  const isWeakDefault =
    !config.appJwtSecret ||
    config.appJwtSecret === 'change-this-secret-in-production' ||
    config.appJwtSecret.length < 32;
  if (process.env.NODE_ENV === 'production' && isWeakDefault) {
    throw new Error('APP_JWT_SECRET must be set to a strong value (>=32 chars) in production.');
  }
};

export const requireFrontendUrl = () => {
  if (process.env.NODE_ENV === 'production' && !config.frontendUrl) {
    throw new Error('FRONTEND_URL must be set in production.');
  }
};

export const requireTurnstileConfig = () => {
  if (process.env.NODE_ENV !== 'production') return;
  if (!config.turnstile.siteKey || !config.turnstile.secretKey) {
    throw new Error('Turnstile is required in production. Set VITE_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY.');
  }
};
