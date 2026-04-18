import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { config, hasR2Config, requireAppJwtSecret, requireFrontendUrl, requireTurnstileConfig } from './config';
import { attachSessionUser, purgeScheduledUsers, requireAnyRole, requireNotBanned, detectMaliciousPayload } from './auth';
import { authRouter } from './authRoutes';
import { dataRouter, publishDueScheduledChapters } from './dataRoutes';
import { createInboxItem, syncStoreCatalogToDb } from './dataService';
import { db } from './database';
import { createSignedReadUrl, createSignedUploadUrl, deleteR2Keys, doesR2ObjectExist, getR2BucketStorageUsage, getR2Client } from './r2Client';
import { buildAssetRef, createObjectKey, extractAssetKey, validateManagedKey, validateUploadRequest } from './uploadService';

// Synchronize store catalog at startup
syncStoreCatalogToDb();
requireAppJwtSecret();
requireFrontendUrl();
requireTurnstileConfig();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
void __dirname;

const app = express();
const PORT = config.port;
const requireUploadAccess = requireAnyRole(['admin', 'uploader', 'yazar']);
const R2_CLASS_A_ACTIONS = new Set([
  'ListBuckets',
  'PutBucket',
  'ListObjects',
  'PutObject',
  'CopyObject',
  'CompleteMultipartUpload',
  'CreateMultipartUpload',
  'LifecycleStorageTierTransition',
  'ListMultipartUploads',
  'UploadPart',
  'UploadPartCopy',
  'ListParts',
  'PutBucketEncryption',
  'PutBucketCors',
  'PutBucketLifecycleConfiguration',
]);
const R2_CLASS_B_ACTIONS = new Set([
  'HeadBucket',
  'HeadObject',
  'GetObject',
  'UsageSummary',
  'GetBucketEncryption',
  'GetBucketLocation',
  'GetBucketCors',
  'GetBucketLifecycleConfiguration',
  'GetBucketSippyConfiguration',
]);
const findAdminIds = () =>
  (db.prepare(`SELECT id FROM users WHERE roles_json LIKE '%admin%'`).all() as Array<{ id: string }>).map((row) => row.id);
const maybeNotifyCloudflareLimit = (
  metric: 'storage' | 'classA' | 'classB',
  used: number,
  limit: number,
  detail: string,
) => {
  if (!limit || used / limit < 0.8) return;
  const dateKey = new Date().toISOString().slice(0, 10);
  for (const userId of findAdminIds()) {
    createInboxItem({
      userId,
      kind: 'notification',
      category: 'cloudflare_limit',
      title: `Cloudflare ${metric} kullanimi %80 seviyesinde`,
      body: detail,
      linkUrl: '/admin',
      metadata: { metric, used, limit },
      dedupeKey: `cloudflare:${metric}:${dateKey}:${userId}`,
    });
  }
};

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      if (process.env.NODE_ENV !== 'production') {
        callback(null, true);
        return;
      }
      callback(null, origin === config.frontendUrl);
    },
    credentials: true,
  }),
);
app.use(cookieParser());
app.use((_, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(attachSessionUser);
app.use(detectMaliciousPayload);
app.use(requireNotBanned);
void purgeScheduledUsers();
setInterval(() => {
  void purgeScheduledUsers();
}, 60 * 60 * 1000);
void publishDueScheduledChapters();
setInterval(() => {
  void publishDueScheduledChapters();
}, 60 * 1000);

app.use('/api/auth', authRouter);
app.use('/api', dataRouter);

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    r2Configured: hasR2Config(),
    authMode: 'internal-session',
    userConfigured: Boolean((req as any).user),
  });
});

app.post('/api/generate-upload-url', requireUploadAccess, async (req, res) => {
  try {
    const { contentType = 'image/webp', folder = 'uploads', fileHash } = req.body ?? {};
    validateUploadRequest(contentType);

    const key = createObjectKey(folder, typeof fileHash === 'string' ? fileHash : null, contentType);
    const alreadyExists = await doesR2ObjectExist(key);

    if (alreadyExists) {
      res.json({
        uploadUrl: null,
        fileUrl: buildAssetRef(key),
        key,
        assetUrl: config.r2.publicUrl ? `${config.r2.publicUrl}/${key}` : `/api/assets?key=${encodeURIComponent(key)}`,
        alreadyExists: true,
      });
      return;
    }

    const uploadUrl = await createSignedUploadUrl(key, contentType, 300);

    res.json({
      uploadUrl,
      fileUrl: buildAssetRef(key),
      key,
      assetUrl: config.r2.publicUrl ? `${config.r2.publicUrl}/${key}` : `/api/assets?key=${encodeURIComponent(key)}`,
      alreadyExists: false,
    });
  } catch (error: any) {
    console.error('Error generating presigned URL:', error.message || error);
    res.status(500).json({ error: error.message || 'Failed to generate presigned URL' });
  }
});

app.post('/api/upload-proxy', requireUploadAccess, express.raw({ type: ['image/webp', 'audio/mpeg', 'audio/wav', 'audio/mp3'], limit: '10mb' }), async (req, res) => {
  try {
    if (!req.body || req.body.length === 0) {
      throw new Error('Empty file data received.');
    }

    const folder = typeof req.query.folder === 'string' ? req.query.folder : 'uploads';
    const requestedKey = typeof req.query.key === 'string' ? req.query.key : null;
    const reqContentType = req.headers['content-type'] || 'image/webp';
    const key = validateManagedKey(folder, requestedKey) || createObjectKey(folder, null, reqContentType);
    const command = new PutObjectCommand({
      Bucket: config.r2.bucketName,
      Key: key,
      Body: req.body,
      ContentType: reqContentType,
      CacheControl: 'public, max-age=31536000, immutable',
    });

    await getR2Client().send(command);
    res.json({
      fileUrl: buildAssetRef(key),
      key,
      assetUrl: config.r2.publicUrl ? `${config.r2.publicUrl}/${key}` : `/api/assets?key=${encodeURIComponent(key)}`,
    });
  } catch (error: any) {
    console.error('Proxy upload error:', error.message || error);
    res.status(500).json({ error: error.message || 'Proxy upload failed' });
  }
});

app.get('/api/assets', async (req, res) => {
  try {
    const key = typeof req.query.key === 'string' ? req.query.key : '';
    if (!key) {
      res.status(400).json({ error: 'Asset key is required.' });
      return;
    }

    const signedUrl = await createSignedReadUrl(key, 300);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.redirect(302, signedUrl);
  } catch (error: any) {
    console.error('Asset redirect failed:', error.message || error);
    res.status(404).json({ error: 'Asset not found.' });
  }
});

app.post('/api/assets/read-urls', async (req, res) => {
  try {
    const keys = Array.isArray(req.body?.keys) ? req.body.keys.filter(Boolean) : [];
    if (!keys.length) {
      res.status(400).json({ error: 'Keys array is required.' });
      return;
    }

    const items = await Promise.all(
      keys.map(async (key: string) => ({
        key,
        url: await createSignedReadUrl(key, 300),
      })),
    );
    res.json({ items });
  } catch (error: any) {
    console.error('Batch read URL generation failed:', error.message || error);
    res.status(500).json({ error: 'Failed to generate read URLs.' });
  }
});

app.get('/api/cloudflare/usage', requireAnyRole(['admin']), async (_req, res) => {
  const accountId = config.cloudflare.accountId || config.r2.accountId;
  const apiToken = config.cloudflare.apiToken;
  const bucketName = config.r2.bucketName;
  const authHeaders = {
    Authorization: `Bearer ${apiToken}`,
  };
  let permissionWarning: string | null = null;

  if (!accountId || !apiToken || !bucketName) {
    res.json({
      storage: { used: 0, limit: 10, unit: 'GB' },
      classA: { used: 0, limit: 1000000 },
      classB: { used: 0, limit: 10000000 },
      isMock: true,
    });
    return;
  }

  try {
    const metricsResponse = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/metrics`, { headers: authHeaders });

    if (metricsResponse.ok) {
      const metricsResult = await metricsResponse.json();
      const standardPublished = metricsResult?.result?.standard?.published ?? {};
      const infrequentPublished = metricsResult?.result?.infrequentAccess?.published ?? {};
      const totalPayloadBytes = Number(standardPublished.payloadSize || 0) + Number(infrequentPublished.payloadSize || 0);
      const totalObjectCount = Number(standardPublished.objects || 0) + Number(infrequentPublished.objects || 0);
      const end = new Date();
      const start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
      const operationQuery = `
        query GetR2OperationCounts($accountId: String!, $bucketName: String!, $start: Date!, $end: Date!) {
          viewer {
            accounts(filter: { accountTag: $accountId }) {
              r2OperationsAdaptiveGroups(
                limit: 100
                filter: { bucketName: $bucketName, date_geq: $start, date_leq: $end }
                orderBy: [sum_requests_DESC]
              ) {
                dimensions { actionType }
                sum { requests }
              }
            }
          }
        }
      `;
      const operationResponse = await fetch('https://api.cloudflare.com/client/v4/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          query: operationQuery,
          variables: {
            accountId,
            bucketName,
            start: start.toISOString().slice(0, 10),
            end: end.toISOString().slice(0, 10),
          },
        }),
      });
      let classAUsed = 0;
      let classBUsed = 0;
      let operationSource = 'cloudflare-rest-metrics';

      if (operationResponse.ok) {
        const operationResult = await operationResponse.json();
        const groups = operationResult?.data?.viewer?.accounts?.[0]?.r2OperationsAdaptiveGroups ?? [];
        for (const group of groups) {
          const actionType = String(group?.dimensions?.actionType || '');
          const requests = Number(group?.sum?.requests || 0);
          if (R2_CLASS_A_ACTIONS.has(actionType)) classAUsed += requests;
          if (R2_CLASS_B_ACTIONS.has(actionType)) classBUsed += requests;
        }
        if (groups.length > 0) {
          operationSource = 'cloudflare-rest-metrics+graphql-ops';
        }
      }

      const storageUsedGb = Number((totalPayloadBytes / (1024 * 1024 * 1024)).toFixed(3));
      maybeNotifyCloudflareLimit('storage', storageUsedGb, 10, `R2 storage kullanimi ${storageUsedGb} GB seviyesine ulasti. Ucretsiz 10 GB sinirina yaklasiliyor.`);
      maybeNotifyCloudflareLimit('classA', classAUsed, 1000000, `Class A istekleri ${classAUsed} oldu. Ucretsiz 1,000,000 limitinin %80 seviyesine gelindi.`);
      maybeNotifyCloudflareLimit('classB', classBUsed, 10000000, `Class B istekleri ${classBUsed} oldu. Ucretsiz 10,000,000 limitinin %80 seviyesine gelindi.`);

      res.json({
        storage: { used: storageUsedGb, limit: 10, unit: 'GB' },
        classA: { used: classAUsed, limit: 1000000 },
        classB: { used: classBUsed, limit: 10000000 },
        objectCount: totalObjectCount,
        isMock: false,
        source: operationSource,
      });
      return;
    }

    if (metricsResponse.status === 401 || metricsResponse.status === 403) {
      permissionWarning =
        'Cloudflare token aktif ama R2 metrics/analytics izinleri eksik. Tokena Account Analytics: Read ve Workers R2 Storage Read eklenmeli.';
    }

    const query = `
      query GetR2Usage($accountId: String!, $bucketName: String!) {
        viewer {
          accounts(filter: { accountTag: $accountId }) {
            r2StorageAdaptiveGroups(limit: 1, filter: { bucketName: $bucketName }) {
              sum { payloadSize }
            }
            r2OperationsAdaptiveGroups(limit: 1, filter: { bucketName: $bucketName }) {
              sum { classAOperations classBOperations }
            }
          }
        }
      }
    `;

    const response = await fetch('https://api.cloudflare.com/client/v4/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({ query, variables: { accountId, bucketName } }),
    });

    const result = await response.json();
    const data = result.data?.viewer?.accounts?.[0];
    const graphqlErrors = Array.isArray(result.errors) ? result.errors : [];
    const storageBytes = data?.r2StorageAdaptiveGroups?.[0]?.sum?.payloadSize || 0;
    const classA = data?.r2OperationsAdaptiveGroups?.[0]?.sum?.classAOperations || 0;
    const classB = data?.r2OperationsAdaptiveGroups?.[0]?.sum?.classBOperations || 0;

    if (data || graphqlErrors.length === 0) {
      const storageUsedGb = Number((storageBytes / (1024 * 1024 * 1024)).toFixed(3));
      maybeNotifyCloudflareLimit('storage', storageUsedGb, 10, `R2 storage kullanimi ${storageUsedGb} GB seviyesine ulasti. Ucretsiz 10 GB sinirina yaklasiliyor.`);
      maybeNotifyCloudflareLimit('classA', classA, 1000000, `Class A istekleri ${classA} oldu. Ucretsiz 1,000,000 limitinin %80 seviyesine gelindi.`);
      maybeNotifyCloudflareLimit('classB', classB, 10000000, `Class B istekleri ${classB} oldu. Ucretsiz 10,000,000 limitinin %80 seviyesine gelindi.`);
      res.json({
        storage: { used: storageUsedGb, limit: 10, unit: 'GB' },
        classA: { used: classA, limit: 1000000 },
        classB: { used: classB, limit: 10000000 },
        objectCount: data?.r2StorageAdaptiveGroups?.[0]?.count ?? undefined,
        isMock: false,
        source: 'cloudflare-graphql',
      });
      return;
    }

    throw new Error(graphqlErrors.map((error: any) => error.message).join(' | ') || 'Cloudflare API returned no data');
  } catch (error) {
    try {
      const usage = await getR2BucketStorageUsage();
      res.status(200).json({
        warning:
          permissionWarning ||
          'Cloudflare operation metrics could not be loaded. Storage is calculated directly from the R2 bucket.',
        storage: {
          used: Number((usage.totalBytes / (1024 * 1024 * 1024)).toFixed(3)),
          limit: 10,
          unit: 'GB',
        },
        classA: { used: 0, limit: 1000000 },
        classB: { used: 0, limit: 10000000 },
        objectCount: usage.objectCount,
        isMock: false,
        source: 'r2-bucket-scan',
      });
    } catch (fallbackError) {
      res.status(200).json({
        error: 'Cloudflare usage data could not be loaded. Showing fallback values.',
        fallback: {
          storage: { used: 0, limit: 10, unit: 'GB' },
          classA: { used: 0, limit: 1000000 },
          classB: { used: 0, limit: 10000000 },
        },
        storage: { used: 0, limit: 10, unit: 'GB' },
        classA: { used: 0, limit: 1000000 },
        classB: { used: 0, limit: 10000000 },
        isMock: true,
        source: 'fallback-zero',
        warning:
          fallbackError instanceof Error
            ? fallbackError.message
            : 'R2 storage fallback could not be calculated.',
      });
    }
  }
});

const isSafeManagedKey = (key: string) => /^[a-z0-9_-]+\/[a-z0-9_-]+\.webp$/i.test(key) && key.length <= 180;

const getOwnedR2Keys = (userId: string) => {
  const keys = new Set<string>();
  const seriesRows = db
    .prepare('SELECT id, cover_url FROM series WHERE author_id = ?')
    .all(userId) as Array<{ id: string; cover_url: string }>;
  for (const seriesRow of seriesRows) {
    const coverKey = extractAssetKey(seriesRow.cover_url);
    if (coverKey) {
      keys.add(coverKey);
    }
    const chapterRows = db.prepare('SELECT content_json FROM chapters WHERE series_id = ?').all(seriesRow.id) as Array<{ content_json: string }>;
    for (const chapterRow of chapterRows) {
      try {
        const content = JSON.parse(chapterRow.content_json || '[]');
        if (!Array.isArray(content)) continue;
        for (const chunk of content) {
          const key = extractAssetKey(String(chunk || ''));
          if (key) {
            keys.add(key);
          }
        }
      } catch {
        // ignore malformed chapter content while checking ownership
      }
    }
  }
  return keys;
};

app.post('/api/r2/delete-objects', requireUploadAccess, async (req, res) => {
  try {
    const rawKeys = Array.isArray(req.body?.keys) ? req.body.keys : [];
    const normalizedKeys = rawKeys
      .map((value: unknown) => String(value || '').trim())
      .filter((value: string) => value.length > 0);
    const keys = Array.from(new Set<string>(normalizedKeys));
    if (!keys.length) {
      res.status(400).json({ error: 'Keys array is required' });
      return;
    }
    if (keys.length > 200 || keys.some((key) => !isSafeManagedKey(key))) {
      res.status(400).json({ error: 'Invalid keys payload.' });
      return;
    }

    const user = (req as any).user as { uid?: string; roles?: string[] } | undefined;
    const isAdmin = Boolean(user?.roles?.includes('admin'));
    if (!isAdmin) {
      const userId = String(user?.uid || '');
      if (!userId) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const ownedKeys = getOwnedR2Keys(userId);
      const unauthorizedKeys = keys.filter((key) => !ownedKeys.has(key));
      if (unauthorizedKeys.length > 0) {
        res.status(403).json({ error: 'You can only delete your own uploaded assets.' });
        return;
      }
    }

    await deleteR2Keys(keys);
    res.json({ success: true, deletedCount: keys.length });
  } catch (error) {
    console.error('Error deleting R2 objects:', error);
    res.status(500).json({ error: 'Failed to delete objects' });
  }
});

if (process.env.NODE_ENV !== 'production') {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  const distPath = path.join(process.cwd(), 'dist');
  app.use(express.static(distPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

const startServer = (port: number, attemptsLeft = 5) => {
  const server = app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
  });

  server.once('error', (error: any) => {
    if (error?.code === 'EADDRINUSE' && attemptsLeft > 0 && process.env.NODE_ENV !== 'production') {
      const nextPort = port + 1;
      console.warn(`Port ${port} is busy. Retrying with ${nextPort}...`);
      startServer(nextPort, attemptsLeft - 1);
      return;
    }
    throw error;
  });
};

startServer(PORT);
