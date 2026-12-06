export interface CompressedQuestionImage {
  dataUrl: string;
  aspectRatio: number;
}

const MAX_IMAGE_DIMENSION = 1100;

export async function compressQuestionImageFile(
  file: File
): Promise<CompressedQuestionImage> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذر قراءة ملف الصورة.'));
      }
    };
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('تنسيق الصورة غير مدعوم.'));
    image.src = rawDataUrl;
  });

  const naturalWidth = Math.max(1, img.naturalWidth || img.width || 1);
  const naturalHeight = Math.max(1, img.naturalHeight || img.height || 1);
  const aspectRatio = Number((naturalWidth / naturalHeight).toFixed(4));

  const scale = Math.min(
    1,
    MAX_IMAGE_DIMENSION / Math.max(naturalWidth, naturalHeight)
  );
  const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: rawDataUrl, aspectRatio };
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  if (file.type === 'image/png') {
    const pngDataUrl = canvas.toDataURL('image/png');
    if (pngDataUrl.length <= 280_000) {
      return { dataUrl: pngDataUrl, aspectRatio };
    }
  }

  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.86);
  return { dataUrl: jpegDataUrl, aspectRatio };
}

const MAX_EMBLEM_DIMENSION = 220;

export async function compressEmblemImageFile(
  file: File
): Promise<CompressedQuestionImage> {
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح للشعار.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذر قراءة ملف الشعار.'));
      }
    };
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الشعار.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('تنسيق صورة الشعار غير مدعوم.'));
    image.src = rawDataUrl;
  });

  const naturalWidth = Math.max(1, img.naturalWidth || img.width || 1);
  const naturalHeight = Math.max(1, img.naturalHeight || img.height || 1);
  const aspectRatio = Number((naturalWidth / naturalHeight).toFixed(4));

  const scale = Math.min(
    1,
    MAX_EMBLEM_DIMENSION / Math.max(naturalWidth, naturalHeight)
  );
  const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: rawDataUrl, aspectRatio };
  }

  ctx.clearRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const pngDataUrl = canvas.toDataURL('image/png');
  if (pngDataUrl.length <= 140_000) {
    return { dataUrl: pngDataUrl, aspectRatio };
  }

  ctx.clearRect(0, 0, targetWidth, targetHeight);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.85);
  return { dataUrl: jpegDataUrl, aspectRatio };
}

