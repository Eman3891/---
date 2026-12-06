import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type {
  TemplateNormalizedCropBox,
  TemplateQuestionMediaJob,
} from '../types/exam';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

export interface ExtractedQuestionMedia {
  questionIndex: number;
  dataUrl: string;
  aspectRatio: number;
}

export interface ExtractedMediaResult {
  emblemUrl?: string;
  emblemAspectRatio?: number;
  secondaryEmblemUrl?: string;
  secondaryEmblemAspectRatio?: number;
  watermarkUrl?: string;
  questionImages?: ExtractedQuestionMedia[];
}

function isValidCropBox(box: unknown): box is TemplateNormalizedCropBox {
  if (!Array.isArray(box) || box.length !== 4) return false;
  const nums = box.map((n) => Number(n));
  if (nums.some((n) => !Number.isFinite(n) || n < 0 || n > 1000)) {
    return false;
  }
  const [ymin, xmin, ymax, xmax] = nums;
  return ymax - ymin >= 12 && xmax - xmin >= 12;
}

async function renderImageFileToCanvas(
  file: File
): Promise<HTMLCanvasElement | null> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = objectUrl;
    });
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return null;

    const maxDim = 2200;
    const scale = Math.min(1, maxDim / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function cropRegionFromCanvas(
  sourceCanvas: HTMLCanvasElement,
  box: TemplateNormalizedCropBox,
  options: { maxDim: number; makeLightTransparent?: boolean }
): { dataUrl: string; aspectRatio: number } | null {
  const [ymin, xmin, ymax, xmax] = box;
  const padY = 6;
  const padX = 6;

  const topNorm = Math.max(0, ymin - padY) / 1000;
  const leftNorm = Math.max(0, xmin - padX) / 1000;
  const bottomNorm = Math.min(1000, ymax + padY) / 1000;
  const rightNorm = Math.min(1000, xmax + padX) / 1000;

  const sx = Math.floor(leftNorm * sourceCanvas.width);
  const sy = Math.floor(topNorm * sourceCanvas.height);
  const sw = Math.max(8, Math.round((rightNorm - leftNorm) * sourceCanvas.width));
  const sh = Math.max(8, Math.round((bottomNorm - topNorm) * sourceCanvas.height));

  const safeSw = Math.min(sw, sourceCanvas.width - sx);
  const safeSh = Math.min(sh, sourceCanvas.height - sy);
  if (safeSw < 8 || safeSh < 8) return null;

  const scale = Math.min(1, options.maxDim / Math.max(safeSw, safeSh));
  const outW = Math.max(16, Math.round(safeSw * scale));
  const outH = Math.max(16, Math.round(safeSh * scale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(sourceCanvas, sx, sy, safeSw, safeSh, 0, 0, outW, outH);

  if (options.makeLightTransparent) {
    try {
      const imgData = ctx.getImageData(0, 0, outW, outH);
      const data = imgData.data;
      let nonWhitePixels = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (r > 240 && g > 240 && b > 240) {
          data[i + 3] = 0;
        } else {
          nonWhitePixels += 1;
        }
      }
      // Guard against cropping a completely blank white region
      if (nonWhitePixels < outW * outH * 0.015) {
        return null;
      }
      ctx.putImageData(imgData, 0, 0);
      return {
        dataUrl: outCanvas.toDataURL('image/png'),
        aspectRatio: Number((outW / outH).toFixed(3)),
      };
    } catch {
      // Fallback to standard PNG output if getImageData fails
    }
  }

  return {
    dataUrl: outCanvas.toDataURL('image/png'),
    aspectRatio: Number((outW / outH).toFixed(3)),
  };
}

export async function extractTemplateVisualMedia(
  file: File,
  boxes: {
    emblemCropBox?: TemplateNormalizedCropBox | null;
    secondaryEmblemCropBox?: TemplateNormalizedCropBox | null;
    watermarkCropBox?: TemplateNormalizedCropBox | null;
    questionMediaJobs?: TemplateQuestionMediaJob[];
  }
): Promise<ExtractedMediaResult> {
  const hasEmblemBox = isValidCropBox(boxes.emblemCropBox);
  const hasSecondaryEmblemBox = isValidCropBox(boxes.secondaryEmblemCropBox);
  const hasWatermarkBox = isValidCropBox(boxes.watermarkCropBox);
  const validQuestionJobs = (boxes.questionMediaJobs ?? []).filter(
    (job) =>
      Number.isInteger(job.questionIndex) &&
      job.questionIndex >= 0 &&
      isValidCropBox(job.cropBox)
  );

  if (
    !hasEmblemBox &&
    !hasSecondaryEmblemBox &&
    !hasWatermarkBox &&
    validQuestionJobs.length === 0
  ) {
    return {};
  }

  const nameLower = (file.name || '').toLowerCase();
  const mimeLower = (file.type || '').toLowerCase();
  const isPdf = nameLower.endsWith('.pdf') || mimeLower === 'application/pdf';
  const isImage =
    mimeLower.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(nameLower);

  if (!isPdf && !isImage) {
    return {};
  }

  try {
    const pageCanvasCache = new Map<number, HTMLCanvasElement | null>();
    let pdfDoc: pdfjsLib.PDFDocumentProxy | null = null;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    if (isPdf) {
      const buffer = await file.arrayBuffer();
      loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
      pdfDoc = await loadingTask.promise;
    }

    const getPageCanvas = async (
      pageNumber: number
    ): Promise<HTMLCanvasElement | null> => {
      const normalizedPage =
        isImage ? 1 : Math.max(1, Math.min(6, Math.round(pageNumber || 1)));

      if (pageCanvasCache.has(normalizedPage)) {
        return pageCanvasCache.get(normalizedPage) ?? null;
      }

      if (isImage) {
        const imgCanvas = await renderImageFileToCanvas(file);
        pageCanvasCache.set(1, imgCanvas);
        return imgCanvas;
      }

      if (!pdfDoc || normalizedPage > pdfDoc.numPages) {
        pageCanvasCache.set(normalizedPage, null);
        return null;
      }

      const page = await pdfDoc.getPage(normalizedPage);
      const viewportBase = page.getViewport({ scale: 1 });
      const targetScale = Math.min(
        2.4,
        Math.max(1.2, 1600 / Math.max(1, viewportBase.width))
      );
      const viewport = page.getViewport({ scale: targetScale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        pageCanvasCache.set(normalizedPage, null);
        return null;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, canvas, viewport }).promise;
      pageCanvasCache.set(normalizedPage, canvas);
      return canvas;
    };

    try {
      const result: ExtractedMediaResult = {};

      if (hasEmblemBox || hasSecondaryEmblemBox || hasWatermarkBox) {
        const page1Canvas = await getPageCanvas(1);
        if (page1Canvas) {
          if (hasEmblemBox && boxes.emblemCropBox) {
            const cropped = cropRegionFromCanvas(page1Canvas, boxes.emblemCropBox, {
              maxDim: 260,
              makeLightTransparent: true,
            });
            if (cropped) {
              result.emblemUrl = cropped.dataUrl;
              result.emblemAspectRatio = cropped.aspectRatio;
            }
          }

          if (hasSecondaryEmblemBox && boxes.secondaryEmblemCropBox) {
            const cropped = cropRegionFromCanvas(
              page1Canvas,
              boxes.secondaryEmblemCropBox,
              {
                maxDim: 260,
                makeLightTransparent: true,
              }
            );
            if (cropped) {
              result.secondaryEmblemUrl = cropped.dataUrl;
              result.secondaryEmblemAspectRatio = cropped.aspectRatio;
            }
          }

          if (hasWatermarkBox && boxes.watermarkCropBox) {
            const cropped = cropRegionFromCanvas(
              page1Canvas,
              boxes.watermarkCropBox,
              {
                maxDim: 480,
                makeLightTransparent: true,
              }
            );
            if (cropped) {
              result.watermarkUrl = cropped.dataUrl;
            }
          }
        }
      }

      if (validQuestionJobs.length > 0) {
        const questionImages: ExtractedQuestionMedia[] = [];
        for (const job of validQuestionJobs) {
          const pageCanvas = await getPageCanvas(job.pageNumber);
          if (!pageCanvas) continue;
          const cropped = cropRegionFromCanvas(pageCanvas, job.cropBox, {
            maxDim: 720,
            makeLightTransparent: false,
          });
          if (cropped) {
            questionImages.push({
              questionIndex: job.questionIndex,
              dataUrl: cropped.dataUrl,
              aspectRatio: cropped.aspectRatio,
            });
          }
        }
        if (questionImages.length > 0) {
          result.questionImages = questionImages;
        }
      }

      return result;
    } finally {
      if (loadingTask) {
        await loadingTask.destroy();
      }
    }
  } catch (err) {
    console.warn('[template-media] client crop skipped:', err);
    return {};
  }
}

