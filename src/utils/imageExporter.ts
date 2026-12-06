import { toCanvas } from 'html-to-image';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { ExamPaperPreview } from '../components/ExamPaperPreview';
import type { ExamDocument, ExamPrintColorMode } from '../types/exam';
import { getExamLanguage } from './examLogic';
import {
  A4_MARGIN_MM,
  A4_PAGE_HEIGHT_MM,
  A4_PAGE_WIDTH_MM,
  A4_PRINTABLE_HEIGHT_PX,
  type DensityOverrideOptions,
  applyExamCssVarsToElement,
  autoFitSinglePageExamDom,
  computeCleanPageSlices,
  getEffectivePageLayoutMode,
} from './pageLayout';
import { prepareExamForExport } from './printColorMode';

function waitFrames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    const step = (remaining: number) => {
      if (remaining <= 0) {
        resolve();
        return;
      }
      requestAnimationFrame(() => step(remaining - 1));
    };
    step(count);
  });
}

async function waitForImages(container: HTMLElement): Promise<void> {
  const images = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          window.setTimeout(done, 3000);
        })
    )
  );
}

function triggerDataUrlDownload(dataUrl: string, fileName: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function downloadExamAsJpg(
  rawExam: ExamDocument,
  includeAnswerKey = false,
  colorMode: ExamPrintColorMode = 'color'
): Promise<void> {
  const exam = await prepareExamForExport(rawExam, colorMode);
  const isLandscape = exam.pageOrientation === 'landscape';
  const stageWidthPx = isLandscape ? '1123px' : '794px';
  const effectivePrintableHeight = isLandscape ? 690 : A4_PRINTABLE_HEIGHT_PX;
  const design = exam.templateDesign;
  const baseFontSizePx =
    exam.pageFontSize ?? design?.typographyAndSpacing.baseFontSizePx;
  const densityOverrides: DensityOverrideOptions | undefined =
    baseFontSizePx !== undefined || design
      ? {
          baseFontSizePx,
          lineHeightScale: design?.typographyAndSpacing.lineHeightScale,
          pageMarginScale: design?.typographyAndSpacing.pageMarginScale,
        }
      : undefined;

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.top = '0';
  host.style.left = '0';
  host.style.width = stageWidthPx;
  host.style.opacity = '0';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-50';
  host.setAttribute('aria-hidden', 'true');

  const isEnglish = getExamLanguage(exam.header) === 'en';
  const stage = document.createElement('div');
  stage.setAttribute('dir', isEnglish ? 'ltr' : 'rtl');
  stage.setAttribute('lang', isEnglish ? 'en' : 'ar');
  stage.style.width = stageWidthPx;
  stage.style.backgroundColor = '#ffffff';
  stage.style.color = '#000000';
  host.appendChild(stage);
  document.body.appendChild(host);

  const root = createRoot(stage);
  const layoutMode = getEffectivePageLayoutMode(exam);

  try {
    root.render(
      createElement(ExamPaperPreview, {
        exam,
        showAnswerKey: includeAnswerKey,
        colorMode,
        forPdf: true,
      })
    );

    await waitFrames(3);
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    await waitForImages(stage);
    await waitFrames(1);

    const sheetEl =
      stage.querySelector<HTMLElement>('.exam-paper-sheet') ?? stage;
    const examSection = stage.querySelector<HTMLElement>(
      '[data-pdf-section="exam"]'
    );

    if (layoutMode === 'single_page' && examSection) {
      autoFitSinglePageExamDom(
        sheetEl,
        examSection,
        effectivePrintableHeight,
        densityOverrides
      );
      await waitFrames(2);
    } else {
      applyExamCssVarsToElement(sheetEl, 1.0, densityOverrides);
      await waitFrames(1);
    }

    const sections = Array.from(
      stage.querySelectorAll<HTMLElement>('[data-pdf-section]')
    );
    const targets = sections.length > 0 ? sections : [stage];

    const safeSubject =
      exam.header.subject.trim().replace(/\s+/g, '_') || 'اختبار';
    const safeGrade = exam.header.grade.trim().replace(/\s+/g, '_') || '';
    const baseName = safeGrade ? `${safeSubject}_${safeGrade}` : safeSubject;

    const marginScale = design?.typographyAndSpacing.pageMarginScale ?? 'normal';
    const marginMm =
      marginScale === 'compact' ? 5 : marginScale === 'wide' ? 12 : A4_MARGIN_MM;
    const paddingPx = Math.round((marginMm / A4_MARGIN_MM) * 36);
    const pixelRatio = 2.5;
    const pageWidthMm = isLandscape ? A4_PAGE_HEIGHT_MM : A4_PAGE_WIDTH_MM;
    const pageHeightMm = isLandscape ? A4_PAGE_WIDTH_MM : A4_PAGE_HEIGHT_MM;
    const contentWidthMm = pageWidthMm - marginMm * 2;
    const contentHeightMm = pageHeightMm - marginMm * 2;
    let downloadCounter = 0;

    const examPageSectionsCount = targets.filter((el) => {
      const tag = el.getAttribute('data-pdf-section');
      return tag === 'exam' || tag === 'exam-page';
    }).length;
    let examPageNumber = 0;

    for (const section of targets) {
      const sectionTag = section.getAttribute('data-pdf-section');
      const isExamSection =
        sectionTag === 'exam' || sectionTag === 'exam-page';
      const width = Math.max(1, section.offsetWidth);
      const height = Math.max(1, section.offsetHeight);

      const captured = await toCanvas(section, {
        pixelRatio,
        backgroundColor: '#ffffff',
        width,
        height,
      });

      const sliceHeightPx = Math.max(
        1,
        Math.floor((contentHeightMm * captured.width) / contentWidthMm)
      );

      const slices =
        isExamSection && layoutMode === 'two_pages'
          ? computeCleanPageSlices(
              section,
              captured.height,
              pixelRatio,
              sliceHeightPx
            )
          : [{ offsetY: 0, height: captured.height }];

      for (let sIdx = 0; sIdx < slices.length; sIdx += 1) {
        const slice = slices[sIdx];
        const outCanvas = document.createElement('canvas');
        outCanvas.width = captured.width + paddingPx * 2;
        outCanvas.height = slice.height + paddingPx * 2;

        const ctx = outCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
          ctx.drawImage(
            captured,
            0,
            slice.offsetY,
            captured.width,
            slice.height,
            paddingPx,
            paddingPx,
            captured.width,
            slice.height
          );
        }

        const jpgDataUrl = outCanvas.toDataURL('image/jpeg', 0.95);
        let fileName = `${baseName}.jpg`;
        if (sectionTag === 'answer-key') {
          fileName = isEnglish
            ? `${baseName}_Answer_Key.jpg`
            : `${baseName}_نموذج_الإجابة.jpg`;
        } else if (examPageSectionsCount > 1 || slices.length > 1) {
          examPageNumber += 1;
          fileName = isEnglish
            ? `${baseName}_Page_${examPageNumber}.jpg`
            : `${baseName}_صفحة_${examPageNumber}.jpg`;
        } else if (targets.length > 1) {
          fileName = isEnglish
            ? `${baseName}_Questions.jpg`
            : `${baseName}_ورقة_الأسئلة.jpg`;
        }

        if (downloadCounter > 0) {
          await new Promise((r) => window.setTimeout(r, 180));
        }
        triggerDataUrlDownload(jpgDataUrl, fileName);
        downloadCounter += 1;
      }
    }
  } finally {
    root.unmount();
    host.remove();
  }
}
