import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config, requireR2Config } from './config';

let cachedR2Client: S3Client | null = null;

export const getR2Client = () => {
  requireR2Config();

  if (!cachedR2Client) {
    cachedR2Client = new S3Client({
      region: 'auto',
      endpoint: config.r2.endpoint,
      credentials: {
        accessKeyId: config.r2.accessKeyId,
        secretAccessKey: config.r2.secretAccessKey,
      },
    });
  }

  return cachedR2Client;
};

export const createSignedUploadUrl = async (key: string, contentType: string, expiresInSeconds = 300) => {
  const command = new PutObjectCommand({
    Bucket: config.r2.bucketName,
    Key: key,
    ContentType: contentType,
    CacheControl: 'public, max-age=31536000, immutable',
  });

  return getSignedUrl(getR2Client(), command, { expiresIn: expiresInSeconds });
};

export const createSignedReadUrl = async (key: string, expiresInSeconds = 300) => {
  const command = new GetObjectCommand({
    Bucket: config.r2.bucketName,
    Key: key,
    ResponseCacheControl: 'public, max-age=300',
  });

  return getSignedUrl(getR2Client(), command, { expiresIn: expiresInSeconds });
};

export const doesR2ObjectExist = async (key: string) => {
  try {
    await getR2Client().send(
      new HeadObjectCommand({
        Bucket: config.r2.bucketName,
        Key: key,
      }),
    );
    return true;
  } catch {
    return false;
  }
};

export const deleteR2Keys = async (keys: string[]) => {
  if (!keys.length) {
    return;
  }

  const command = new DeleteObjectsCommand({
    Bucket: config.r2.bucketName,
    Delete: {
      Objects: keys.map((key) => ({ Key: key })),
      Quiet: true,
    },
  });

  await getR2Client().send(command);
};

export const getR2BucketStorageUsage = async () => {
  let continuationToken: string | undefined;
  let totalBytes = 0;
  let objectCount = 0;

  do {
    const response = await getR2Client().send(
      new ListObjectsV2Command({
        Bucket: config.r2.bucketName,
        ContinuationToken: continuationToken,
      }),
    );

    for (const item of response.Contents || []) {
      totalBytes += Number(item.Size || 0);
      objectCount += 1;
    }

    continuationToken = response.IsTruncated ? response.NextContinuationToken : undefined;
  } while (continuationToken);

  return { totalBytes, objectCount };
};
