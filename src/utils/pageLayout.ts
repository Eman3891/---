import type { CSSProperties } from 'react';
import type { ExamDocument, ExamPageLayoutMode } from '../types/exam';

export const A4_PRINTABLE_HEIGHT_PX = 1015;
export const A4_SHEET_WIDTH_PX = 794; // 210mm at 96dpi
export const A4_SHEET_HEIGHT_PX = 1123; // 297mm at 96dpi
export const A4_PAGE1_BREAK_OFFSET_PX = 1047; // 297mm minus 20mm vertical print margins
export const A4_PAGE_HEIGHT_MM = 297;
export const A4_PAGE_WIDTH_MM = 210;
export const A4_MARGIN_MM = 8;

export interface ExamDensityVars {
  scale: number;
  bodyFontPx: number;
  headerFontPx: number;
  titleFontPx: number;
  footerFontPx: number;
  lineHeight: number;
  cellPadYPx: number;
  headerPadYPx: number;
  itemGapPx: number;
  promptGapPx: number;
  answerLineHeightPx: number;
  emblemHeightPx: number;
  sheetPadPx: number;
}

export interface DocxDensityMetrics {
  scale: number;
  bodyHalfPt: number;
  titleHalfPt: number;
  headerHalfPt: number;
  smallHalfPt: number;
  paragraphSpacingAfter: number;
  promptSpacingAfter: number;
  cellMarginTopBottom: number;
  headerCellMarginTopBottom: number;
  answerLineSpacingAfter: number;
  pageMarginTopBottomTwips: number;
  pageMarginSideTwips: number;
  cantSplitRows: boolean;
}

export interface ExamLengthEstimate {
  isLong: boolean;
  estimatedHeightPx: number;
  estimatedPages: number;
  suggestedSinglePageScale: number;
  docxMetrics: DocxDensityMetrics;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function getEffectivePageLayoutMode(
  exam: ExamDocument
): ExamPageLayoutMode {
  return exam.pageLayoutMode === 'single_page' ? 'single_page' : 'two_pages';
}

export interface DensityOverrideOptions {
  baseFontSizePx?: number;
  lineHeightScale?: 'tight' | 'normal' | 'relaxed';
  pageMarginScale?: 'compact' | 'normal' | 'wide';
}

function getLineHeightBase(scale?: 'tight' | 'normal' | 'relaxed'): number {
  if (scale === 'tight') return 1.38;
  if (scale === 'relaxed') return 1.72;
  return 1.55;
}

export function computeExamDensityVars(
  scale: number,
  overrides?: DensityOverrideOptions
): ExamDensityVars {
  const s = clamp(scale, 0.56, 1.0);
  const tight = s * s;
  const baseBody = clamp(overrides?.baseFontSizePx ?? 13.5, 11, 15);
  const baseLh = getLineHeightBase(overrides?.lineHeightScale);
  const marginBonus =
    overrides?.pageMarginScale === 'compact'
      ? 0.82
      : overrides?.pageMarginScale === 'wide'
        ? 1.18
        : 1.0;

  return {
    scale: s,
    bodyFontPx: Number(clamp(baseBody * s, 9.0, 15.5).toFixed(2)),
    headerFontPx: Number(
      clamp((baseBody - 1) * Math.max(0.74, s), 9.0, 14).toFixed(2)
    ),
    titleFontPx: Number(
      clamp((baseBody - 1.5) * Math.max(0.8, s), 9.0, 13.5).toFixed(2)
    ),
    footerFontPx: Number(clamp(11 * Math.max(0.8, s), 9, 12).toFixed(2)),
    lineHeight: Number(
      (s >= 0.94
        ? baseLh
        : s >= 0.78
          ? Math.max(1.22, baseLh - 0.2)
          : s >= 0.66
            ? 1.18
            : 1.1
      ).toFixed(2)
    ),
    cellPadYPx: Math.round(clamp(11 * tight * marginBonus, 2, 16)),
    headerPadYPx: Math.round(clamp(10 * Math.max(0.45, tight), 4, 14)),
    itemGapPx: Math.round(clamp(6 * tight, 1, 8)),
    promptGapPx: Math.round(clamp(7 * tight, 2, 10)),
    answerLineHeightPx: Math.round(clamp(20 * Math.max(0.5, s), 10, 22)),
    emblemHeightPx: Math.round(clamp(48 * Math.max(0.6, s), 28, 52)),
    sheetPadPx: Math.round(clamp(28 * Math.max(0.5, s) * marginBonus, 12, 36)),
  };
}

export function getExamCssVarRecord(
  scale: number,
  overrides?: DensityOverrideOptions
): Record<string, string> {
  const v = computeExamDensityVars(scale, overrides);
  return {
    '--exam-body-size': `${v.bodyFontPx}px`,
    '--exam-header-size': `${v.headerFontPx}px`,
    '--exam-title-size': `${v.titleFontPx}px`,
    '--exam-footer-size': `${v.footerFontPx}px`,
    '--exam-line-height': `${v.lineHeight}`,
    '--exam-cell-py': `${v.cellPadYPx}px`,
    '--exam-header-py': `${v.headerPadYPx}px`,
    '--exam-item-gap': `${v.itemGapPx}px`,
    '--exam-prompt-gap': `${v.promptGapPx}px`,
    '--exam-answer-line-h': `${v.answerLineHeightPx}px`,
    '--exam-emblem-h': `${v.emblemHeightPx}px`,
  };
}

export function getExamCssStyleObject(
  scale: number,
  overrides?: DensityOverrideOptions
): CSSProperties {
  return getExamCssVarRecord(scale, overrides) as unknown as CSSProperties;
}

export function applyExamCssVarsToElement(
  element: HTMLElement,
  scale: number,
  overrides?: DensityOverrideOptions
): void {
  const vars = getExamCssVarRecord(scale, overrides);
  Object.entries(vars).forEach(([key, val]) => {
    element.style.setProperty(key, val);
  });
}

export function autoFitSinglePageExamDom(
  sheetEl: HTMLElement,
  sectionEl: HTMLElement,
  targetHeightPx = A4_PRINTABLE_HEIGHT_PX,
  overrides?: DensityOverrideOptions
): { scale: number; measuredHeight: number; fitsSinglePage: boolean } {
  applyExamCssVarsToElement(sheetEl, 1.0, overrides);
  let measuredHeight = sectionEl.scrollHeight;
  if (measuredHeight <= targetHeightPx) {
    return { scale: 1.0, measuredHeight, fitsSinglePage: true };
  }

  let chosenScale = 0.56;
  for (let candidate = 0.96; candidate >= 0.56; candidate -= 0.02) {
    const rounded = Number(candidate.toFixed(2));
    applyExamCssVarsToElement(sheetEl, rounded, overrides);
    measuredHeight = sectionEl.scrollHeight;
    if (measuredHeight <= targetHeightPx) {
      chosenScale = rounded;
      return { scale: chosenScale, measuredHeight, fitsSinglePage: true };
    }
  }

  return {
    scale: chosenScale,
    measuredHeight: sectionEl.scrollHeight,
    fitsSinglePage: sectionEl.scrollHeight <= targetHeightPx,
  };
}

export function estimateExamVisualDensity(
  exam: ExamDocument
): ExamLengthEstimate {
  let estimatedPx = 185; // header + table header + footer

  for (const q of exam.questions) {
    estimatedPx += 48; // prompt title + cell padding + border

    if (q.type === 'matching') {
      const pairs = q.matchingPairs ?? [];
      estimatedPx += 34; // column titles row
      for (const pair of pairs) {
        const longest = Math.max(pair.columnA.length, pair.columnB.length);
        const lines = Math.max(1, Math.ceil(longest / 28));
        estimatedPx += 12 + lines * 20;
      }
    } else if (q.type === 'text_image_matching') {
      const pairs = q.matchingPairs ?? [];
      estimatedPx += 34;
      for (const pair of pairs) {
        const lines = Math.max(1, Math.ceil(pair.columnA.length / 28));
        estimatedPx += Math.max(66, 14 + lines * 20);
      }
    } else if (q.type === 'comparison_table') {
      const rows = q.comparisonRows ?? [];
      estimatedPx += 34;
      for (const row of rows) {
        const longest = Math.max(
          row.criterion.length,
          ...row.values.map((v) => v.length)
        );
        const lines = Math.max(1, Math.ceil(longest / 22));
        estimatedPx += 14 + lines * 20;
      }
    } else if (q.type === 'mcq') {
      for (const item of q.items) {
        const totalChars =
          item.text.length + (item.choices ?? []).join('  ،  ').length + 8;
        const lines = Math.max(1, Math.ceil(totalChars / 66));
        estimatedPx += 8 + lines * 21;
      }
    } else if (q.type === 'essay') {
      for (const item of q.items) {
        const lines = Math.max(1, Math.ceil(item.text.length / 66));
        estimatedPx += 8 + lines * 21 + (item.answerLines ?? 0) * 24;
      }
    } else if (q.type === 'image_question') {
      const singleImg = q.images?.[0];
      const unifiedSize = Math.max(
        20,
        Math.min(100, q.imageSizePercent ?? singleImg?.sizePercent ?? 50)
      );
      const subItems = q.items.filter((item) => item.text.trim().length > 0);
      const isBeside =
        q.subQuestionPlacement === 'beside' &&
        subItems.length > 0 &&
        Boolean(singleImg);

      if (isBeside && singleImg) {
        const colPct = Math.min(72, unifiedSize);
        const colW = (560 * colPct) / 100;
        const ratio = Math.max(0.4, Math.min(3, singleImg.aspectRatio || 1.35));
        const imgH =
          Math.round(colW / ratio) + (singleImg.caption?.trim() ? 22 : 0) + 10;
        let textH = 0;
        for (const item of subItems) {
          const lines = Math.max(1, Math.ceil(item.text.length / 40));
          textH += 6 + lines * 21;
        }
        estimatedPx += Math.max(imgH, textH);
      } else {
        if (singleImg) {
          const ratio = Math.max(
            0.4,
            Math.min(3, singleImg.aspectRatio || 1.35)
          );
          const imgW = (560 * unifiedSize) / 100;
          const imgH =
            Math.round(imgW / ratio) + (singleImg.caption?.trim() ? 24 : 0);
          estimatedPx += imgH + 12;
        }
        for (const item of subItems) {
          const lines = Math.max(1, Math.ceil(item.text.length / 66));
          estimatedPx += 6 + lines * 21;
        }
      }
    } else {
      for (const item of q.items) {
        const lines = Math.max(1, Math.ceil(item.text.length / 66));
        estimatedPx += 6 + lines * 21;
      }
    }
  }

  const isLong = estimatedPx > A4_PRINTABLE_HEIGHT_PX;
  const estimatedPages = Math.max(
    1,
    Math.ceil(estimatedPx / A4_PRINTABLE_HEIGHT_PX)
  );
  const suggestedSinglePageScale = isLong
    ? Number(clamp(A4_PRINTABLE_HEIGHT_PX / estimatedPx, 0.58, 0.96).toFixed(2))
    : 1.0;

  const mode = getEffectivePageLayoutMode(exam);
  const docxScale =
    mode === 'single_page' && isLong ? suggestedSinglePageScale : 1.0;
  const docxTight = docxScale * docxScale;

  const designFontPx =
    exam.pageFontSize ??
    exam.templateDesign?.typographyAndSpacing.baseFontSizePx;
  const fontScaleRatio = designFontPx ? clamp(designFontPx / 13, 0.84, 1.2) : 1.0;
  const designMarginScale = exam.templateDesign?.typographyAndSpacing.pageMarginScale;
  const basePageMarginTwips =
    designMarginScale === 'compact'
      ? 460
      : designMarginScale === 'wide'
        ? 860
        : 648;
  const baseBodyHalfPt = Math.round(22 * fontScaleRatio);
  const baseTitleHalfPt = Math.round(24 * fontScaleRatio);
  const baseHeaderHalfPt = Math.round(21 * fontScaleRatio);
  const baseSmallHalfPt = Math.round(20 * fontScaleRatio);

  const docxMetrics: DocxDensityMetrics =
    mode === 'single_page' && isLong
      ? {
          scale: docxScale,
          bodyHalfPt: Math.round(clamp(baseBodyHalfPt * docxScale, 15, 26)),
          titleHalfPt: Math.round(clamp(baseTitleHalfPt * docxScale, 17, 28)),
          headerHalfPt: Math.round(
            clamp(baseHeaderHalfPt * Math.max(0.78, docxScale), 16, 25)
          ),
          smallHalfPt: Math.round(
            clamp(baseSmallHalfPt * Math.max(0.78, docxScale), 15, 24)
          ),
          paragraphSpacingAfter: Math.round(clamp(70 * docxTight, 12, 70)),
          promptSpacingAfter: Math.round(clamp(95 * docxTight, 20, 95)),
          cellMarginTopBottom: Math.round(clamp(95 * docxTight, 28, 95)),
          headerCellMarginTopBottom: Math.round(
            clamp(90 * Math.max(0.5, docxTight), 35, 90)
          ),
          answerLineSpacingAfter: Math.round(
            clamp(120 * Math.max(0.5, docxScale), 45, 120)
          ),
          pageMarginTopBottomTwips: Math.round(
            clamp(basePageMarginTwips * Math.max(0.58, docxScale), 340, 860)
          ),
          pageMarginSideTwips: Math.round(
            clamp(basePageMarginTwips * Math.max(0.7, docxScale), 420, 860)
          ),
          cantSplitRows: false,
        }
      : {
          scale: 1.0,
          bodyHalfPt: baseBodyHalfPt,
          titleHalfPt: baseTitleHalfPt,
          headerHalfPt: baseHeaderHalfPt,
          smallHalfPt: baseSmallHalfPt,
          paragraphSpacingAfter: 70,
          promptSpacingAfter: 95,
          cellMarginTopBottom: 95,
          headerCellMarginTopBottom: 90,
          answerLineSpacingAfter: 120,
          pageMarginTopBottomTwips: basePageMarginTwips,
          pageMarginSideTwips: basePageMarginTwips,
          cantSplitRows: true,
        };

  return {
    isLong,
    estimatedHeightPx: estimatedPx,
    estimatedPages,
    suggestedSinglePageScale,
    docxMetrics,
  };
}

/**
 * Computes clean canvas Y-offsets for multi-page slicing so every new page
 * starts cleanly from a new question header (`tr.exam-question-row`), falling
 * back to sub-items only when a single question itself exceeds one page.
 */
export function computeCleanPageSlices(
  sectionEl: HTMLElement,
  canvasHeight: number,
  pixelRatio: number,
  sliceHeightPx: number
): Array<{ offsetY: number; height: number }> {
  if (canvasHeight <= sliceHeightPx) {
    return [{ offsetY: 0, height: canvasHeight }];
  }

  const sectionTop = sectionEl.getBoundingClientRect().top;
  const toCandidateOffsets = (selector: string) =>
    Array.from(sectionEl.querySelectorAll<HTMLElement>(selector))
      .map((el) =>
        Math.round((el.getBoundingClientRect().bottom - sectionTop) * pixelRatio)
      )
      .filter((y) => y > 0 && y < canvasHeight)
      .sort((a, b) => a - b);

  const questionRowCandidates = toCandidateOffsets('[data-preview-question-id]');
  const subItemCandidates = toCandidateOffsets('ol > li, tbody > tr');

  const slices: Array<{ offsetY: number; height: number }> = [];
  let offsetY = 0;

  while (offsetY < canvasHeight) {
    const maxEnd = Math.min(canvasHeight, offsetY + sliceHeightPx);
    if (maxEnd >= canvasHeight) {
      slices.push({ offsetY, height: canvasHeight - offsetY });
      break;
    }

    const minQuestionEnd = offsetY + Math.floor(sliceHeightPx * 0.28);
    const minFallbackEnd = offsetY + Math.floor(sliceHeightPx * 0.45);
    let chosenEnd: number | null = null;

    for (let i = questionRowCandidates.length - 1; i >= 0; i -= 1) {
      const candidate = questionRowCandidates[i];
      if (candidate <= maxEnd && candidate >= minQuestionEnd) {
        chosenEnd = candidate;
        break;
      }
    }

    if (chosenEnd === null) {
      for (let i = subItemCandidates.length - 1; i >= 0; i -= 1) {
        const candidate = subItemCandidates[i];
        if (candidate <= maxEnd && candidate >= minFallbackEnd) {
          chosenEnd = candidate;
          break;
        }
      }
    }

    const finalEnd = chosenEnd ?? maxEnd;
    const chunkHeight = Math.max(1, finalEnd - offsetY);
    slices.push({ offsetY, height: chunkHeight });
    offsetY += chunkHeight;
  }

  return slices;
}
