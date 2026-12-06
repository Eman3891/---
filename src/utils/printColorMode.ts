import type { ExamDocument, ExamPrintColorMode } from '../types/exam';
import { cloneTemplateDesign, normalizeHexColor } from './templateDesign';

const DEFAULT_REPUBLIC_EMBLEM_URL = '/assets/aistudio/____3_3550f6a3.jpg';
const grayscaleImageCache = new Map<string, string>();

function isNearWhiteHex(hex: string): boolean {
  const normalized = normalizeHexColor(hex, '#FFFFFF');
  const r = Number.parseInt(normalized.slice(1, 3), 16);
  const g = Number.parseInt(normalized.slice(3, 5), 16);
  const b = Number.parseInt(normalized.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.96;
}

export function applyColorModeToExam(
  exam: ExamDocument,
  colorMode: ExamPrintColorMode = 'color'
): ExamDocument {
  if (colorMode !== 'normal' || !exam.templateDesign) {
    return exam;
  }

  const nextDesign = cloneTemplateDesign(exam.templateDesign);
  const { palette } = nextDesign;

  nextDesign.palette = {
    primaryColor: '#000000',
    borderColor: '#000000',
    headerBgColor: isNearWhiteHex(palette.headerBgColor) ? '#FFFFFF' : '#F1F5F9',
    headerTextColor: '#000000',
    questionHeaderBgColor: isNearWhiteHex(palette.questionHeaderBgColor)
      ? '#FFFFFF'
      : '#F3F4F6',
    tableHeaderBgColor: isNearWhiteHex(palette.tableHeaderBgColor)
      ? '#FFFFFF'
      : '#E5E7EB',
  };

  return {
    ...exam,
    templateDesign: nextDesign,
  };
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = src;
  });
}

async function convertImageUrlToGrayscaleDataUrl(
  src: string | undefined
): Promise<string | undefined> {
  if (!src) return src;
  const cached = grayscaleImageCache.get(src);
  if (cached) return cached;

  try {
    const img = await loadHtmlImage(src);
    const width = Math.max(1, img.naturalWidth || img.width);
    const height = Math.max(1, img.naturalHeight || img.height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return src;

    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    let hasAlpha = false;
    for (let i = 0; i < data.length; i += 4) {
      const lum = Math.round(
        0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
      );
      // Slight contrast boost so scanned line-art & logos print crisply
      const boosted = Math.max(
        0,
        Math.min(255, Math.round((lum - 128) * 1.08 + 128))
      );
      data[i] = boosted;
      data[i + 1] = boosted;
      data[i + 2] = boosted;
      if (data[i + 3] < 250) {
        hasAlpha = true;
      }
    }

    ctx.putImageData(imageData, 0, 0);
    const isPngSource =
      hasAlpha ||
      src.startsWith('data:image/png') ||
      src.toLowerCase().endsWith('.png');
    const converted = isPngSource
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.92);

    if (grayscaleImageCache.size > 60) {
      grayscaleImageCache.clear();
    }
    grayscaleImageCache.set(src, converted);
    return converted;
  } catch {
    return src;
  }
}

export async function prepareExamForExport(
  exam: ExamDocument,
  colorMode: ExamPrintColorMode = 'color'
): Promise<ExamDocument> {
  const paletteAdjusted = applyColorModeToExam(exam, colorMode);
  if (colorMode !== 'normal') {
    return paletteAdjusted;
  }

  const useDefaultFallback = paletteAdjusted.templateDesign
    ? paletteAdjusted.templateDesign.useDefaultInstitutionalFallback === true
    : true;
  const rawEmblemUrl =
    paletteAdjusted.header.emblemUrl ||
    (paletteAdjusted.header.showEmblem && useDefaultFallback
      ? DEFAULT_REPUBLIC_EMBLEM_URL
      : undefined);

  const [grayEmblemUrl, graySecondaryEmblemUrl, grayWatermarkUrl, grayQuestions] =
    await Promise.all([
      convertImageUrlToGrayscaleDataUrl(rawEmblemUrl),
      convertImageUrlToGrayscaleDataUrl(
        paletteAdjusted.templateDesign?.headerLayout.secondaryEmblemUrl
      ),
      convertImageUrlToGrayscaleDataUrl(
        paletteAdjusted.templateDesign?.branding.watermarkUrl
      ),
      Promise.all(
        paletteAdjusted.questions.map(async (q) => {
          const nextImages = q.images
            ? await Promise.all(
                q.images.map(async (img) => ({
                  ...img,
                  dataUrl:
                    (await convertImageUrlToGrayscaleDataUrl(img.dataUrl)) ??
                    img.dataUrl,
                }))
              )
            : undefined;

          const nextMatchingPairs =
            q.type === 'text_image_matching' && q.matchingPairs
              ? await Promise.all(
                  q.matchingPairs.map(async (pair) => ({
                    ...pair,
                    columnB:
                      pair.columnB &&
                      (pair.columnB.startsWith('data:image/') ||
                        pair.columnB.startsWith('/'))
                        ? ((await convertImageUrlToGrayscaleDataUrl(
                            pair.columnB
                          )) ?? pair.columnB)
                        : pair.columnB,
                  }))
                )
              : q.matchingPairs;

          return {
            ...q,
            ...(nextImages ? { images: nextImages } : {}),
            ...(nextMatchingPairs ? { matchingPairs: nextMatchingPairs } : {}),
          };
        })
      ),
    ]);

  const nextDesign = paletteAdjusted.templateDesign
    ? {
        ...paletteAdjusted.templateDesign,
        headerLayout: {
          ...paletteAdjusted.templateDesign.headerLayout,
          secondaryEmblemUrl: graySecondaryEmblemUrl,
        },
        branding: {
          ...paletteAdjusted.templateDesign.branding,
          watermarkUrl: grayWatermarkUrl,
        },
      }
    : undefined;

  return {
    ...paletteAdjusted,
    header: {
      ...paletteAdjusted.header,
      emblemUrl: grayEmblemUrl ?? paletteAdjusted.header.emblemUrl,
    },
    templateDesign: nextDesign,
    questions: grayQuestions,
  };
}
