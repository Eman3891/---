import { toCanvas } from 'html-to-image';
import { jsPDF } from 'jspdf';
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

export async function downloadExamAsPdf(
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

    const pdf = new jsPDF({
      orientation: isLandscape ? 'landscape' : 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const marginScale = design?.typographyAndSpacing.pageMarginScale ?? 'normal';
    const marginMm =
      marginScale === 'compact' ? 5 : marginScale === 'wide' ? 12 : A4_MARGIN_MM;
    const pageWidthMm = isLandscape ? A4_PAGE_HEIGHT_MM : A4_PAGE_WIDTH_MM;
    const pageHeightMm = isLandscape ? A4_PAGE_WIDTH_MM : A4_PAGE_HEIGHT_MM;
    const contentWidthMm = pageWidthMm - marginMm * 2;
    const contentHeightMm = pageHeightMm - marginMm * 2;
    const pixelRatio = 2;
    let isFirstPage = true;

    for (const section of targets) {
      const sectionTag = section.getAttribute('data-pdf-section');
      const width = Math.max(1, section.offsetWidth);
      const height = Math.max(1, section.offsetHeight);
      const canvas = await toCanvas(section, {
        pixelRatio,
        backgroundColor: '#ffffff',
        width,
        height,
      });

      if (sectionTag === 'exam' && layoutMode === 'single_page') {
        const fitRatio = Math.min(
          contentWidthMm / canvas.width,
          contentHeightMm / canvas.height
        );
        const renderWidthMm = canvas.width * fitRatio;
        const renderHeightMm = canvas.height * fitRatio;
        const offsetX = marginMm + (contentWidthMm - renderWidthMm) / 2;

        if (!isFirstPage) {
          pdf.addPage();
        }
        isFirstPage = false;

        pdf.addImage(
          canvas.toDataURL('image/png'),
          'PNG',
          offsetX,
          marginMm,
          renderWidthMm,
          renderHeightMm,
          undefined,
          'FAST'
        );
        continue;
      }

      const sliceHeightPx = Math.max(
        1,
        Math.floor((contentHeightMm * canvas.width) / contentWidthMm)
      );
      const slices = computeCleanPageSlices(
        section,
        canvas.height,
        pixelRatio,
        sliceHeightPx
      );

      for (const slice of slices) {
        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = slice.height;

        const ctx = sliceCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
          ctx.drawImage(
            canvas,
            0,
            slice.offsetY,
            canvas.width,
            slice.height,
            0,
            0,
            canvas.width,
            slice.height
          );
        }

        const renderHeightMm = (slice.height * contentWidthMm) / canvas.width;
        if (!isFirstPage) {
          pdf.addPage();
        }
        isFirstPage = false;

        pdf.addImage(
          sliceCanvas.toDataURL('image/png'),
          'PNG',
          marginMm,
          marginMm,
          contentWidthMm,
          renderHeightMm,
          undefined,
          'FAST'
        );
      }
    }

    const safeSubject =
      exam.header.subject.trim().replace(/\s+/g, '_') || 'اختبار';
    const safeGrade = exam.header.grade.trim().replace(/\s+/g, '_') || '';
    const fileName = safeGrade
      ? `${safeSubject}_${safeGrade}.pdf`
      : `${safeSubject}.pdf`;

    pdf.save(fileName);
  } finally {
    root.unmount();
    host.remove();
  }
}
