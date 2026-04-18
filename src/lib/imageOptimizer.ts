const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

type OptimizeProfile = 'cover' | 'chapter' | 'default';

const OPTIMIZER_PRESETS: Record<OptimizeProfile, { maxWidth: number; quality: number }> = {
  cover: { maxWidth: 1080, quality: 0.92 },
  chapter: { maxWidth: 1100, quality: 0.74 },
  default: { maxWidth: 1000, quality: 0.72 },
};

export async function optimizeImage(source: File | Blob, profile: OptimizeProfile = 'default'): Promise<Blob> {
  if (source instanceof File && !ACCEPTED_IMAGE_TYPES.has(source.type)) {
    throw new Error('Sadece JPG, PNG ve WebP dosyalari yuklenebilir.');
  }

  const preset = OPTIMIZER_PRESETS[profile];

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(source);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const scale = img.naturalWidth > preset.maxWidth ? preset.maxWidth / img.naturalWidth : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas 2D context unavailable'));
        return;
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('canvas.toBlob returned null'));
            return;
          }

          resolve(
            new File([blob], `${crypto.randomUUID()}.webp`, {
              type: 'image/webp',
            }),
          );
        },
        'image/webp',
        preset.quality,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image for optimization'));
    };

    img.src = objectUrl;
  });
}
