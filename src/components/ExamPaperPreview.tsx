import { AlertTriangle, Minimize2 } from 'lucide-react';
import {
  type CSSProperties,
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { ExamDocument, ExamPrintColorMode } from '../types/exam';
import {
  getExamFontCssVars,
  getEffectiveHeaderFontCss,
} from '../utils/examFonts';
import {
  calculateTotalMarks,
  formatNumber,
  getExamLanguage,
} from '../utils/examLogic';
import {
  A4_PAGE1_BREAK_OFFSET_PX,
  A4_PRINTABLE_HEIGHT_PX,
  A4_SHEET_HEIGHT_PX,
  A4_SHEET_WIDTH_PX,
  type DensityOverrideOptions,
  applyExamCssVarsToElement,
  autoFitSinglePageExamDom,
  getEffectivePageLayoutMode,
} from '../utils/pageLayout';
import { applyColorModeToExam } from '../utils/printColorMode';
import {
  formatChoiceLetterPrefix,
  formatQuestionNumberLabel,
  formatSubItemPrefix,
} from '../utils/templateDesign';
import { MathText } from './MathText';

export type PreviewZoomMode = 'fit' | 'actual';

export interface PreviewLayoutStatus {
  isLong: boolean;
  scale: number;
  measuredHeight: number;
  fitsSinglePage: boolean;
}

interface ExamPaperPreviewProps {
  exam: ExamDocument;
  showAnswerKey?: boolean;
  colorMode?: ExamPrintColorMode;
  forPdf?: boolean;
  zoomMode?: PreviewZoomMode;
  minScale?: number;
  scrollableTray?: boolean;
  activeQuestionId?: string | null;
  highlightedQuestionId?: string | null;
  scrollRequestKey?: number;
  enablePinchZoom?: boolean;
  pinchResetKey?: number;
  onSelectQuestion?: (questionId: string) => void;
  onPreviewScaleChange?: (scale: number) => void;
  onPinchScaleChange?: (scale: number) => void;
  onLayoutStatusChange?: (status: PreviewLayoutStatus) => void;
  onRequestCompressModal?: () => void;
}

function RepublicEmblemSvg({
  isEnglish,
  emblemUrl,
  allowDefaultFallback = true,
}: {
  isEnglish: boolean;
  emblemUrl?: string;
  allowDefaultFallback?: boolean;
}) {
  if (!emblemUrl && !allowDefaultFallback) {
    return null;
  }
  return (
    <img
      src={emblemUrl || '/assets/aistudio/____3_3550f6a3.jpg'}
      alt={isEnglish ? 'School or Official Emblem' : 'شعار المدرسة أو الشعار الرسمي'}
      className="w-auto max-w-[76px] h-auto max-h-[var(--exam-emblem-h,48px)] mx-auto object-contain block"
    />
  );
}

export function ExamPaperPreview({
  exam,
  showAnswerKey = false,
  colorMode = 'color',
  forPdf = false,
  zoomMode = 'fit',
  minScale = 0.32,
  scrollableTray = false,
  activeQuestionId = null,
  highlightedQuestionId = null,
  scrollRequestKey = 0,
  enablePinchZoom = false,
  pinchResetKey = 0,
  onSelectQuestion,
  onPreviewScaleChange,
  onPinchScaleChange,
  onLayoutStatusChange,
  onRequestCompressModal,
}: ExamPaperPreviewProps) {
  const effectiveExam = applyColorModeToExam(exam, colorMode);
  const { header, questions } = effectiveExam;
  const examLanguage = getExamLanguage(header);
  const isEnglish = examLanguage === 'en';
  const sys = isEnglish ? 'western' : header.numeralSystem;
  const totalMarks = calculateTotalMarks(questions);
  const layoutMode = getEffectivePageLayoutMode(effectiveExam);
  const isLandscape = effectiveExam.pageOrientation === 'landscape';
  const borderStyle = effectiveExam.pageBorderStyle ?? 'single';
  const fontCssVars = getExamFontCssVars(effectiveExam.pageFontFamily);
  const design = effectiveExam.templateDesign;
  const baseFontSizePx =
    effectiveExam.pageFontSize ?? design?.typographyAndSpacing.baseFontSizePx;
  const densityOverrides: DensityOverrideOptions | undefined =
    baseFontSizePx !== undefined || design
      ? {
          baseFontSizePx,
          lineHeightScale: design?.typographyAndSpacing.lineHeightScale,
          pageMarginScale: design?.typographyAndSpacing.pageMarginScale,
        }
      : undefined;
  const targetSheetWidthPx = isLandscape ? A4_SHEET_HEIGHT_PX : A4_SHEET_WIDTH_PX;
  const targetSheetHeightPx = isLandscape ? A4_SHEET_WIDTH_PX : A4_SHEET_HEIGHT_PX;

  const trayRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const examSectionRef = useRef<HTMLDivElement | null>(null);
  const examContentRef = useRef<HTMLDivElement | null>(null);
  const headerBoxRef = useRef<HTMLDivElement | null>(null);
  const theadRef = useRef<HTMLTableSectionElement | null>(null);
  const instructionBannerRef = useRef<HTMLDivElement | null>(null);
  const footerRef = useRef<HTMLDivElement | null>(null);
  const [previewLongExam, setPreviewLongExam] = useState(false);
  const [previewFitsSinglePage, setPreviewFitsSinglePage] = useState(true);
  const [isSheetVisible, setIsSheetVisible] = useState(false);
  const [pageSplits, setPageSplits] = useState<number[]>([]);
  const [trayInnerWidth, setTrayInnerWidth] = useState<number>(targetSheetWidthPx);
  const [rawSheetHeight, setRawSheetHeight] = useState<number>(A4_SHEET_HEIGHT_PX);
  const [pinchScale, setPinchScale] = useState<number>(1);
  const pinchScaleRef = useRef<number>(1);
  const pinchGestureRef = useRef<{
    active: boolean;
    startDist: number;
    startScale: number;
  }>({ active: false, startDist: 1, startScale: 1 });
  const pendingScrollAnchorRef = useRef<{
    ratio: number;
    focalX: number;
    focalY: number;
  } | null>(null);

  useEffect(() => {
    pinchScaleRef.current = pinchScale;
    onPinchScaleChange?.(pinchScale);
  }, [pinchScale, onPinchScaleChange]);

  useEffect(() => {
    if (pinchResetKey > 0) {
      pinchScaleRef.current = 1;
      setPinchScale(1);
    }
  }, [pinchResetKey]);

  useEffect(() => {
    if (forPdf || !enablePinchZoom) return;
    const trayEl = trayRef.current;
    if (!trayEl) return;

    const getTouchDistance = (t1: Touch, t2: Touch) =>
      Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dist = getTouchDistance(e.touches[0], e.touches[1]);
        pinchGestureRef.current = {
          active: true,
          startDist: Math.max(1, dist),
          startScale: pinchScaleRef.current,
        };
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      e.preventDefault();
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = getTouchDistance(t1, t2);
      if (!pinchGestureRef.current.active) {
        pinchGestureRef.current = {
          active: true,
          startDist: Math.max(1, dist),
          startScale: pinchScaleRef.current,
        };
        return;
      }

      const rawScale =
        pinchGestureRef.current.startScale *
        (dist / pinchGestureRef.current.startDist);
      const nextScale = Math.round(Math.min(3, Math.max(1, rawScale)) * 100) / 100;
      const prevScale = pinchScaleRef.current;
      if (Math.abs(nextScale - prevScale) < 0.01) return;

      const rect = trayEl.getBoundingClientRect();
      const focalX = (t1.clientX + t2.clientX) / 2 - rect.left;
      const focalY = (t1.clientY + t2.clientY) / 2 - rect.top;
      pendingScrollAnchorRef.current = {
        ratio: nextScale / prevScale,
        focalX,
        focalY,
      };
      pinchScaleRef.current = nextScale;
      setPinchScale(nextScale);
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchGestureRef.current.active = false;
      }
    };

    trayEl.addEventListener('touchstart', handleTouchStart, { passive: true });
    trayEl.addEventListener('touchmove', handleTouchMove, { passive: false });
    trayEl.addEventListener('touchend', handleTouchEnd, { passive: true });
    trayEl.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      trayEl.removeEventListener('touchstart', handleTouchStart);
      trayEl.removeEventListener('touchmove', handleTouchMove);
      trayEl.removeEventListener('touchend', handleTouchEnd);
      trayEl.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [forPdf, enablePinchZoom]);

  useLayoutEffect(() => {
    const anchor = pendingScrollAnchorRef.current;
    const trayEl = trayRef.current;
    if (!anchor || !trayEl) return;
    pendingScrollAnchorRef.current = null;
    trayEl.scrollLeft = Math.max(
      0,
      (trayEl.scrollLeft + anchor.focalX) * anchor.ratio - anchor.focalX
    );
    trayEl.scrollTop = Math.max(
      0,
      (trayEl.scrollTop + anchor.focalY) * anchor.ratio - anchor.focalY
    );
  }, [pinchScale]);

  useLayoutEffect(() => {
    if (forPdf) return;
    const trayEl = trayRef.current;
    if (!trayEl) return;

    const measureTray = () => {
      if (trayEl.clientWidth <= 0) return;
      const style = window.getComputedStyle(trayEl);
      const padX =
        (Number.parseFloat(style.paddingLeft) || 0) +
        (Number.parseFloat(style.paddingRight) || 0);
      const nextWidth = Math.max(220, trayEl.clientWidth - padX);
      setTrayInnerWidth(nextWidth);
    };

    measureTray();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measureTray);
    observer.observe(trayEl);
    return () => observer.disconnect();
  }, [forPdf]);

  useLayoutEffect(() => {
    if (forPdf) return;
    const sheetEl = sheetRef.current;
    if (!sheetEl) return;

    const measureSheet = () => {
      const nextWidth = sheetEl.offsetWidth;
      const nextHeight = sheetEl.offsetHeight;
      const visible = nextWidth > 0 && nextHeight > 0;
      setIsSheetVisible((prev) => (prev === visible ? prev : visible));
      if (nextHeight > 0) {
        setRawSheetHeight(nextHeight);
      }
    };

    measureSheet();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measureSheet);
    observer.observe(sheetEl);
    return () => observer.disconnect();
  }, [forPdf, exam, showAnswerKey, layoutMode]);

  const previewScale = forPdf
    ? 1
    : zoomMode === 'actual'
      ? 1
      : Math.min(1, Math.max(minScale, trayInnerWidth / targetSheetWidthPx));
  const effectiveScale = forPdf
    ? 1
    : previewScale * (enablePinchZoom ? pinchScale : 1);

  useLayoutEffect(() => {
    if (forPdf) return;
    onPreviewScaleChange?.(previewScale);
  }, [forPdf, previewScale, onPreviewScaleChange]);

  useLayoutEffect(() => {
    const sheetEl = sheetRef.current;
    const contentEl = examContentRef.current;
    if (!sheetEl || !contentEl) return;

    const evaluateLayout = () => {
      if (!forPdf && (sheetEl.offsetWidth === 0 || sheetEl.offsetHeight === 0)) {
        return;
      }
      const effectivePrintableHeight = isLandscape ? 690 : A4_PRINTABLE_HEIGHT_PX;
      const effectiveBreakOffset = isLandscape ? 720 : A4_PAGE1_BREAK_OFFSET_PX;

      if (layoutMode === 'single_page') {
        setPageSplits((prev) => (prev.length === 0 ? prev : []));
        if (!forPdf) {
          const result = autoFitSinglePageExamDom(
            sheetEl,
            contentEl,
            effectivePrintableHeight,
            densityOverrides
          );
          const isLong =
            result.scale < 1 || result.measuredHeight > effectivePrintableHeight;
          setPreviewLongExam(isLong);
          setPreviewFitsSinglePage(result.fitsSinglePage);
          onLayoutStatusChange?.({
            isLong,
            scale: result.scale,
            measuredHeight: result.measuredHeight,
            fitsSinglePage: result.fitsSinglePage,
          });
        }
      } else {
        applyExamCssVarsToElement(sheetEl, 1.0, densityOverrides);

        const headerH = headerBoxRef.current?.offsetHeight ?? 0;
        const theadH =
          theadRef.current?.offsetHeight ??
          instructionBannerRef.current?.offsetHeight ??
          0;
        const footerH = footerRef.current?.offsetHeight ?? 24;
        const rowHeightMap = new Map<string, number>();

        sheetEl
          .querySelectorAll<HTMLElement>('[data-preview-question-id]')
          .forEach((rowEl) => {
            const qId = rowEl.dataset.previewQuestionId;
            if (qId) {
              rowHeightMap.set(qId, rowEl.offsetHeight);
            }
          });

        const nextSplits: number[] = [];
        const footerReserve = footerH + 10;
        const pageLimit = effectivePrintableHeight;
        let currentPageHeight = headerH + theadH + 6;

        for (let i = 0; i < questions.length; i += 1) {
          const rowH = rowHeightMap.get(questions[i].id) ?? 0;
          const pageStartIdx =
            nextSplits.length === 0 ? 0 : nextSplits[nextSplits.length - 1];
          const pageHasQuestions = i > pageStartIdx;

          if (
            pageHasQuestions &&
            currentPageHeight + rowH + footerReserve > pageLimit
          ) {
            nextSplits.push(i);
            currentPageHeight = theadH + 6 + rowH;
          } else {
            currentPageHeight += rowH;
          }
        }

        setPageSplits((prev) =>
          prev.length === nextSplits.length &&
          prev.every((val, idx) => val === nextSplits[idx])
            ? prev
            : nextSplits
        );

        const isLong =
          nextSplits.length > 0 ||
          contentEl.scrollHeight > effectiveBreakOffset;

        if (!forPdf) {
          setPreviewLongExam(isLong);
          setPreviewFitsSinglePage(!isLong);
          onLayoutStatusChange?.({
            isLong,
            scale: 1.0,
            measuredHeight: contentEl.scrollHeight,
            fitsSinglePage: !isLong,
          });
        }
      }

      if (!forPdf && sheetEl.offsetHeight > 0) {
        setRawSheetHeight(sheetEl.offsetHeight);
      }
    };

    evaluateLayout();

    let cancelled = false;
    const handleFontsDone = () => {
      if (!cancelled) {
        evaluateLayout();
      }
    };
    document.fonts?.ready?.then(handleFontsDone);
    document.fonts?.addEventListener?.('loadingdone', handleFontsDone);

    const pendingImages = Array.from(sheetEl.querySelectorAll('img')).filter(
      (img) => !img.complete
    );
    const handleImageLoad = () => {
      if (!cancelled) {
        evaluateLayout();
      }
    };
    pendingImages.forEach((img) => {
      img.addEventListener('load', handleImageLoad, { once: true });
    });

    return () => {
      cancelled = true;
      document.fonts?.removeEventListener?.('loadingdone', handleFontsDone);
      pendingImages.forEach((img) => {
        img.removeEventListener('load', handleImageLoad);
      });
    };
  }, [exam, questions, layoutMode, isLandscape, forPdf, showAnswerKey, isSheetVisible, onLayoutStatusChange]);

  useEffect(() => {
    if (forPdf || !scrollableTray || !activeQuestionId) return;
    const trayEl = trayRef.current;
    if (!trayEl) return;

    const rafId = window.requestAnimationFrame(() => {
      const rows = trayEl.querySelectorAll<HTMLElement>('[data-preview-question-id]');
      const rowEl = Array.from(rows).find(
        (el) => el.dataset.previewQuestionId === activeQuestionId
      );
      if (!rowEl) return;

      const trayRect = trayEl.getBoundingClientRect();
      const rowRect = rowEl.getBoundingClientRect();
      if (trayRect.height <= 0) return;

      const rowTopInTray = rowRect.top - trayRect.top + trayEl.scrollTop;
      const rowBottomInTray = rowTopInTray + rowRect.height;
      const viewTop = trayEl.scrollTop;
      const viewBottom = viewTop + trayEl.clientHeight;
      const margin = 18;

      if (
        rowTopInTray >= viewTop + margin &&
        rowBottomInTray <= viewBottom - margin
      ) {
        return;
      }

      const targetTop =
        rowRect.height >= trayEl.clientHeight - margin * 2
          ? Math.max(0, rowTopInTray - margin)
          : Math.max(
              0,
              rowTopInTray -
                Math.round((trayEl.clientHeight - rowRect.height) * 0.35)
            );

      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      trayEl.scrollTo({
        top: targetTop,
        behavior: prefersReduced ? 'auto' : 'smooth',
      });
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [
    forPdf,
    scrollableTray,
    activeQuestionId,
    scrollRequestKey,
    questions.length,
    layoutMode,
    previewScale,
    pageSplits,
  ]);

  const academicYearDisplay = isEnglish
    ? /academic|year|العام الدراسي/i.test(header.academicYear)
      ? formatNumber(header.academicYear, sys)
      : `Academic Year ${formatNumber(header.academicYear, sys)}`
    : formatNumber(
        header.academicYear.includes('العام الدراسي')
          ? header.academicYear
          : `العام الدراسي ${header.academicYear}`,
        sys
      );

  const effectiveSplits = layoutMode === 'two_pages' ? pageSplits : [];
  const questionPages: Array<
    Array<{
      question: ExamDocument['questions'][number];
      globalIndex: number;
    }>
  > = [];

  if (questions.length === 0) {
    questionPages.push([]);
  } else {
    const validSplits = effectiveSplits.filter(
      (idx) => idx > 0 && idx < questions.length
    );
    let start = 0;
    for (const splitIdx of validSplits) {
      if (splitIdx > start) {
        questionPages.push(
          questions.slice(start, splitIdx).map((question, offset) => ({
            question,
            globalIndex: start + offset,
          }))
        );
        start = splitIdx;
      }
    }
    questionPages.push(
      questions.slice(start).map((question, offset) => ({
        question,
        globalIndex: start + offset,
      }))
    );
  }

  const borderColor = design?.palette.borderColor || '#000000';
  const primaryColor = design?.palette.primaryColor || '#173B56';
  const headerBgColor = design?.palette.headerBgColor || '#FFFFFF';
  const headerTextColor = design?.palette.headerTextColor || '#0F172A';
  const questionHeaderBgColor = design?.palette.questionHeaderBgColor || '#F8FAFC';
  const tableHeaderBgColor = design?.palette.tableHeaderBgColor || '#F1F5F9';

  const useDefaultFallback = design
    ? design.useDefaultInstitutionalFallback === true
    : true;
  const isRoundedFrame =
    design?.typographyAndSpacing.frameCornerStyle === 'rounded';
  const marginScale = design?.typographyAndSpacing.pageMarginScale ?? 'normal';
  const pagePaddingCss =
    marginScale === 'compact'
      ? isLandscape
        ? '6mm 7.5mm'
        : '6.5mm 7.5mm'
      : marginScale === 'wide'
        ? isLandscape
          ? '11mm 13mm'
          : '13mm 15mm'
        : isLandscape
          ? '8mm 10mm'
          : '10mm 11mm';

  const layoutStructure = design?.layoutStructure ?? 'fused_box';
  const containerStyle = design?.questionLayout.containerStyle ?? 'table_grid';
  const promptHeaderStyle = design?.questionLayout.promptHeaderStyle ?? 'underline';
  const subItemsColumns = design?.questionLayout.subItemsColumns ?? 1;
  const showNumbersColumn = design?.questionLayout.showNumbersColumn ?? true;
  const showMarksColumn = design?.questionLayout.showMarksColumn ?? true;
  const showInstructionHeaderRow = design
    ? (design.questionLayout.showInstructionHeaderRow ??
      Boolean(header.instructionText.trim()))
    : true;
  const questionNumberStyle =
    design?.questionLayout.questionNumberStyle ?? 'short_q';
  const subItemNumberStyle =
    design?.questionLayout.subItemNumberStyle ?? 'paren';
  const mcqChoicesLayout =
    design?.questionLayout.mcqChoicesLayout ?? 'inline_parens';
  const stripedRows = design?.questionLayout.stripedRows ?? false;

  const headerVariant = design?.headerLayout.variant ?? 'three_column_classic';
  const headerDividerStyle = design?.headerLayout.dividerStyle ?? 'solid';
  const emblemPlacement = design?.headerLayout.emblemPlacement ?? 'center';
  const institutionalAlignment =
    design?.headerLayout.institutionalAlignment ?? 'center';
  const showColumnDividers = design?.headerLayout.showColumnDividers ?? false;
  const showHeaderBoxBorder = design?.headerLayout.showHeaderBoxBorder ?? false;
  const studentBarStyle = design?.headerLayout.studentBarStyle ?? 'inline_bar';
  const secondaryEmblemUrl = design?.headerLayout.secondaryEmblemUrl;
  const openingPhrase = design?.openingPhrase?.trim() ?? '';
  const footerLayout = design?.footerLayout;

  const outerFrameClass = `${
    borderStyle === 'double'
      ? 'border-4 border-double'
      : borderStyle === 'thick'
        ? 'border-[3.5px]'
        : borderStyle === 'none'
          ? 'border-0'
          : 'border-2'
  } ${isRoundedFrame && borderStyle !== 'none' ? 'rounded-xl overflow-hidden' : ''}`;

  const outerFrameStyle: CSSProperties = {
    borderColor: borderStyle === 'none' ? undefined : borderColor,
  };

  const dividerStyleObj: CSSProperties =
    headerDividerStyle === 'none'
      ? { borderBottomWidth: 0 }
      : {
          borderBottomStyle: headerDividerStyle,
          borderBottomWidth: headerDividerStyle === 'double' ? '4px' : '2px',
          borderBottomColor: borderColor,
        };

  const countryDisplay = formatNumber(
    header.country ||
      (useDefaultFallback
        ? isEnglish
          ? 'Republic of Yemen'
          : 'الجمهورية اليمنية'
        : ''),
    sys
  );
  const ministryDisplay = formatNumber(
    header.ministry ||
      (useDefaultFallback
        ? isEnglish
          ? 'Ministry of Education'
          : 'وزارة التربية والتعليم'
        : ''),
    sys
  );
  const directorateDisplay = formatNumber(header.directorate, sys);
  const schoolDisplay = formatNumber(header.schoolName, sys);
  const academicYearDisplayClean = header.academicYear?.trim()
    ? academicYearDisplay
    : '';

  const fallbackStudentFields = [
    {
      id: 'sf-name',
      label: isEnglish ? 'Name :' : 'الاسم :',
      value: '',
      showDottedLine: true,
    },
    ...(header.grade || header.sectionLabel
      ? [
          {
            id: 'sf-grade',
            label: isEnglish ? 'Grade :' : 'الصف :',
            value: `${formatNumber(header.grade, sys)} ${
              /^\(\s*\)$/.test(header.sectionLabel)
                ? '(\u00A0\u00A0\u00A0\u00A0\u00A0)'
                : formatNumber(header.sectionLabel, sys)
            }`.trim(),
            showDottedLine: false,
          },
        ]
      : []),
    ...(header.subject
      ? [
          {
            id: 'sf-subject',
            label: isEnglish ? 'Subject :' : 'المادة :',
            value: formatNumber(header.subject, sys),
            showDottedLine: false,
          },
        ]
      : []),
    ...(header.modelLabel
      ? [
          {
            id: 'sf-model',
            label: isEnglish ? 'Model :' : 'النموذج :',
            value: formatNumber(header.modelLabel, sys),
            showDottedLine: false,
          },
        ]
      : []),
  ];

  const resolvedStudentFields =
    design && design.headerLayout.studentFields.length > 0
      ? design.headerLayout.studentFields
      : fallbackStudentFields;

  const canRenderEmblem =
    header.showEmblem &&
    emblemPlacement !== 'none' &&
    Boolean(header.emblemUrl || useDefaultFallback);

  const renderWatermarkOverlay = () => {
    if (!design) return null;
    const { watermarkType, watermarkUrl, watermarkText, watermarkOpacity } =
      design.branding;
    if (watermarkType === 'none') return null;

    if (watermarkType === 'image' && watermarkUrl) {
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden z-0"
        >
          <img
            src={watermarkUrl}
            alt=""
            style={{ opacity: watermarkOpacity }}
            className="max-w-[56%] max-h-[56%] object-contain select-none"
          />
        </div>
      );
    }

    if (watermarkType === 'text' && watermarkText?.trim()) {
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden z-0"
        >
          <span
            style={{
              opacity: watermarkOpacity,
              color: primaryColor,
            }}
            className="text-4xl sm:text-5xl font-bold -rotate-30 select-none text-center px-8 tracking-wide"
          >
            {watermarkText}
          </span>
        </div>
      );
    }

    return null;
  };

  const renderPromptHeading = (
    q: ExamDocument['questions'][number],
    qIndex: number,
    withInlineNumberAndMarks: boolean
  ) => {
    const qLabel = formatQuestionNumberLabel(
      qIndex,
      questionNumberStyle,
      isEnglish,
      (v) => formatNumber(v, sys)
    );
    const qLabelWithPunct =
      !qLabel
        ? ''
        : questionNumberStyle === 'numeric_dash' ||
            questionNumberStyle === 'numeric_dot'
          ? qLabel
          : `${qLabel}:`;
    const marksBadge = `${formatNumber(q.marks, sys)} ${isEnglish ? 'pts' : 'د'}`;

    const promptTextNode = (
      <MathText isEnglish={isEnglish} numeralSystem={sys} text={q.promptTitle} />
    );

    if (!withInlineNumberAndMarks) {
      if (promptHeaderStyle === 'shaded_bar') {
        return (
          <div
            style={{
              backgroundColor: questionHeaderBgColor,
              borderInlineStart: `3.5px solid ${primaryColor}`,
              color: design ? primaryColor : '#000000',
            }}
            className="font-bold px-2.5 py-1 rounded-sm"
          >
            {promptTextNode}
          </div>
        );
      }
      if (promptHeaderStyle === 'accent_pill') {
        return (
          <div
            style={{ borderBottom: `1.5px solid ${primaryColor}40` }}
            className="pb-1 flex items-center gap-2 font-bold"
          >
            {qLabel && (
              <span
                style={{
                  backgroundColor: primaryColor,
                  color: '#FFFFFF',
                }}
                className="inline-block px-2 py-0.5 rounded-sm text-[0.88em] shrink-0 tabular-nums"
              >
                {qLabel}
              </span>
            )}
            <span style={{ color: design ? primaryColor : '#000000' }}>
              {promptTextNode}
            </span>
          </div>
        );
      }
      if (promptHeaderStyle === 'plain_bold') {
        return (
          <div
            style={{ color: design ? primaryColor : '#000000' }}
            className="font-bold"
          >
            {promptTextNode}
          </div>
        );
      }
      return (
        <div
          style={{
            color: design ? primaryColor : '#000000',
            textDecorationColor: design ? `${primaryColor}66` : undefined,
          }}
          className="font-bold underline decoration-black/40 underline-offset-4"
        >
          {promptTextNode}
        </div>
      );
    }

    // Inline number + marks header (for bordered_cards / numbered_blocks / minimal_clean)
    if (promptHeaderStyle === 'shaded_bar') {
      return (
        <div
          style={{
            backgroundColor: questionHeaderBgColor,
            borderBottom: `1px solid ${borderColor}`,
          }}
          className="flex items-center justify-between gap-3 px-3 py-1.5 font-bold"
        >
          <div className="flex items-center gap-2 min-w-0">
            {showNumbersColumn && qLabelWithPunct && (
              <span
                style={{ color: primaryColor }}
                className="shrink-0 tabular-nums"
              >
                {qLabelWithPunct}
              </span>
            )}
            <span style={{ color: primaryColor }}>{promptTextNode}</span>
          </div>
          {showMarksColumn && (
            <span
              style={{
                color: primaryColor,
                borderColor: `${primaryColor}55`,
              }}
              className="shrink-0 px-2 py-0.5 rounded border text-[0.88em] bg-white/80 tabular-nums"
            >
              {marksBadge}
            </span>
          )}
        </div>
      );
    }

    if (promptHeaderStyle === 'accent_pill') {
      return (
        <div
          style={{ borderBottom: `1.5px solid ${primaryColor}35` }}
          className="flex items-center justify-between gap-3 pb-1.5 font-bold"
        >
          <div className="flex items-center gap-2 min-w-0">
            {showNumbersColumn && qLabel && (
              <span
                style={{ backgroundColor: primaryColor, color: '#FFFFFF' }}
                className="shrink-0 px-2 py-0.5 rounded-sm text-[0.88em] tabular-nums"
              >
                {qLabel}
              </span>
            )}
            <span style={{ color: primaryColor }}>{promptTextNode}</span>
          </div>
          {showMarksColumn && (
            <span
              style={{ color: primaryColor }}
              className="shrink-0 text-[0.9em] tabular-nums"
            >
              ({marksBadge})
            </span>
          )}
        </div>
      );
    }

    return (
      <div
        style={
          promptHeaderStyle === 'underline'
            ? { borderBottom: `1.5px solid ${borderColor}55` }
            : undefined
        }
        className={`flex items-center justify-between gap-3 font-bold ${
          promptHeaderStyle === 'underline' ? 'pb-1' : ''
        }`}
      >
        <div className="flex items-baseline gap-1.5 min-w-0">
          {showNumbersColumn && qLabelWithPunct && (
            <span
              style={{ color: primaryColor }}
              className="shrink-0 tabular-nums"
            >
              {qLabelWithPunct}
            </span>
          )}
          <span style={{ color: design ? primaryColor : '#000000' }}>
            {promptTextNode}
          </span>
        </div>
        {showMarksColumn && (
          <span
            style={{ color: primaryColor }}
            className="shrink-0 text-[0.9em] tabular-nums"
          >
            ({marksBadge})
          </span>
        )}
      </div>
    );
  };

  const renderQuestionInnerBody = (q: ExamDocument['questions'][number]) => {
    const twoColListClass =
      subItemsColumns === 2
        ? 'grid grid-cols-2 gap-x-5 gap-y-[var(--exam-item-gap,6px)] ps-1'
        : 'space-y-[var(--exam-item-gap,6px)] ps-1';
    const subTableBorderStyle: CSSProperties = { borderColor };
    const subTableHeadStyle: CSSProperties = {
      backgroundColor: design ? tableHeaderBgColor : '#F1F5F9',
      borderColor,
    };

    return (
      <>
        {/* Fill in the blanks */}
        {q.type === 'fill_blank' && (
          <ol className={twoColListClass}>
            {q.items.map((item, idx) => (
              <li key={item.id}>
                <span className="font-bold me-1.5 tabular-nums">
                  {formatSubItemPrefix(idx, subItemNumberStyle, isEnglish, (v) =>
                    formatNumber(v, sys)
                  )}
                </span>
                <span>
                  <MathText isEnglish={isEnglish} numeralSystem={sys} text={item.text} />
                </span>
              </li>
            ))}
          </ol>
        )}

        {/* Multiple Choice */}
        {q.type === 'mcq' && (
          <ol className={twoColListClass}>
            {q.items.map((item, idx) => {
              const prefix = formatSubItemPrefix(
                idx,
                subItemNumberStyle,
                isEnglish,
                (v) => formatNumber(v, sys)
              );
              const choices = item.choices ?? [];

              if (
                mcqChoicesLayout === 'grid_2col' ||
                mcqChoicesLayout === 'stacked'
              ) {
                return (
                  <li key={item.id}>
                    <div>
                      <span className="font-bold me-1.5 tabular-nums">
                        {prefix}
                      </span>
                      <span>
                        <MathText
                          isEnglish={isEnglish}
                          numeralSystem={sys}
                          text={item.text}
                        />
                      </span>
                    </div>
                    <div
                      className={
                        mcqChoicesLayout === 'grid_2col'
                          ? 'grid grid-cols-2 gap-x-4 gap-y-0.5 ps-5 mt-1'
                          : 'space-y-0.5 ps-5 mt-1'
                      }
                    >
                      {choices.map((choice, cIdx) => (
                        <div key={cIdx} className="flex items-baseline gap-1.5">
                          <span className="font-bold shrink-0">
                            {formatChoiceLetterPrefix(cIdx, isEnglish)}
                          </span>
                          <span>
                            <MathText
                              isEnglish={isEnglish}
                              numeralSystem={sys}
                              text={choice}
                            />
                          </span>
                        </div>
                      ))}
                    </div>
                  </li>
                );
              }

              if (mcqChoicesLayout === 'lettered_inline') {
                return (
                  <li key={item.id}>
                    <span className="font-bold me-1.5 tabular-nums">
                      {prefix}
                    </span>
                    <span>
                      <MathText
                        isEnglish={isEnglish}
                        numeralSystem={sys}
                        text={item.text}
                      />{' '}
                    </span>
                    <span className="inline-flex flex-wrap items-baseline gap-x-3 gap-y-0.5 ms-1.5">
                      {choices.map((choice, cIdx) => (
                        <span key={cIdx} className="inline-flex items-baseline gap-1">
                          <span className="font-bold">
                            {formatChoiceLetterPrefix(cIdx, isEnglish)}
                          </span>
                          <MathText
                            isEnglish={isEnglish}
                            numeralSystem={sys}
                            text={choice}
                          />
                        </span>
                      ))}
                    </span>
                  </li>
                );
              }

              return (
                <li key={item.id}>
                  <span className="font-bold me-1.5 tabular-nums">{prefix}</span>
                  <span>
                    <MathText
                      isEnglish={isEnglish}
                      numeralSystem={sys}
                      text={item.text}
                    />{' '}
                  </span>
                  <span className="font-bold whitespace-normal">
                    ({' '}
                    {choices.map((choice, cIdx) => (
                      <span key={cIdx}>
                        {cIdx > 0 && (isEnglish ? '  /  ' : '  ،  ')}
                        <MathText
                          isEnglish={isEnglish}
                          numeralSystem={sys}
                          text={choice}
                        />
                      </span>
                    ))}{' '}
                    ).
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        {/* True / False */}
        {q.type === 'true_false' && (
          <ol className={twoColListClass}>
            {q.items.map((item, idx) => (
              <li key={item.id} className="flex items-start gap-2">
                <span className="font-bold tabular-nums shrink-0">
                  {formatSubItemPrefix(idx, subItemNumberStyle, isEnglish, (v) =>
                    formatNumber(v, sys)
                  )}
                </span>
                <span className="font-bold tracking-widest shrink-0">
                  ( &nbsp;&nbsp;&nbsp; )
                </span>
                <span>
                  <MathText isEnglish={isEnglish} numeralSystem={sys} text={item.text} />
                </span>
              </li>
            ))}
          </ol>
        )}

        {/* Matching Columns */}
        {q.type === 'matching' && (
          <table
            style={subTableBorderStyle}
            className="w-full border-collapse border text-[length:var(--exam-body-size,13px)] mt-1"
          >
            <thead>
              <tr style={subTableHeadStyle} className="border-b">
                <th
                  style={subTableBorderStyle}
                  className="w-1/2 border-e py-1 px-2 text-center font-bold"
                >
                  <MathText
                    isEnglish={isEnglish}
                    numeralSystem={sys}
                    text={q.columnATitle || (isEnglish ? '( A )' : '( أ )')}
                  />
                </th>
                <th className="w-1/2 py-1 px-2 text-center font-bold">
                  <MathText
                    isEnglish={isEnglish}
                    numeralSystem={sys}
                    text={q.columnBTitle || (isEnglish ? '( B )' : '( ب )')}
                  />
                </th>
              </tr>
            </thead>
            <tbody>
              {(q.matchingPairs ?? []).map((pair, idx) => (
                <tr
                  key={pair.id}
                  style={subTableBorderStyle}
                  className="border-b last:border-b-0"
                >
                  <td
                    style={subTableBorderStyle}
                    className="border-e py-[var(--exam-item-gap,5px)] px-2.5 align-top"
                  >
                    <span className="font-bold me-1 tabular-nums">
                      {formatNumber(idx + 1, sys)}-
                    </span>
                    <MathText isEnglish={isEnglish} numeralSystem={sys} text={pair.columnA} />
                  </td>
                  <td className="py-[var(--exam-item-gap,5px)] px-2.5 align-top">
                    - <MathText isEnglish={isEnglish} numeralSystem={sys} text={pair.columnB} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Text-to-Image Matching */}
        {q.type === 'text_image_matching' && (
          <table
            style={subTableBorderStyle}
            className="w-full border-collapse border text-[length:var(--exam-body-size,13px)] mt-1"
          >
            <thead>
              <tr style={subTableHeadStyle} className="border-b">
                <th
                  style={subTableBorderStyle}
                  className="w-1/2 border-e py-1 px-2 text-center font-bold"
                >
                  <MathText
                    isEnglish={isEnglish}
                    numeralSystem={sys}
                    text={
                      q.columnATitle ||
                      (isEnglish ? '( Text )' : '( العبارات / النصوص )')
                    }
                  />
                </th>
                <th className="w-1/2 py-1 px-2 text-center font-bold">
                  <MathText
                    isEnglish={isEnglish}
                    numeralSystem={sys}
                    text={q.columnBTitle || (isEnglish ? '( Images )' : '( الصور )')}
                  />
                </th>
              </tr>
            </thead>
            <tbody>
              {(q.matchingPairs ?? []).map((pair, idx) => (
                <tr
                  key={pair.id}
                  style={subTableBorderStyle}
                  className="border-b last:border-b-0"
                >
                  <td
                    style={subTableBorderStyle}
                    className="border-e py-[var(--exam-item-gap,6px)] px-2.5 align-middle"
                  >
                    <span className="font-bold me-1 tabular-nums">
                      {formatNumber(idx + 1, sys)}-
                    </span>
                    <MathText isEnglish={isEnglish} numeralSystem={sys} text={pair.columnA} />
                  </td>
                  <td className="py-[var(--exam-item-gap,6px)] px-2.5 align-middle text-center">
                    {pair.columnB ? (
                      <img
                        src={pair.columnB}
                        alt={
                          isEnglish
                            ? `Matching image ${idx + 1}`
                            : `صورة المقابل ${idx + 1}`
                        }
                        className="max-h-16 max-w-[140px] w-auto h-auto object-contain mx-auto block"
                      />
                    ) : !forPdf ? (
                      <span className="text-[11px] text-slate-400">
                        {isEnglish ? 'No image uploaded' : 'لم تُرفع صورة'}
                      </span>
                    ) : (
                      <span>—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Comparison Table */}
        {q.type === 'comparison_table' && (
          <table
            style={subTableBorderStyle}
            className="w-full border-collapse border text-[length:var(--exam-body-size,13px)] mt-1"
          >
            <thead>
              <tr style={subTableHeadStyle} className="border-b">
                <th
                  style={subTableBorderStyle}
                  className="border-e py-1 px-2 text-center font-bold"
                >
                  <MathText
                    isEnglish={isEnglish}
                    numeralSystem={sys}
                    text={q.columnATitle || (isEnglish ? 'Criterion' : 'وجه المقارنة')}
                  />
                </th>
                {(q.comparisonColumns ?? ['الخيار الأول', 'الخيار الثاني']).map(
                  (colName, cIdx, arr) => (
                    <th
                      key={cIdx}
                      style={cIdx < arr.length - 1 ? subTableBorderStyle : undefined}
                      className={`py-1 px-2 text-center font-bold ${
                        cIdx < arr.length - 1 ? 'border-e' : ''
                      }`}
                    >
                      <MathText isEnglish={isEnglish} numeralSystem={sys} text={colName} />
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {(q.comparisonRows ?? []).map((row, rIdx) => {
                const numCols = q.comparisonColumns?.length ?? 2;
                return (
                  <tr
                    key={row.id}
                    style={subTableBorderStyle}
                    className="border-b last:border-b-0"
                  >
                    <td
                      style={subTableBorderStyle}
                      className="border-e py-[var(--exam-item-gap,5px)] px-2.5 align-top font-bold"
                    >
                      <span className="me-1 tabular-nums text-slate-500">
                        {formatNumber(rIdx + 1, sys)}-
                      </span>
                      <MathText isEnglish={isEnglish} numeralSystem={sys} text={row.criterion} />
                    </td>
                    {Array.from({ length: numCols }).map((_, colIdx) => {
                      const val = row.values[colIdx] ?? '';
                      return (
                        <td
                          key={colIdx}
                          style={colIdx < numCols - 1 ? subTableBorderStyle : undefined}
                          className={`py-[var(--exam-item-gap,5px)] px-2.5 align-top ${
                            colIdx < numCols - 1 ? 'border-e' : ''
                          }`}
                        >
                          <MathText isEnglish={isEnglish} numeralSystem={sys} text={val} />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Essay / Short Answer */}
        {q.type === 'essay' && (
          <ol className={twoColListClass}>
            {q.items.map((item, idx) => (
              <li
                key={item.id}
                className="space-y-[var(--exam-item-gap,4px)]"
              >
                <div>
                  <span className="font-bold me-1.5 tabular-nums">
                    {formatSubItemPrefix(idx, subItemNumberStyle, isEnglish, (v) =>
                      formatNumber(v, sys)
                    )}
                  </span>
                  <span>
                    <MathText isEnglish={isEnglish} numeralSystem={sys} text={item.text} />
                  </span>
                </div>
                {Array.from({ length: item.answerLines ?? 0 }).map(
                  (_, lineIdx) => (
                    <div
                      key={lineIdx}
                      style={{ borderColor: `${borderColor}B0` }}
                      className="border-b border-dotted h-[var(--exam-answer-line-h,20px)] w-full"
                    />
                  )
                )}
              </li>
            ))}
          </ol>
        )}

        {/* Image-Based Question (Single Image) */}
        {q.type === 'image_question' &&
          (() => {
            const singleImg = q.images?.[0];
            const unifiedSize = Math.max(
              20,
              Math.min(
                100,
                q.imageSizePercent ?? singleImg?.sizePercent ?? 50
              )
            );
            const alignment = q.imageAlignment ?? 'center';
            const placement = q.subQuestionPlacement ?? 'below';
            const subItems = q.items.filter(
              (item) => item.text.trim().length > 0
            );
            const isBeside =
              placement === 'beside' &&
              subItems.length > 0 &&
              Boolean(singleImg);

            const justifyClass =
              alignment === 'center'
                ? 'justify-center'
                : isEnglish
                  ? alignment === 'right'
                    ? 'justify-end'
                    : 'justify-start'
                  : alignment === 'right'
                    ? 'justify-start'
                    : 'justify-end';

            const imagesBlock = !singleImg ? (
              !forPdf ? (
                <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-5 text-center text-xs text-slate-500">
                  {isEnglish
                    ? 'No image added yet. Upload an image from the question card.'
                    : 'لم تُدرج صورة بعد. أضف صورة من بطاقة السؤال.'}
                </div>
              ) : null
            ) : (
              <div
                className={`flex items-start ${
                  isBeside ? 'justify-center' : justifyClass
                }`}
              >
                <figure
                  style={{
                    width: isBeside
                      ? '100%'
                      : unifiedSize >= 96
                        ? '100%'
                        : `${unifiedSize}%`,
                    minWidth: isBeside ? '64px' : '88px',
                  }}
                  className="flex flex-col items-center gap-1"
                >
                  <img
                    src={singleImg.dataUrl}
                    alt={
                      singleImg.caption?.trim() ||
                      (isEnglish ? 'Question image' : 'صورة السؤال')
                    }
                    className="w-full h-auto block object-contain border border-black/25 bg-white"
                  />
                  {singleImg.caption?.trim() && (
                    <figcaption className="text-center text-[length:var(--exam-body-size,12.5px)] leading-snug">
                      <MathText isEnglish={isEnglish} numeralSystem={sys} text={singleImg.caption} />
                    </figcaption>
                  )}
                </figure>
              </div>
            );

            const subQuestionBlock =
              subItems.length === 0 ? null : subItems.length === 1 ? (
                <div className="leading-relaxed whitespace-pre-wrap">
                  <MathText isEnglish={isEnglish} numeralSystem={sys} text={subItems[0].text} />
                </div>
              ) : (
                <ol
                  className={
                    !isBeside && subItemsColumns === 2
                      ? 'grid grid-cols-2 gap-x-5 gap-y-[var(--exam-item-gap,6px)] ps-1'
                      : 'space-y-[var(--exam-item-gap,6px)] ps-1'
                  }
                >
                  {subItems.map((item, idx) => (
                    <li key={item.id}>
                      <span className="font-bold me-1.5 tabular-nums">
                        {formatSubItemPrefix(
                          idx,
                          subItemNumberStyle,
                          isEnglish,
                          (v) => formatNumber(v, sys)
                        )}
                      </span>
                      <span>
                        <MathText isEnglish={isEnglish} numeralSystem={sys} text={item.text} />
                      </span>
                    </li>
                  ))}
                </ol>
              );

            if (isBeside) {
              const besideWidthPct = Math.min(72, unifiedSize);
              const imagesComeFirst = isEnglish
                ? alignment === 'left'
                : alignment === 'right';
              return (
                <div className="flex items-start gap-3 pt-0.5">
                  {imagesComeFirst ? (
                    <>
                      <div
                        style={{ width: `${besideWidthPct}%` }}
                        className="shrink-0"
                      >
                        {imagesBlock}
                      </div>
                      <div className="flex-1 min-w-0 pt-0.5">
                        {subQuestionBlock}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex-1 min-w-0 pt-0.5">
                        {subQuestionBlock}
                      </div>
                      <div
                        style={{ width: `${besideWidthPct}%` }}
                        className="shrink-0"
                      >
                        {imagesBlock}
                      </div>
                    </>
                  )}
                </div>
              );
            }

            return (
              <div className="space-y-2.5">
                {imagesBlock}
                {subQuestionBlock && (
                  <div className="pt-0.5">{subQuestionBlock}</div>
                )}
              </div>
            );
          })()}
      </>
    );
  };

  const renderQuestionRow = (
    q: ExamDocument['questions'][number],
    qIndex: number
  ) => {
    const isHighlighted = !forPdf && highlightedQuestionId === q.id;
    const isSelectable = !forPdf && typeof onSelectQuestion === 'function';
    const qRowLabel = formatQuestionNumberLabel(
      qIndex,
      questionNumberStyle,
      isEnglish,
      (v) => formatNumber(v, sys)
    );
    const stripedRowBg =
      stripedRows && qIndex % 2 === 1 && !isHighlighted
        ? `${questionHeaderBgColor}66`
        : undefined;

    return (
      <tr
        key={q.id}
        data-preview-question-id={q.id}
        onClick={isSelectable ? () => onSelectQuestion(q.id) : undefined}
        onKeyDown={
          isSelectable
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectQuestion(q.id);
                }
              }
            : undefined
        }
        tabIndex={isSelectable ? 0 : undefined}
        title={
          isSelectable
            ? isEnglish
              ? 'Click to edit this question'
              : 'اضغط للانتقال إلى هذا السؤال للتعديل عليه'
            : undefined
        }
        style={{
          borderColor,
          ...(stripedRowBg ? { backgroundColor: stripedRowBg } : {}),
        }}
        className={`exam-question-row border-b last:border-b-0 align-top transition-colors duration-200 ${
          isSelectable
            ? 'cursor-pointer hover:bg-[#269B91]/[0.05] print:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-[#269B91]'
            : ''
        } ${
          isHighlighted
            ? 'bg-[#269B91]/[0.07] shadow-[inset_0_0_0_1.5px_rgba(38,155,145,0.45)] print:bg-transparent print:shadow-none'
            : ''
        }`}
      >
        {showNumbersColumn && (
          <td
            style={{ borderColor }}
            className="border-e py-[var(--exam-cell-py,12px)] px-1 text-center font-bold tabular-nums"
          >
            {qRowLabel}
          </td>
        )}

        <td
          style={{ borderColor }}
          className={`${showMarksColumn ? 'border-e' : ''} py-[var(--exam-cell-py,12px)] px-3 sm:px-4 space-y-[var(--exam-prompt-gap,7px)]`}
        >
          {renderPromptHeading(q, qIndex, !showNumbersColumn)}
          {renderQuestionInnerBody(q)}
        </td>

        {showMarksColumn && (
          <td className="py-[var(--exam-cell-py,12px)] px-1 text-center font-bold align-middle tabular-nums">
            {formatNumber(q.marks, sys)}
          </td>
        )}
      </tr>
    );
  };

  const renderQuestionBlockItem = (
    q: ExamDocument['questions'][number],
    qIndex: number,
    isLastOnPage: boolean
  ) => {
    const isHighlighted = !forPdf && highlightedQuestionId === q.id;
    const isSelectable = !forPdf && typeof onSelectQuestion === 'function';
    const stripedBlockBg =
      stripedRows && qIndex % 2 === 1 && !isHighlighted
        ? `${questionHeaderBgColor}66`
        : undefined;
    const interactiveProps = {
      'data-preview-question-id': q.id,
      onClick: isSelectable ? () => onSelectQuestion(q.id) : undefined,
      onKeyDown: isSelectable
        ? (e: KeyboardEvent<HTMLElement>) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectQuestion(q.id);
            }
          }
        : undefined,
      tabIndex: isSelectable ? 0 : undefined,
      title: isSelectable
        ? isEnglish
          ? 'Click to edit this question'
          : 'اضغط للانتقال إلى هذا السؤال للتعديل عليه'
        : undefined,
    };

    if (containerStyle === 'bordered_cards') {
      const cardBorderRadius = isRoundedFrame ? 'rounded-lg overflow-hidden' : '';
      return (
        <div
          key={q.id}
          {...interactiveProps}
          style={{
            borderColor,
            ...(stripedBlockBg ? { backgroundColor: stripedBlockBg } : {}),
          }}
          className={`border ${cardBorderRadius} transition-colors duration-200 ${
            isSelectable
              ? 'cursor-pointer hover:bg-[#269B91]/[0.04] focus-visible:outline-2 focus-visible:outline-[#269B91]'
              : ''
          } ${
            isHighlighted
              ? 'ring-2 ring-[#269B91] bg-[#269B91]/[0.05] print:ring-0 print:bg-transparent'
              : stripedBlockBg
                ? ''
                : 'bg-white/95'
          }`}
        >
          {promptHeaderStyle === 'shaded_bar' ? (
            <>
              {renderPromptHeading(q, qIndex, true)}
              <div className="px-3 py-[var(--exam-cell-py,10px)]">
                {renderQuestionInnerBody(q)}
              </div>
            </>
          ) : (
            <div className="px-3 py-[var(--exam-cell-py,10px)] space-y-[var(--exam-prompt-gap,7px)]">
              {renderPromptHeading(q, qIndex, true)}
              {renderQuestionInnerBody(q)}
            </div>
          )}
        </div>
      );
    }

    // numbered_blocks or minimal_clean
    const showDivider = containerStyle === 'numbered_blocks' && !isLastOnPage;
    return (
      <div
        key={q.id}
        {...interactiveProps}
        style={{
          ...(showDivider ? { borderBottom: `1px solid ${borderColor}55` } : {}),
          ...(stripedBlockBg ? { backgroundColor: stripedBlockBg } : {}),
        }}
        className={`py-[var(--exam-cell-py,10px)] space-y-[var(--exam-prompt-gap,7px)] transition-colors duration-200 ${
          isSelectable
            ? 'cursor-pointer hover:bg-[#269B91]/[0.04] rounded px-1.5 focus-visible:outline-2 focus-visible:outline-[#269B91]'
            : 'px-1'
        } ${
          isHighlighted
            ? 'bg-[#269B91]/[0.06] ring-1 ring-[#269B91] rounded print:bg-transparent print:ring-0'
            : ''
        }`}
      >
        {renderPromptHeading(q, qIndex, true)}
        {renderQuestionInnerBody(q)}
      </div>
    );
  };

  const renderStudentFieldsRows = (
    gridColsClass?: string,
    cellSurfaceBg = '#FFFFFF'
  ) => {
    if (studentBarStyle === 'bordered_cells') {
      if (gridColsClass) {
        return (
          <div
            style={{ backgroundColor: borderColor }}
            className={`grid ${gridColsClass} gap-px border-t`}
          >
            {resolvedStudentFields.map((field) => (
              <div
                key={field.id}
                style={{ backgroundColor: cellSurfaceBg }}
                className="flex items-center gap-1.5 min-w-0 font-bold px-2.5 py-1.5"
              >
                {field.label && (
                  <span className="shrink-0">
                    {formatNumber(field.label, sys)}
                  </span>
                )}
                {field.showDottedLine ? (
                  <span
                    style={{ borderBottomColor: headerTextColor }}
                    className="flex-1 min-w-[32px] border-b border-dotted h-3.5"
                  />
                ) : (
                  <span className="truncate font-semibold">
                    {formatNumber(field.value, sys)}
                  </span>
                )}
              </div>
            ))}
          </div>
        );
      }

      return (
        <div
          style={{ borderColor }}
          className="border rounded-xs overflow-hidden divide-y"
        >
          {resolvedStudentFields.map((field) => (
            <div
              key={field.id}
              style={{ borderColor }}
              className="flex items-center gap-1.5 whitespace-nowrap overflow-hidden font-bold px-2 py-1"
            >
              {field.label && (
                <span className="shrink-0">
                  {formatNumber(field.label, sys)}
                </span>
              )}
              {field.showDottedLine ? (
                <span
                  style={{ borderBottomColor: headerTextColor }}
                  className="flex-1 border-b border-dotted h-3.5"
                />
              ) : (
                <span className="truncate font-semibold">
                  {formatNumber(field.value, sys)}
                </span>
              )}
            </div>
          ))}
        </div>
      );
    }

    if (gridColsClass) {
      return (
        <div className={`grid ${gridColsClass} gap-x-3 gap-y-1.5`}>
          {resolvedStudentFields.map((field) => (
            <div
              key={field.id}
              className="flex items-center gap-1.5 min-w-0 font-bold"
            >
              {field.label && (
                <span className="shrink-0">{formatNumber(field.label, sys)}</span>
              )}
              {field.showDottedLine ? (
                <span
                  style={{ borderBottomColor: headerTextColor }}
                  className="flex-1 min-w-[36px] border-b border-dotted h-3.5"
                />
              ) : (
                <span className="truncate font-semibold">
                  {formatNumber(field.value, sys)}
                </span>
              )}
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="flex flex-col justify-center space-y-1">
        {resolvedStudentFields.map((field) => (
          <div
            key={field.id}
            className="flex items-center gap-1 whitespace-nowrap overflow-hidden font-bold"
          >
            {field.label && (
              <span className="shrink-0">{formatNumber(field.label, sys)}</span>
            )}
            {field.showDottedLine ? (
              <span
                style={{ borderBottomColor: headerTextColor }}
                className="flex-1 border-b border-dotted h-3.5"
              />
            ) : (
              <span className="truncate">
                {formatNumber(field.value, sys)}
              </span>
            )}
          </div>
        ))}
      </div>
    );
  };

  const renderExamHeader = () => {
    const useHeaderBoxBorder =
      layoutStructure === 'separated_sections' && showHeaderBoxBorder;
    const headerFontCss = getEffectiveHeaderFontCss(
      header.fontFamily,
      effectiveExam.pageFontFamily,
      isEnglish
    );
    const headerSurfaceStyle: CSSProperties = design
      ? {
          backgroundColor: headerBgColor,
          color: headerTextColor,
          fontFamily: headerFontCss,
          ...(useHeaderBoxBorder
            ? {
                border: `1.5px solid ${borderColor}`,
                ...(headerDividerStyle === 'double'
                  ? { borderBottomWidth: '3px', borderBottomStyle: 'double' }
                  : {}),
              }
            : dividerStyleObj),
        }
      : {
          ...dividerStyleObj,
          fontFamily: headerFontCss,
        };

    const headerBoxCornerClass =
      useHeaderBoxBorder && isRoundedFrame ? 'rounded-lg overflow-hidden' : '';

    const instAlignClass =
      institutionalAlignment === 'start'
        ? 'text-start'
        : institutionalAlignment === 'end'
          ? 'text-end'
          : 'text-center';

    const canRenderSecondaryEmblem =
      Boolean(secondaryEmblemUrl) &&
      header.showEmblem &&
      emblemPlacement !== 'none';

    const institutionalLines = (
      <>
        {countryDisplay && <div className="font-bold">{countryDisplay}</div>}
        {ministryDisplay && <div className="font-bold">{ministryDisplay}</div>}
        {directorateDisplay && <div>{directorateDisplay}</div>}
        {schoolDisplay && <div className="font-bold">{schoolDisplay}</div>}
      </>
    );

    const studentBarBg = design ? questionHeaderBgColor : '#F8FAFC';

    if (headerVariant === 'top_banner_student_bar') {
      return (
        <div
          ref={headerBoxRef}
          style={headerSurfaceStyle}
          className={`text-[length:var(--exam-header-size,12.5px)] leading-snug ${headerBoxCornerClass}`}
        >
          <div className="flex items-center justify-between gap-4 px-3.5 py-[var(--exam-header-py,10px)]">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              {canRenderEmblem && emblemPlacement === 'start' && (
                <div className="shrink-0">
                  <RepublicEmblemSvg
                    isEnglish={isEnglish}
                    emblemUrl={header.emblemUrl}
                    allowDefaultFallback={useDefaultFallback}
                  />
                </div>
              )}
              <div className={`space-y-0.5 flex-1 min-w-0 ${instAlignClass}`}>
                {institutionalLines}
              </div>
            </div>
            {canRenderEmblem && emblemPlacement === 'center' && (
              <div className="shrink-0 px-2">
                <RepublicEmblemSvg
                  isEnglish={isEnglish}
                  emblemUrl={header.emblemUrl}
                  allowDefaultFallback={useDefaultFallback}
                />
              </div>
            )}
            <div className="flex items-center gap-2.5 flex-1 min-w-0 justify-end">
              <div className="space-y-0.5 text-end flex-1 min-w-0">
                {openingPhrase && (
                  <div className="font-semibold text-[length:var(--exam-footer-size,11px)] opacity-85">
                    {openingPhrase}
                  </div>
                )}
                {header.examTitle && (
                  <div className="font-bold text-[length:var(--exam-title-size,12px)]">
                    {formatNumber(header.examTitle, sys)}
                  </div>
                )}
                {academicYearDisplayClean && (
                  <div className="font-semibold text-[length:var(--exam-footer-size,11px)] tabular-nums">
                    {academicYearDisplayClean}
                  </div>
                )}
              </div>
              {canRenderEmblem && emblemPlacement === 'end' ? (
                <div className="shrink-0">
                  <RepublicEmblemSvg
                    isEnglish={isEnglish}
                    emblemUrl={header.emblemUrl}
                    allowDefaultFallback={useDefaultFallback}
                  />
                </div>
              ) : canRenderSecondaryEmblem ? (
                <div className="shrink-0">
                  <RepublicEmblemSvg
                    isEnglish={isEnglish}
                    emblemUrl={secondaryEmblemUrl}
                    allowDefaultFallback={false}
                  />
                </div>
              ) : null}
            </div>
          </div>

          {resolvedStudentFields.length > 0 && (
            <div
              style={{
                borderTop:
                  studentBarStyle === 'bordered_cells'
                    ? undefined
                    : `1px solid ${borderColor}`,
                backgroundColor: studentBarBg,
                color: design ? '#0F172A' : undefined,
              }}
              className={
                studentBarStyle === 'bordered_cells'
                  ? 'text-[length:var(--exam-header-size,12px)]'
                  : 'px-3.5 py-2 text-[length:var(--exam-header-size,12px)]'
              }
            >
              {renderStudentFieldsRows(
                resolvedStudentFields.length <= 2
                  ? 'grid-cols-2'
                  : resolvedStudentFields.length === 3
                    ? 'grid-cols-3'
                    : 'grid-cols-2 sm:grid-cols-4',
                studentBarBg
              )}
            </div>
          )}
        </div>
      );
    }

    if (headerVariant === 'two_column_split') {
      const splitDividerClass = design
        ? showColumnDividers
          ? 'border-e'
          : ''
        : 'border-e';
      return (
        <div
          ref={headerBoxRef}
          style={headerSurfaceStyle}
          className={`grid grid-cols-12 text-[length:var(--exam-header-size,12.5px)] leading-snug ${headerBoxCornerClass}`}
        >
          <div
            style={{ borderColor }}
            className={`col-span-6 ${splitDividerClass} px-3 py-[var(--exam-header-py,10px)] flex items-center gap-3`}
          >
            {canRenderEmblem && emblemPlacement !== 'end' && (
              <div className="shrink-0">
                <RepublicEmblemSvg
                  isEnglish={isEnglish}
                  emblemUrl={header.emblemUrl}
                  allowDefaultFallback={useDefaultFallback}
                />
              </div>
            )}
            <div className={`space-y-0.5 flex-1 min-w-0 ${instAlignClass}`}>
              {openingPhrase && (
                <div className="font-semibold text-[length:var(--exam-footer-size,11px)] opacity-85">
                  {openingPhrase}
                </div>
              )}
              {institutionalLines}
              {header.examTitle && (
                <div className="font-bold pt-0.5 text-[length:var(--exam-title-size,12px)]">
                  {formatNumber(header.examTitle, sys)}
                </div>
              )}
              {academicYearDisplayClean && (
                <div className="text-[length:var(--exam-footer-size,11px)] tabular-nums opacity-90">
                  {academicYearDisplayClean}
                </div>
              )}
            </div>
          </div>

          <div className="col-span-6 px-3 py-[var(--exam-header-py,10px)] flex flex-col justify-center">
            {canRenderSecondaryEmblem && (
              <div className="mb-1.5 flex justify-end">
                <RepublicEmblemSvg
                  isEnglish={isEnglish}
                  emblemUrl={secondaryEmblemUrl}
                  allowDefaultFallback={false}
                />
              </div>
            )}
            {renderStudentFieldsRows(undefined, headerBgColor)}
          </div>
        </div>
      );
    }

    if (headerVariant === 'centered_emblem_compact') {
      const institutionalLineText = [
        countryDisplay,
        ministryDisplay,
        directorateDisplay,
        schoolDisplay,
      ]
        .filter(Boolean)
        .join(' · ');

      return (
        <div
          ref={headerBoxRef}
          style={headerSurfaceStyle}
          className={`text-[length:var(--exam-header-size,12.5px)] leading-snug ${headerBoxCornerClass}`}
        >
          <div className="px-4 py-[var(--exam-header-py,10px)] text-center flex flex-col items-center space-y-1">
            {openingPhrase && (
              <div className="font-semibold text-[length:var(--exam-footer-size,11px)] opacity-85">
                {openingPhrase}
              </div>
            )}
            {(canRenderEmblem || canRenderSecondaryEmblem) && (
              <div className="flex items-center justify-center gap-4">
                {canRenderEmblem && (
                  <RepublicEmblemSvg
                    isEnglish={isEnglish}
                    emblemUrl={header.emblemUrl}
                    allowDefaultFallback={useDefaultFallback}
                  />
                )}
                {canRenderSecondaryEmblem && (
                  <RepublicEmblemSvg
                    isEnglish={isEnglish}
                    emblemUrl={secondaryEmblemUrl}
                    allowDefaultFallback={false}
                  />
                )}
              </div>
            )}
            {institutionalLineText && (
              <div className="font-semibold text-[length:var(--exam-footer-size,11px)] opacity-90">
                {institutionalLineText}
              </div>
            )}
            {header.examTitle && (
              <div
                style={{ color: design ? headerTextColor : primaryColor }}
                className="font-bold text-[length:var(--exam-title-size,13px)]"
              >
                {formatNumber(header.examTitle, sys)}
              </div>
            )}
            {academicYearDisplayClean && (
              <div className="font-semibold text-[length:var(--exam-footer-size,11px)] tabular-nums">
                {academicYearDisplayClean}
              </div>
            )}
          </div>

          {resolvedStudentFields.length > 0 && (
            <div
              style={{
                borderTop:
                  studentBarStyle === 'bordered_cells'
                    ? undefined
                    : `1px solid ${borderColor}`,
                backgroundColor: studentBarBg,
                color: design ? '#0F172A' : undefined,
              }}
              className={
                studentBarStyle === 'bordered_cells'
                  ? 'text-[length:var(--exam-header-size,12px)]'
                  : 'px-3.5 py-2 text-[length:var(--exam-header-size,12px)]'
              }
            >
              {renderStudentFieldsRows(
                resolvedStudentFields.length <= 2
                  ? 'grid-cols-2'
                  : resolvedStudentFields.length === 3
                    ? 'grid-cols-3'
                    : 'grid-cols-2 sm:grid-cols-4',
                studentBarBg
              )}
            </div>
          )}
        </div>
      );
    }

    // Default / three_column_classic
    const colDividerClass = showColumnDividers ? 'border-e' : '';
    const colDividerStyle = showColumnDividers ? { borderColor } : undefined;
    return (
      <div
        ref={headerBoxRef}
        style={headerSurfaceStyle}
        className={`grid grid-cols-12 text-[length:var(--exam-header-size,12.5px)] leading-snug ${headerBoxCornerClass}`}
      >
        <div
          style={colDividerStyle}
          className={`col-span-4 px-2.5 py-[var(--exam-header-py,10px)] ${instAlignClass} flex flex-col justify-center space-y-0.5 ${colDividerClass}`}
        >
          {canRenderEmblem && emblemPlacement === 'start' && (
            <div className="mb-1">
              <RepublicEmblemSvg
                isEnglish={isEnglish}
                emblemUrl={header.emblemUrl}
                allowDefaultFallback={useDefaultFallback}
              />
            </div>
          )}
          {canRenderSecondaryEmblem && emblemPlacement === 'end' && (
            <div className="mb-1">
              <RepublicEmblemSvg
                isEnglish={isEnglish}
                emblemUrl={secondaryEmblemUrl}
                allowDefaultFallback={false}
              />
            </div>
          )}
          {institutionalLines}
        </div>

        <div
          style={colDividerStyle}
          className={`col-span-4 py-[var(--exam-header-py,10px)] px-1.5 text-center flex flex-col justify-center items-center ${colDividerClass}`}
        >
          {openingPhrase && (
            <div className="font-semibold text-[length:var(--exam-footer-size,11px)] mb-0.5">
              {openingPhrase}
            </div>
          )}
          {canRenderEmblem && emblemPlacement === 'center' && (
            <RepublicEmblemSvg
              isEnglish={isEnglish}
              emblemUrl={header.emblemUrl}
              allowDefaultFallback={useDefaultFallback}
            />
          )}
          <div className="font-bold mt-1 text-[length:var(--exam-title-size,11.5px)] leading-snug">
            {formatNumber(header.examTitle, sys)}
          </div>
          {academicYearDisplayClean && (
            <div className="font-bold mt-0.5 text-[length:var(--exam-footer-size,11px)] leading-snug tabular-nums">
              {academicYearDisplayClean}
            </div>
          )}
        </div>

        <div className="col-span-4 px-2.5 py-[var(--exam-header-py,10px)] flex flex-col justify-center text-[length:var(--exam-header-size,12.5px)]">
          {canRenderEmblem && emblemPlacement === 'end' ? (
            <div className="mb-1">
              <RepublicEmblemSvg
                isEnglish={isEnglish}
                emblemUrl={header.emblemUrl}
                allowDefaultFallback={useDefaultFallback}
              />
            </div>
          ) : canRenderSecondaryEmblem ? (
            <div className="mb-1">
              <RepublicEmblemSvg
                isEnglish={isEnglish}
                emblemUrl={secondaryEmblemUrl}
                allowDefaultFallback={false}
              />
            </div>
          ) : null}
          {renderStudentFieldsRows(undefined, headerBgColor)}
        </div>
      </div>
    );
  };

  const renderExamQuestionsSection = (
    pageItems: Array<{
      question: ExamDocument['questions'][number];
      globalIndex: number;
    }>,
    isContinuation: boolean
  ) => {
    const hasInstructionText = Boolean(header.instructionText.trim());
    const instructionLabel = isContinuation
      ? isEnglish
        ? hasInstructionText
          ? `Continued: ${formatNumber(header.instructionText, sys)}`
          : 'Continued'
        : hasInstructionText
          ? `تابع: ${formatNumber(header.instructionText, sys)}`
          : 'تابع الأسئلة'
      : formatNumber(header.instructionText, sys);

    const isSeparatedTable =
      layoutStructure === 'separated_sections' && containerStyle === 'table_grid';

    if (containerStyle === 'table_grid') {
      const shouldRenderThead =
        !design || (showInstructionHeaderRow && hasInstructionText);
      const middleWidthClass =
        showNumbersColumn && showMarksColumn
          ? 'w-[83%]'
          : showNumbersColumn || showMarksColumn
            ? 'w-[91%]'
            : 'w-full';
      const emptyColSpan =
        1 + (showNumbersColumn ? 1 : 0) + (showMarksColumn ? 1 : 0);

      return (
        <table
          style={isSeparatedTable ? { borderColor } : undefined}
          className={`w-full border-collapse text-[length:var(--exam-body-size,13.5px)] leading-[var(--exam-line-height,1.55)] ${
            isSeparatedTable ? 'border' : ''
          }`}
        >
          {shouldRenderThead && (
            <thead ref={isContinuation ? undefined : theadRef}>
              <tr
                style={{
                  borderBottom: `2px solid ${borderColor}`,
                  backgroundColor: design ? tableHeaderBgColor : undefined,
                }}
              >
                {showNumbersColumn && (
                  <th
                    style={{ borderColor }}
                    className="w-[8%] border-e py-1.5 px-1 text-center font-bold"
                  >
                    {isEnglish ? 'Q' : 'س'}
                  </th>
                )}
                <th
                  style={{ borderColor }}
                  className={`${middleWidthClass} ${
                    showMarksColumn ? 'border-e' : ''
                  } py-1.5 px-3 text-center font-bold`}
                >
                  {instructionLabel}
                </th>
                {showMarksColumn && (
                  <th className="w-[9%] py-1.5 px-1 text-center font-bold">
                    <div className="leading-tight">{isEnglish ? 'M' : 'د'}</div>
                  </th>
                )}
              </tr>
            </thead>
          )}

          <tbody>
            {questions.length === 0 ? (
              <tr>
                <td
                  colSpan={emptyColSpan}
                  className="py-16 text-center text-slate-500 text-sm"
                >
                  {isEnglish
                    ? 'No questions yet. Add the first question from the editor panel.'
                    : 'لا توجد أسئلة بعد. أضف أول سؤال من لوحة التحرير لبدء معاينة الورقة.'}
                </td>
              </tr>
            ) : (
              pageItems.map(({ question, globalIndex }) =>
                renderQuestionRow(question, globalIndex)
              )
            )}
          </tbody>
        </table>
      );
    }

    // Non-table container layouts (bordered_cards, numbered_blocks, minimal_clean)
    return (
      <div className="text-[length:var(--exam-body-size,13.5px)] leading-[var(--exam-line-height,1.55)]">
        {showInstructionHeaderRow && hasInstructionText && (
          <div
            ref={isContinuation ? undefined : instructionBannerRef}
            style={{
              backgroundColor: design ? tableHeaderBgColor : '#F8FAFC',
              borderBottom: `1.5px solid ${borderColor}`,
              color: design ? primaryColor : colorMode === 'normal' ? '#000000' : '#0F172A',
            }}
            className="px-3.5 py-1.5 text-center font-bold"
          >
            {instructionLabel}
          </div>
        )}

        {questions.length === 0 ? (
          <div className="py-16 text-center text-slate-500 text-sm">
            {isEnglish
              ? 'No questions yet. Add the first question from the editor panel.'
              : 'لا توجد أسئلة بعد. أضف أول سؤال من لوحة التحرير لبدء معاينة الورقة.'}
          </div>
        ) : (
          <div
            className={
              containerStyle === 'bordered_cards'
                ? layoutStructure === 'separated_sections'
                  ? 'space-y-2.5'
                  : 'p-2.5 sm:p-3 space-y-2.5'
                : layoutStructure === 'separated_sections'
                  ? 'py-1.5 space-y-1'
                  : 'px-3.5 py-2 space-y-1'
            }
          >
            {pageItems.map(({ question, globalIndex }, idx) =>
              renderQuestionBlockItem(
                question,
                globalIndex,
                idx === pageItems.length - 1
              )
            )}
          </div>
        )}
      </div>
    );
  };

  const renderExamFooter = (
    isLastPage: boolean,
    pageIndex: number,
    isPageOne: boolean
  ) => {
    if (!isLastPage) {
      return (
        <div
          ref={isPageOne ? footerRef : undefined}
          className="mt-2 flex items-center justify-between text-[length:var(--exam-footer-size,11px)] text-black/75 relative z-[1]"
        >
          <span>
            {isEnglish
              ? 'Continued on the next page...'
              : 'تُتبع بقية الأسئلة في الصفحة التالية...'}
          </span>
          <span className="tabular-nums">
            {isEnglish
              ? `Page ${formatNumber(pageIndex + 1, sys)} of ${formatNumber(questionPages.length, sys)}`
              : `صفحة ${formatNumber(pageIndex + 1, sys)} من ${formatNumber(questionPages.length, sys)}`}
          </span>
        </div>
      );
    }

    if (design && footerLayout) {
      if (!footerLayout.showFooter) {
        return isPageOne ? <div ref={footerRef} className="h-0" /> : null;
      }

      const closingDisplay = footerLayout.closingText.trim()
        ? formatNumber(footerLayout.closingText, sys)
        : '';
      const hasSigs = footerLayout.signatureFields.length > 0;
      const showMarks = footerLayout.showTotalMarks;

      if (!closingDisplay && !showMarks && !hasSigs) {
        return isPageOne ? <div ref={footerRef} className="h-0" /> : null;
      }

      const sigColsClass =
        footerLayout.signatureFields.length <= 1
          ? 'grid-cols-1'
          : footerLayout.signatureFields.length === 2
            ? 'grid-cols-2'
            : footerLayout.signatureFields.length === 3
              ? 'grid-cols-3'
              : 'grid-cols-4';

      return (
        <div
          ref={isPageOne ? footerRef : undefined}
          style={
            footerLayout.showDividerLine
              ? { borderTop: `1px solid ${borderColor}` }
              : undefined
          }
          className={`${
            footerLayout.showDividerLine ? 'mt-3 pt-2' : 'mt-2.5'
          } space-y-2 text-[length:var(--exam-footer-size,11px)] text-black/85 relative z-[1]`}
        >
          {(closingDisplay || showMarks) && (
            <div className="flex items-center justify-between gap-4 font-semibold">
              <span>{closingDisplay}</span>
              {showMarks && (
                <span className="tabular-nums">
                  {isEnglish ? 'Total Marks:' : 'الدرجة الكلية:'}{' '}
                  {formatNumber(totalMarks, sys)}
                </span>
              )}
            </div>
          )}
          {hasSigs && (
            <div className={`grid ${sigColsClass} gap-3 pt-1 text-center font-bold`}>
              {footerLayout.signatureFields.map((sig, sIdx) => (
                <div key={sIdx} className="space-y-2.5">
                  <div>{formatNumber(sig, sys)}</div>
                  <div
                    style={{ borderColor: `${borderColor}80` }}
                    className="mx-auto w-24 border-b border-dotted h-2"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    // Classic default footer (no templateDesign)
    return (
      <div
        ref={isPageOne ? footerRef : undefined}
        className="mt-2 flex items-center justify-between text-[length:var(--exam-footer-size,11px)] text-black/75 relative z-[1]"
      >
        <span>
          {isEnglish
            ? 'End of Questions — Best Wishes'
            : 'انتهت الأسئلة مع تمنياتنا بالتوفيق والنجاح'}
        </span>
        <span className="tabular-nums">
          {isEnglish ? 'Total Marks:' : 'الدرجة الكلية:'}{' '}
          {formatNumber(totalMarks, sys)}
        </span>
      </div>
    );
  };

  const separatedFrameWrapClass =
    layoutStructure === 'separated_sections'
      ? `${outerFrameClass} ${borderStyle !== 'none' ? 'p-3 sm:p-3.5' : ''}`
      : '';

  const sheetElement = (
    <div
      ref={sheetRef}
      dir={isEnglish ? 'ltr' : 'rtl'}
      lang={isEnglish ? 'en' : 'ar'}
      style={
        (forPdf
          ? {
              ...fontCssVars,
              width: `${targetSheetWidthPx}px`,
            }
          : {
              ...fontCssVars,
              width: `${targetSheetWidthPx}px`,
              minHeight: `${targetSheetHeightPx}px`,
              padding: pagePaddingCss,
              boxSizing: 'border-box',
              position: effectiveScale !== 1 ? 'absolute' : 'relative',
              top: 0,
              left: 0,
              transform:
                effectiveScale !== 1 ? `scale(${effectiveScale})` : undefined,
              transformOrigin: 'top left',
            }) as CSSProperties
      }
      className={
        forPdf
          ? `exam-paper-sheet ${
              colorMode === 'normal' ? 'exam-paper-monochrome ' : ''
            }bg-white text-black ${isLandscape ? 'w-[1123px]' : 'w-[794px]'}`
          : `exam-paper-sheet ${
              colorMode === 'normal' ? 'exam-paper-monochrome ' : ''
            }bg-white text-black shadow-[0_6px_24px_rgba(23,59,86,0.12)] border border-slate-300/80`
      }
    >
      <style>{`
        @media print {
          @page {
            size: ${isLandscape ? 'A4 landscape' : 'A4 portrait'};
            margin: ${pagePaddingCss};
          }
        }
      `}</style>
      <div ref={examSectionRef} data-pdf-section="exam" className="bg-white relative">
        {renderWatermarkOverlay()}
        <div ref={examContentRef} className="relative z-[1]">
          {layoutStructure === 'separated_sections' ? (
            <div className={separatedFrameWrapClass} style={outerFrameStyle}>
              {renderExamHeader()}
              <div className="mt-3">
                {renderExamQuestionsSection(questionPages[0], false)}
              </div>
              {renderExamFooter(questionPages.length === 1, 0, true)}
            </div>
          ) : (
            <>
              <div className={outerFrameClass} style={outerFrameStyle}>
                {renderExamHeader()}
                {renderExamQuestionsSection(questionPages[0], false)}
              </div>
              {renderExamFooter(questionPages.length === 1, 0, true)}
            </>
          )}
        </div>
      </div>

      {/* Continuation Exam Pages (each starting cleanly from a new question header) */}
      {questionPages.slice(1).map((pageItems, sliceIdx) => {
        const pageIndex = sliceIdx + 1;
        const isLastPage = pageIndex === questionPages.length - 1;
        return (
          <div
            key={`exam-page-${pageIndex}`}
            className="print-page-break mt-8 pt-6 border-t-2 border-dashed border-amber-400/80 print:border-t-0 print:mt-0 print:pt-0 relative"
          >
            {!forPdf && (
              <div
                dir="rtl"
                aria-hidden="true"
                className="no-print pointer-events-none absolute inset-x-0 -top-3 flex justify-center"
              >
                <span className="bg-amber-50 px-2.5 py-0.5 rounded border border-amber-300 text-[10px] font-bold text-amber-900 shadow-xs tabular-nums">
                  نهاية صفحة {formatNumber(pageIndex, sys)} (A4) · بداية صفحة{' '}
                  {formatNumber(pageIndex + 1, sys)}
                </span>
              </div>
            )}

            <div data-pdf-section="exam-page" className="bg-white relative">
              {renderWatermarkOverlay()}
              {layoutStructure === 'separated_sections' ? (
                <div
                  className={`${separatedFrameWrapClass} relative z-[1]`}
                  style={outerFrameStyle}
                >
                  {renderExamQuestionsSection(pageItems, true)}
                  {renderExamFooter(isLastPage, pageIndex, false)}
                </div>
              ) : (
                <>
                  <div
                    className={`${outerFrameClass} relative z-[1]`}
                    style={outerFrameStyle}
                  >
                    {renderExamQuestionsSection(pageItems, true)}
                  </div>
                  {renderExamFooter(isLastPage, pageIndex, false)}
                </>
              )}
            </div>
          </div>
        );
      })}

      {/* Optional Answer Key Page */}
      {showAnswerKey && questions.length > 0 && (
        <div className="print-page-break mt-8 pt-6 border-t-2 border-dashed border-slate-300 print:border-t-0 print:mt-0 print:pt-0">
          <div
            data-pdf-section="answer-key"
            className="border-2 border-black p-4 sm:p-5 space-y-4 bg-white"
          >
            <div className="text-center border-b-2 border-black pb-3">
              <h2 className="exam-heading text-base font-bold">
                {isEnglish
                  ? `Official Answer Key — ${formatNumber(header.examTitle, sys)} (${formatNumber(header.subject, sys)})`
                  : `نموذج الإجابة الرسمي — ${formatNumber(header.examTitle, sys)} (${formatNumber(header.subject, sys)})`}
              </h2>
              <p className="text-xs mt-1 tabular-nums">
                {isEnglish
                  ? `Grade: ${formatNumber(header.grade, sys)} · Model: ${formatNumber(header.modelLabel, sys)} · Total Marks: ${formatNumber(totalMarks, sys)}`
                  : `الصف: ${formatNumber(header.grade, sys)} · النموذج: ${formatNumber(header.modelLabel, sys)} · الدرجة الكلية: ${formatNumber(totalMarks, sys)}`}
              </p>
            </div>

            <div className="space-y-3 text-[13px]">
              {questions.map((q, qIdx) => (
                <div
                  key={q.id}
                  className="space-y-1 pb-2 border-b border-slate-200 last:border-b-0"
                >
                  <div className="font-bold flex items-center justify-between">
                    <span>
                      {isEnglish ? 'Q' : 'س'}
                      {formatNumber(qIdx + 1, sys)}:{' '}
                      <MathText isEnglish={isEnglish} numeralSystem={sys} text={q.promptTitle} />
                    </span>
                    <span className="tabular-nums">
                      ({formatNumber(q.marks, sys)} {isEnglish ? 'pts' : 'د'})
                    </span>
                  </div>
                  {q.type === 'matching' ? (
                    <ul className="ps-4 space-y-1">
                      {(q.matchingPairs ?? []).map((pair, pIdx) => (
                        <li key={pair.id}>
                          {formatNumber(pIdx + 1, sys)}){' '}
                          <MathText isEnglish={isEnglish} numeralSystem={sys} text={pair.columnA} />{' '}
                          {isEnglish ? '→' : '←'}{' '}
                          <span className="font-bold">
                            <MathText isEnglish={isEnglish} numeralSystem={sys} text={pair.columnB} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : q.type === 'text_image_matching' ? (
                    <ul className="ps-4 space-y-1.5">
                      {(q.matchingPairs ?? []).map((pair, pIdx) => (
                        <li key={pair.id} className="flex items-center gap-2">
                          <span className="tabular-nums">
                            {formatNumber(pIdx + 1, sys)}){' '}
                            <MathText isEnglish={isEnglish} numeralSystem={sys} text={pair.columnA} />{' '}
                            {isEnglish ? '→' : '←'}
                          </span>
                          {pair.columnB ? (
                            <img
                              src={pair.columnB}
                              alt=""
                              className="w-8 h-8 object-contain border border-slate-300 rounded bg-white"
                            />
                          ) : (
                            <span className="text-slate-400">
                              {isEnglish ? 'No image' : 'بدون صورة'}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : q.type === 'comparison_table' ? (
                    <div className="ps-4 space-y-1">
                      <div className="text-xs font-bold text-slate-600">
                        {isEnglish ? 'Columns:' : 'الأعمدة:'}{' '}
                        {(q.comparisonColumns ?? []).join('  |  ')}
                      </div>
                      <ul className="space-y-1">
                        {(q.comparisonRows ?? []).map((row, rIdx) => (
                          <li key={row.id}>
                            <span className="font-bold">
                              {formatNumber(rIdx + 1, sys)}){' '}
                              <MathText isEnglish={isEnglish} numeralSystem={sys} text={row.criterion} />:
                            </span>{' '}
                            <MathText
                              isEnglish={isEnglish}
                              numeralSystem={sys}
                              text={row.values.join('  |  ')}
                            />
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : q.type === 'image_question' ? (
                    <ul className="ps-4 space-y-1">
                      {(q.images ?? []).slice(0, 1).map((img) => {
                        if (!img.answerText?.trim() && !img.caption?.trim()) {
                          return null;
                        }
                        return (
                          <li key={img.id}>
                            <span className="font-bold me-1.5">
                              {isEnglish ? 'Image:' : 'الصورة:'}
                            </span>
                            <span>
                              <MathText
                                isEnglish={isEnglish}
                                numeralSystem={sys}
                                text={
                                  img.answerText?.trim() ||
                                  (isEnglish
                                    ? 'Open answer (teacher discretion)'
                                    : 'إجابة مفتوحة حسب تقدير المعلم')
                                }
                              />
                            </span>
                          </li>
                        );
                      })}
                      {q.items
                        .filter(
                          (item) =>
                            item.text.trim().length > 0 ||
                            Boolean(item.answerText?.trim())
                        )
                        .map((item, iIdx, arr) => (
                          <li key={item.id}>
                            {arr.length > 1 && (
                              <span className="font-bold me-1.5 tabular-nums">
                                {formatNumber(iIdx + 1, sys)})
                              </span>
                            )}
                            <span>
                              <MathText
                                isEnglish={isEnglish}
                                numeralSystem={sys}
                                text={
                                  item.answerText?.trim() ||
                                  (isEnglish
                                    ? 'Open answer (teacher discretion)'
                                    : 'إجابة مفتوحة حسب تقدير المعلم')
                                }
                              />
                            </span>
                          </li>
                        ))}
                    </ul>
                  ) : (
                    <ul className="ps-4 space-y-1">
                      {q.items.map((item, iIdx) => {
                        let answer = '';
                        if (q.type === 'true_false') {
                          answer =
                            item.isTrue !== false
                              ? isEnglish
                                ? '✓ (True)'
                                : '✓ (صح)'
                              : isEnglish
                                ? '× (False)'
                                : '× (خطأ)';
                        } else if (q.type === 'mcq') {
                          const choiceIdx = item.correctChoiceIndex ?? 0;
                          answer =
                            item.choices?.[choiceIdx] ??
                            (isEnglish ? 'Not selected' : 'غير محدد');
                        } else {
                          answer =
                            item.answerText?.trim() ||
                            (isEnglish
                              ? 'Open answer (teacher discretion)'
                              : 'إجابة مفتوحة حسب تقدير المعلم');
                        }
                        return (
                          <li key={item.id}>
                            <span className="font-bold me-1.5 tabular-nums">
                              {formatNumber(iIdx + 1, sys)})
                            </span>
                            <span>
                              <MathText isEnglish={isEnglish} numeralSystem={sys} text={answer} />
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (forPdf) {
    return sheetElement;
  }

  const scaledWidth = Math.round(targetSheetWidthPx * effectiveScale);
  const scaledHeight =
    rawSheetHeight > 0 ? Math.round(rawSheetHeight * effectiveScale) : undefined;

  return (
    <div
      ref={trayRef}
      className={`print-preview-tray w-full rounded-xl border border-slate-200 bg-[#eef2f6] p-2 sm:p-3 lg:p-4 overflow-x-auto ${
        enablePinchZoom ? 'touch-pan-x touch-pan-y' : ''
      } ${
        scrollableTray
          ? 'max-h-[195px] sm:max-h-[225px] lg:max-h-[calc(100vh-7.5rem)] overflow-y-auto scrollbar-hidden print:max-h-none print:overflow-visible'
          : ''
      }`}
    >
      {layoutMode === 'two_pages' && previewLongExam && (
        <div
          dir="rtl"
          role="status"
          className="no-print mb-2.5 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-medium text-amber-900"
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
            <span>
              تنبيه: هذا الاختبار طويل ويتجاوز صفحة واحدة (A4)، وسيمتد تلقائياً إلى صفحتين عند التصدير أو الطباعة.
            </span>
          </span>
          {onRequestCompressModal && (
            <button
              type="button"
              onClick={onRequestCompressModal}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-white border border-amber-300 hover:border-amber-500 text-[11px] font-bold text-amber-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Minimize2 className="w-3 h-3 text-[#269B91]" aria-hidden="true" />
              <span>ضغط في صفحة واحدة؟</span>
            </button>
          )}
        </div>
      )}
      {layoutMode === 'single_page' && previewLongExam && (
        <div
          dir="rtl"
          role="status"
          className={`no-print mb-2.5 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border text-[11px] font-medium ${
            previewFitsSinglePage
              ? 'bg-emerald-50/80 border-[#269B91]/30 text-[#173B56]'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <AlertTriangle
              className={`w-3.5 h-3.5 shrink-0 ${
                previewFitsSinglePage ? 'text-[#269B91]' : 'text-amber-600'
              }`}
              aria-hidden="true"
            />
            <span>
              {previewFitsSinglePage
                ? 'تنبيه: هذا الاختبار طويل وتم ضغطه تلقائياً ليتسع في صفحة واحدة (A4).'
                : 'تنبيه: الاختبار طويل جداً ولا يتسع في صفحة واحدة حتى بعد أقصى ضغط — يُنصح بتوزيعه على صفحتين.'}
            </span>
          </span>
          {onRequestCompressModal && (
            <button
              type="button"
              onClick={onRequestCompressModal}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-white border border-slate-300 hover:border-[#173B56] text-[11px] font-bold text-[#173B56] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>تغيير التوزيع</span>
            </button>
          )}
        </div>
      )}
      <div
        dir="ltr"
        className="print-scale-outer relative mx-auto"
        style={{
          width: `${scaledWidth}px`,
          height: scaledHeight ? `${scaledHeight}px` : undefined,
        }}
      >
        {sheetElement}
      </div>
    </div>
  );
}
