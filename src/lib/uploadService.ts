import { optimizeImage } from './imageOptimizer';
import { getApiUrl } from './r2Client';

export type UploadMode = 'r2' | 'base64';

export interface UploadResult {
  fileUrl: string;
  mode: UploadMode;
  sizeBytes: number;
}

export function getUploadMode(): UploadMode {
  return import.meta.env.VITE_BACKEND_URL === 'base64' ? 'base64' : 'r2';
}

export async function uploadImage(
  file: File | Blob,
  folder: 'covers' | 'chapters' | 'uploads' | 'badges' = 'uploads',
): Promise<UploadResult> {
  const profile = folder === 'covers' ? 'cover' : folder === 'chapters' ? 'chapter' : 'default';
  const optimized = await optimizeImage(file, profile);
  const mode = getUploadMode();

  if (mode === 'base64') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve({ fileUrl: reader.result as string, mode: 'base64', sizeBytes: optimized.size });
      reader.onerror = () => reject(new Error('FileReader failed'));
      reader.readAsDataURL(optimized);
    });
  }

  const digestBuffer = await crypto.subtle.digest('SHA-256', await optimized.arrayBuffer());
  const fileHash = Array.from(new Uint8Array(digestBuffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

  const signResponse = await fetch(getApiUrl('/api/generate-upload-url'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({
      contentType: 'image/webp',
      folder,
      fileHash,
    }),
  }).catch((error) => {
    console.error('Failed to connect to upload signing endpoint:', error);
    throw new Error('Upload sunucusuna baglanilamadi.');
  });

  if (!signResponse.ok) {
    const message = await signResponse.text().catch(() => signResponse.statusText);
    throw new Error(`Upload URL alinamadi (${signResponse.status}): ${message}`);
  }

  const { uploadUrl, fileUrl, key, alreadyExists } = (await signResponse.json()) as {
    uploadUrl: string | null;
    fileUrl: string;
    key: string;
    alreadyExists: boolean;
  };

  if (alreadyExists || !uploadUrl) {
    return { fileUrl, mode: 'r2', sizeBytes: optimized.size };
  }

  try {
    const putResponse = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'image/webp',
      },
      body: optimized,
    });

    if (!putResponse.ok) {
      throw new Error(`R2 direct upload failed with status ${putResponse.status}`);
    }

    return { fileUrl, mode: 'r2', sizeBytes: optimized.size };
  } catch (directUploadError) {
    console.warn('Direct upload failed, trying server proxy fallback.', directUploadError);

    const proxyResponse = await fetch(getApiUrl(`/api/upload-proxy?folder=${encodeURIComponent(folder)}&key=${encodeURIComponent(key)}`), {
      method: 'POST',
      headers: {
        'Content-Type': 'image/webp',
      },
      credentials: 'include',
      body: optimized,
    });

    if (!proxyResponse.ok) {
      const message = await proxyResponse.text().catch(() => proxyResponse.statusText);
      throw new Error(`Proxy upload failed (${proxyResponse.status}): ${message}`);
    }

    const payload = (await proxyResponse.json()) as { fileUrl: string };
    return { fileUrl: payload.fileUrl, mode: 'r2', sizeBytes: optimized.size };
  }
}

export async function uploadImages(
  files: Array<File | Blob>,
  folder: 'covers' | 'chapters' | 'uploads' | 'badges' = 'uploads',
  onProgress?: (done: number, total: number, fileUrl?: string, error?: string) => void,
): Promise<string[]> {
  const urls: string[] = [];

  for (let index = 0; index < files.length; index += 1) {
    try {
      const result = await uploadImage(files[index], folder);
      urls.push(result.fileUrl);
      onProgress?.(index + 1, files.length, result.fileUrl);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Bilinmeyen hata';
      onProgress?.(index + 1, files.length, undefined, message);
      throw error;
    }
  }

  return urls;
}
