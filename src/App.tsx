import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Columns2,
  Contrast,
  Eye,
  Feather,
  FileDown,
  FileText,
  FlaskConical,
  Image as ImageIcon,
  ImageDown,
  Images,
  ListChecks,
  Minimize2,
  Palette,
  PenLine,
  PlusCircle,
  Printer,
  RotateCcw,
  Rows2,
  Save,
  Sigma,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AutoExamPanel,
  type AutoExamFormState,
  createAutoFormStateFromMeta,
  createInitialAutoExamFormState,
} from './components/AutoExamPanel';
import {
  ExamPaperPreview,
  type PreviewLayoutStatus,
  type PreviewZoomMode,
} from './components/ExamPaperPreview';
import { FloatingScrollButtons } from './components/FloatingScrollButtons';
import {
  FloatingToolWindow,
  type FloatingWindowPosition,
} from './components/FloatingToolWindow';
import { HeaderEditor } from './components/HeaderEditor';
import { HomeView } from './components/HomeView';
import { LibraryView } from './components/LibraryView';
import { LongExamCompressModal } from './components/LongExamCompressModal';
import { MathSymbolBar } from './components/MathSymbolBar';
import {
  MobileEditorBottomNav,
  type MobileEditorPane,
} from './components/MobileEditorBottomNav';
import {
  type ActiveMobileSymbolTool,
  MobileKeyboardAccessoryBar,
} from './components/MobileKeyboardAccessoryBar';
import { PageSetupEditor } from './components/PageSetupEditor';
import {
  type MathInsertTarget,
  QuestionCard,
} from './components/QuestionCard';
import { QuranVersePicker } from './components/QuranVersePicker';
import { RuqaaTajweedBar } from './components/RuqaaTajweedBar';
import { SavedExamsView } from './components/SavedExamsView';
import { ScienceSymbolBar } from './components/ScienceSymbolBar';
import { type AppView, TopBar } from './components/TopBar';
import { createBlankExam, DEFAULT_STARTER_EXAM } from './data/yemeniPresets';
import type {
  ApplyReadyTemplateOptions,
  AutoExamMetadata,
  CurriculumUnit,
  ExamDocument,
  ExamFontFamily,
  ExamHeaderConfig,
  ExamLanguage,
  ExamPageBorderStyle,
  ExamPageLayoutMode,
  ExamPageOrientation,
  ExamPrintColorMode,
  ExamQuestion,
  ExamTemplateDesign,
  QuestionType,
  StudentGender,
} from './types/exam';
import { cloneTemplateDesign } from './utils/templateDesign';
import { downloadExamAsDocx } from './utils/docxExporter';
import { downloadExamAsJpg } from './utils/imageExporter';
import type { MathSymbolItem } from './utils/mathFormatting';
import { downloadExamAsPdf } from './utils/pdfExporter';
import {
  estimateExamVisualDensity,
  getEffectivePageLayoutMode,
} from './utils/pageLayout';
import {
  applyHeaderPresetToExam,
  areExamHeadersEqual,
  calculateTotalMarks,
  convertQuestionsNumerals,
  createEmptyQuestion,
  createId,
  formatNumber,
  getExamLanguage,
  isEnglishSubjectName,
  reorderQuestions,
  switchExamLanguage,
  syncGenderPhrasing,
} from './utils/examLogic';
import {
  loadActiveExamId,
  loadExams,
  loadSchoolPreset,
  saveActiveExamId,
  saveExams,
  saveSchoolPreset,
} from './utils/storage';
import {
  ensureElementInView,
  getPreferredScrollBehavior,
  scrollElementWithTopClearance,
  scrollWindowToTop,
} from './utils/scrollHelpers';

const QUESTION_TYPE_ACTIONS: {
  type: QuestionType;
  label: string;
  icon: typeof PenLine;
}[] = [
  { type: 'fill_blank', label: 'أكمل الفراغات', icon: PenLine },
  { type: 'mcq', label: 'اختيار من متعدد', icon: ListChecks },
  { type: 'true_false', label: 'صح أو خطأ', icon: CheckSquare },
  { type: 'matching', label: 'صل العمودين', icon: Columns2 },
  { type: 'text_image_matching', label: 'صل بين نص وصورة', icon: Images },
  { type: 'comparison_table', label: 'جدول مقارنة', icon: Rows2 },
  { type: 'essay', label: 'سؤال مقالي', icon: PlusCircle },
  { type: 'image_question', label: 'سؤال بصورة', icon: ImageIcon },
];

export default function App() {
  const [savedExams, setSavedExams] = useState<ExamDocument[]>(() =>
    loadExams()
  );
  const [activeExam, setActiveExam] = useState<ExamDocument>(() => {
    const initialSaved = loadExams();
    const activeId = loadActiveExamId(initialSaved);
    return (
      initialSaved.find((e) => e.id === activeId) ??
      initialSaved[0] ??
      createBlankExam(loadSchoolPreset() ?? undefined)
    );
  });
  const [isDraftDirty, setIsDraftDirty] = useState(false);
  const [draftSavedToast, setDraftSavedToast] = useState(false);
  const draftSavedTimerRef = useRef<number | null>(null);
  const [activeView, setActiveView] = useState<AppView>('home');
  const [editorFlow, setEditorFlow] = useState<'manual' | 'auto'>('manual');
  const [editorStep, setEditorStep] = useState<
    'page_setup' | 'header' | 'auto_options' | 'questions'
  >('questions');
  const editorStepRef = useRef(editorStep);
  editorStepRef.current = editorStep;
  const [autoSessionKey, setAutoSessionKey] = useState(0);
  const [autoFormState, setAutoFormState] = useState<AutoExamFormState>(() =>
    createInitialAutoExamFormState()
  );
  const [autoSeededQuestionIds, setAutoSeededQuestionIds] = useState<string[]>(
    []
  );
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);
  const [highlightedQuestionId, setHighlightedQuestionId] = useState<string | null>(null);
  const [previewScrollKey, setPreviewScrollKey] = useState(0);
  const [pendingEditorScroll, setPendingEditorScroll] = useState<{
    questionId: string;
    focusInput: boolean;
    nonce: number;
  } | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const [showAnswerKey, setShowAnswerKey] = useState(false);
  const [savedSchoolPreset, setSavedSchoolPreset] =
    useState<Partial<ExamHeaderConfig> | null>(() => loadSchoolPreset());
  const [quickDocxBusy, setQuickDocxBusy] = useState(false);
  const [quickPdfBusy, setQuickPdfBusy] = useState(false);
  const [quickJpgBusy, setQuickJpgBusy] = useState(false);
  const [printColorMode, setPrintColorMode] =
    useState<ExamPrintColorMode>('color');
  const [previewZoomMode, setPreviewZoomMode] =
    useState<PreviewZoomMode>('fit');
  const [mobileEditorPane, setMobileEditorPane] =
    useState<MobileEditorPane>('editor');
  const [mobilePinchScale, setMobilePinchScale] = useState(1);
  const [pinchResetKey, setPinchResetKey] = useState(0);
  const [isSymbolsBarOpen, setIsSymbolsBarOpen] = useState(false);
  const [isAddQuestionBarOpen, setIsAddQuestionBarOpen] = useState(false);
  const [isBottomAddQuestionOpen, setIsBottomAddQuestionOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [isMobileInputFocused, setIsMobileInputFocused] = useState(false);
  const [keyboardBottomOffset, setKeyboardBottomOffset] = useState(0);
  const stickyToolbarsRef = useRef<HTMLDivElement | null>(null);
  const editorTabsRef = useRef<HTMLDivElement | null>(null);
  const symbolsSectionRef = useRef<HTMLElement | null>(null);
  const addQuestionSectionRef = useRef<HTMLElement | null>(null);
  const bottomAddQuestionRef = useRef<HTMLDivElement | null>(null);
  const scrollNonceRef = useRef(0);
  const nextScrollNonce = () => {
    scrollNonceRef.current += 1;
    return scrollNonceRef.current;
  };
  const [pendingRegionScroll, setPendingRegionScroll] = useState<{
    target:
      | 'top'
      | 'editor_tabs'
      | 'symbols_bar'
      | 'add_question_bar'
      | 'bottom_add_question';
    nonce: number;
  } | null>(null);
  const [showFloatingMathBar, setShowFloatingMathBar] = useState(false);
  const [showScienceSymbolBar, setShowScienceSymbolBar] = useState(false);
  const [showQuranPicker, setShowQuranPicker] = useState(false);
  const [showRuqaaTajweedBar, setShowRuqaaTajweedBar] = useState(false);
  const [floatingPanelPosition, setFloatingPanelPosition] =
    useState<FloatingWindowPosition>({ x: 0, y: 0 });
  const [activeMathTarget, setActiveMathTarget] =
    useState<MathInsertTarget | null>(null);
  const questionMathInsertersRef = useRef<
    Record<
      string,
      (
        item: Pick<MathSymbolItem, 'insert' | 'wrapSelected' | 'cursorOffset'>
      ) => void
    >
  >({});

  const isActiveExamSaved = savedExams.some((e) => e.id === activeExam.id);
  const activeSavedExam =
    savedExams.find((e) => e.id === activeExam.id) ??
    savedExams[0] ??
    activeExam;
  const pageLayoutMode = getEffectivePageLayoutMode(activeExam);
  const examLanguage = getExamLanguage(activeExam.header);
  const hasSavedPreset = savedSchoolPreset !== null;
  const isPresetSynced =
    hasSavedPreset &&
    areExamHeadersEqual(activeExam.header, savedSchoolPreset);
  const hasManualQuestions =
    activeExam.questions.length > 0 &&
    activeExam.questions.some((q) => !autoSeededQuestionIds.includes(q.id));

  const [previewLayoutState, setPreviewLayoutState] = useState<{
    examId: string;
    questionCount: number;
    status: PreviewLayoutStatus;
  } | null>(null);
  const [isLongExamModalOpen, setIsLongExamModalOpen] = useState(false);
  const promptedLongExamIdsRef = useRef<Set<string>>(new Set());

  const handlePreviewLayoutStatusChange = useCallback(
    (status: PreviewLayoutStatus) => {
      setPreviewLayoutState({
        examId: activeExam.id,
        questionCount: activeExam.questions.length,
        status,
      });
    },
    [activeExam.id, activeExam.questions.length]
  );

  const densityEstimate = estimateExamVisualDensity(activeExam);
  const isDomPreviewVisible =
    activeView === 'preview' ||
    (activeView === 'editor' &&
      (!isMobileViewport || mobileEditorPane === 'preview'));
  const hasMatchingDomStatus =
    isDomPreviewVisible &&
    previewLayoutState !== null &&
    previewLayoutState.examId === activeExam.id &&
    previewLayoutState.questionCount === activeExam.questions.length &&
    previewLayoutState.status.measuredHeight > 0;
  const isExamLong = hasMatchingDomStatus
    ? previewLayoutState.status.isLong
    : densityEstimate.isLong;

  useEffect(() => {
    if (!isExamLong) {
      promptedLongExamIdsRef.current.delete(activeExam.id);
      setIsLongExamModalOpen(false);
      return;
    }

    if (activeView !== 'editor' && activeView !== 'preview') {
      return;
    }

    if (
      pageLayoutMode === 'two_pages' &&
      !promptedLongExamIdsRef.current.has(activeExam.id)
    ) {
      promptedLongExamIdsRef.current.add(activeExam.id);
      setIsLongExamModalOpen(true);
    }
  }, [activeExam.id, activeView, isExamLong, pageLayoutMode]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      if (draftSavedTimerRef.current !== null) {
        window.clearTimeout(draftSavedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (
      activeView !== 'editor' ||
      editorStep !== 'questions' ||
      (isMobileViewport && mobileEditorPane === 'preview')
    ) {
      setShowFloatingMathBar(false);
      setShowScienceSymbolBar(false);
      setShowQuranPicker(false);
      setShowRuqaaTajweedBar(false);
    }
  }, [activeView, editorStep, isMobileViewport, mobileEditorPane]);

  useEffect(() => {
    if (
      !showFloatingMathBar &&
      !showScienceSymbolBar &&
      !showQuranPicker &&
      !showRuqaaTajweedBar
    ) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowFloatingMathBar(false);
        setShowScienceSymbolBar(false);
        setShowQuranPicker(false);
        setShowRuqaaTajweedBar(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    showFloatingMathBar,
    showScienceSymbolBar,
    showQuranPicker,
    showRuqaaTajweedBar,
  ]);

  const requestRegionScroll = useCallback(
    (
      target:
        | 'top'
        | 'editor_tabs'
        | 'symbols_bar'
        | 'add_question_bar'
        | 'bottom_add_question'
    ) => {
      setPendingRegionScroll({ target, nonce: nextScrollNonce() });
    },
    []
  );

  const navigateToView = useCallback(
    (nextView: AppView, opts?: { preserveEditorScroll?: boolean }) => {
      setActiveView(nextView);
      if (nextView === 'editor') {
        if (!opts?.preserveEditorScroll) {
          requestRegionScroll('editor_tabs');
        }
      } else {
        requestRegionScroll('top');
      }
    },
    [requestRegionScroll]
  );

  const navigateToEditorStep = useCallback(
    (nextStep: 'page_setup' | 'header' | 'auto_options' | 'questions') => {
      setEditorStep(nextStep);
      requestRegionScroll('editor_tabs');
    },
    [requestRegionScroll]
  );

  const handleRegisterMathTarget = useCallback((target: MathInsertTarget) => {
    setActiveMathTarget(target);
  }, []);

  const handleRegisterFallbackInserter = useCallback(
    (
      questionId: string,
      inserter:
        | ((
            item: Pick<
              MathSymbolItem,
              'insert' | 'wrapSelected' | 'cursorOffset'
            >
          ) => void)
        | null
    ) => {
      if (inserter) {
        questionMathInsertersRef.current[questionId] = inserter;
      } else {
        delete questionMathInsertersRef.current[questionId];
      }
    },
    []
  );

  const resolvedActiveMathTarget =
    activeMathTarget &&
    activeExam.questions.some((q) => q.id === activeMathTarget.questionId)
      ? activeMathTarget
      : null;

  function handleInsertFloatingMathSymbol(
    item: Pick<MathSymbolItem, 'insert' | 'wrapSelected' | 'cursorOffset'>
  ) {
    let inserted = false;
    if (resolvedActiveMathTarget) {
      resolvedActiveMathTarget.insertSymbol(item);
      inserted = true;
    } else {
      const fallbackQuestion =
        (activeQuestionId &&
          activeExam.questions.find((q) => q.id === activeQuestionId)) ||
        activeExam.questions[0];
      if (fallbackQuestion) {
        questionMathInsertersRef.current[fallbackQuestion.id]?.(item);
        inserted = true;
      }
    }

    if (inserted && isMobileViewport) {
      setShowFloatingMathBar(false);
      setShowScienceSymbolBar(false);
      setShowRuqaaTajweedBar(false);
      setShowQuranPicker(false);
    }
  }

  function handleCreateQuranVerseQuestion(
    promptTitle: string,
    verseText: string
  ) {
    const newQuestion: ExamQuestion = {
      id: createId('q'),
      type: 'essay',
      promptTitle,
      marks: 4,
      items: [
        {
          id: createId('item'),
          text: verseText,
          answerText: '',
          answerLines: 2,
        },
      ],
    };
    updateActiveExam((prev) => ({
      ...prev,
      questions: [...prev.questions, newQuestion],
    }));
    activateQuestionInPreview(newQuestion.id, true);
    setShowQuranPicker(false);
    setPendingEditorScroll({
      questionId: newQuestion.id,
      focusInput: true,
      nonce: Date.now(),
    });
  }

  function activateQuestionInPreview(questionId: string, triggerScroll = true) {
    setActiveQuestionId(questionId);
    setHighlightedQuestionId(questionId);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedQuestionId((curr) => (curr === questionId ? null : curr));
      highlightTimerRef.current = null;
    }, 2200);
    if (triggerScroll) {
      setPreviewScrollKey((k) => k + 1);
    }
  }

  useEffect(() => {
    if (!pendingEditorScroll || activeView !== 'editor' || editorStep !== 'questions') {
      return;
    }

    const { questionId, focusInput } = pendingEditorScroll;
    const rafId = window.requestAnimationFrame(() => {
      const cards = document.querySelectorAll<HTMLElement>('[data-editor-question-id]');
      const cardEl = Array.from(cards).find(
        (el) => el.dataset.editorQuestionId === questionId
      );
      if (!cardEl) return;

      const headerEl = document.querySelector<HTMLElement>('header');
      const stickyBarEl =
        stickyToolbarsRef.current ??
        document.querySelector<HTMLElement>(
          'section[aria-label="إضافة سؤال جديد"]'
        );
      const isDesktop = window.innerWidth >= 1024;
      const headerHeight =
        headerEl?.getBoundingClientRect().height ??
        (window.innerWidth >= 768 ? 68 : 92);
      const stickyClearance = isDesktop
        ? stickyBarEl
          ? 72 + stickyBarEl.getBoundingClientRect().height + 16
          : headerHeight + 16
        : 12;

      const targetTop = Math.max(
        0,
        cardEl.getBoundingClientRect().top + window.scrollY - stickyClearance
      );

      window.scrollTo({
        top: targetTop,
        behavior: getPreferredScrollBehavior(),
      });

      if (focusInput) {
        const firstField = cardEl.querySelector<HTMLElement>(
          '[data-question-primary-input="true"], textarea, input[type="text"]'
        );
        firstField?.focus({ preventScroll: true });
      }

      setPendingEditorScroll(null);
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [
    pendingEditorScroll,
    activeView,
    editorStep,
    activeExam.questions.length,
    mobileEditorPane,
  ]);

  useEffect(() => {
    if (!pendingRegionScroll) return;

    const { target } = pendingRegionScroll;
    const rafId = window.requestAnimationFrame(() => {
      const isDesktop = window.innerWidth >= 1024;
      const headerHeight = isDesktop
        ? (document.querySelector<HTMLElement>('header')?.getBoundingClientRect().height ?? 64)
        : 0;
      const topClearance = isDesktop ? headerHeight + 12 : 12;

      if (target === 'top') {
        scrollWindowToTop();
      } else if (target === 'editor_tabs') {
        if (editorTabsRef.current) {
          scrollElementWithTopClearance(editorTabsRef.current, topClearance);
        } else {
          scrollWindowToTop();
        }
      } else if (target === 'symbols_bar') {
        ensureElementInView(symbolsSectionRef.current, {
          topMargin: topClearance,
          bottomMargin: isDesktop ? 24 : 92,
        });
      } else if (target === 'add_question_bar') {
        ensureElementInView(addQuestionSectionRef.current, {
          topMargin: topClearance,
          bottomMargin: isDesktop ? 24 : 92,
        });
      } else if (target === 'bottom_add_question') {
        ensureElementInView(bottomAddQuestionRef.current, {
          topMargin: topClearance,
          bottomMargin: isDesktop ? 24 : 96,
        });
      }

      setPendingRegionScroll(null);
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [pendingRegionScroll, activeView, editorStep, mobileEditorPane]);

  useEffect(() => {
    const syncViewport = () => {
      setIsMobileViewport(window.innerWidth < 1024);
    };

    syncViewport();
    window.addEventListener('resize', syncViewport);

    return () => {
      window.removeEventListener('resize', syncViewport);
    };
  }, []);

  useEffect(() => {
    if (!isMobileViewport) {
      setIsMobileInputFocused(false);
      setKeyboardBottomOffset(0);
      return;
    }

    const isEditableField = (el: Element | null): el is HTMLElement => {
      if (!el || !(el instanceof HTMLElement)) return false;
      if (el.tagName === 'TEXTAREA') return true;
      if (el.tagName === 'INPUT') {
        const inputType = (el as HTMLInputElement).type.toLowerCase();
        return ![
          'checkbox',
          'radio',
          'file',
          'range',
          'color',
          'button',
          'submit',
          'reset',
        ].includes(inputType);
      }
      return el.isContentEditable;
    };

    let blurTimer: number | null = null;
    let prevVvHeight = window.visualViewport?.height ?? window.innerHeight;

    const handleFocusIn = (e: FocusEvent) => {
      if (blurTimer !== null) {
        window.clearTimeout(blurTimer);
        blurTimer = null;
      }
      if (isEditableField(e.target as Element | null)) {
        setIsMobileInputFocused(true);
      }
    };

    const handleFocusOut = () => {
      if (blurTimer !== null) {
        window.clearTimeout(blurTimer);
      }
      blurTimer = window.setTimeout(() => {
        setIsMobileInputFocused(isEditableField(document.activeElement));
        blurTimer = null;
      }, 80);
    };

    const syncVisualViewportOffset = () => {
      const vv = window.visualViewport;
      if (!vv) return;
      const offset = Math.max(
        0,
        Math.round(window.innerHeight - (vv.offsetTop + vv.height))
      );
      setKeyboardBottomOffset(offset);
    };

    const handleVisualViewportResize = () => {
      const vv = window.visualViewport;
      if (!vv) return;
      syncVisualViewportOffset();
      const shrunkByKeyboard = prevVvHeight - vv.height > 100;
      prevVvHeight = vv.height;
      if (shrunkByKeyboard && isEditableField(document.activeElement)) {
        const activeEl = document.activeElement;
        window.requestAnimationFrame(() => {
          activeEl.scrollIntoView({
            block: 'center',
            behavior: getPreferredScrollBehavior(),
          });
        });
      }
    };

    syncVisualViewportOffset();
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    window.visualViewport?.addEventListener(
      'resize',
      handleVisualViewportResize
    );
    window.visualViewport?.addEventListener('scroll', syncVisualViewportOffset);

    return () => {
      if (blurTimer !== null) {
        window.clearTimeout(blurTimer);
      }
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      window.visualViewport?.removeEventListener(
        'resize',
        handleVisualViewportResize
      );
      window.visualViewport?.removeEventListener(
        'scroll',
        syncVisualViewportOffset
      );
    };
  }, [isMobileViewport]);

  function updateActiveExam(updater: (prev: ExamDocument) => ExamDocument) {
    setActiveExam((prev) => {
      const next = updater(prev);
      return {
        ...next,
        title: `${next.header.examTitle || 'مستند'} — ${next.header.subject || 'بدون مادة'}`,
        updatedAt: new Date().toISOString(),
      };
    });
    setIsDraftDirty(true);
    setDraftSavedToast(false);
  }

  function handleSaveAsDraft() {
    const normalized: ExamDocument = {
      ...activeExam,
      title: `${activeExam.header.examTitle || 'مستند'} — ${activeExam.header.subject || 'بدون مادة'}`,
      updatedAt: new Date().toISOString(),
    };
    const nextSaved = [
      normalized,
      ...savedExams.filter((e) => e.id !== normalized.id),
    ];
    setActiveExam(normalized);
    setSavedExams(nextSaved);
    saveExams(nextSaved);
    saveActiveExamId(normalized.id);
    setIsDraftDirty(false);
    setDraftSavedToast(true);
    if (draftSavedTimerRef.current !== null) {
      window.clearTimeout(draftSavedTimerRef.current);
    }
    draftSavedTimerRef.current = window.setTimeout(() => {
      setDraftSavedToast(false);
      draftSavedTimerRef.current = null;
    }, 2400);
  }

  function handleUpdateHeader(patch: Partial<ExamHeaderConfig>) {
    if (patch.numeralSystem) {
      setAutoSeededQuestionIds([]);
    }
    updateActiveExam((prev) => {
      const nextHeader: ExamHeaderConfig = { ...prev.header, ...patch };
      if (!patch.numeralSystem) {
        return {
          ...prev,
          header: nextHeader,
        };
      }

      const targetNumSys = patch.numeralSystem;
      return {
        ...prev,
        header: {
          ...nextHeader,
          country: formatNumber(nextHeader.country, targetNumSys),
          ministry: formatNumber(nextHeader.ministry, targetNumSys),
          directorate: formatNumber(nextHeader.directorate, targetNumSys),
          schoolName: formatNumber(nextHeader.schoolName, targetNumSys),
          examTitle: formatNumber(nextHeader.examTitle, targetNumSys),
          subject: formatNumber(nextHeader.subject, targetNumSys),
          grade: formatNumber(nextHeader.grade, targetNumSys),
          sectionLabel: formatNumber(nextHeader.sectionLabel, targetNumSys),
          modelLabel: formatNumber(nextHeader.modelLabel, targetNumSys),
          academicYear: formatNumber(nextHeader.academicYear, targetNumSys),
          instructionText: formatNumber(nextHeader.instructionText, targetNumSys),
        },
        questions: convertQuestionsNumerals(prev.questions, targetNumSys),
      };
    });
  }

  function handleChangeSubject(nextSubject: string) {
    const currentLang = getExamLanguage(activeExam.header);
    const willSwitchToEn = currentLang === 'ar' && isEnglishSubjectName(nextSubject);
    const willSwitchToAr =
      currentLang === 'en' &&
      !isEnglishSubjectName(nextSubject) &&
      /[\u0600-\u06FF]/.test(nextSubject);
    if (willSwitchToEn || willSwitchToAr) {
      setAutoSeededQuestionIds([]);
    }
    updateActiveExam((prev) => {
      const prevLang = getExamLanguage(prev.header);
      if (prevLang === 'ar' && isEnglishSubjectName(nextSubject)) {
        return switchExamLanguage(prev, 'en', nextSubject);
      }
      if (
        prevLang === 'en' &&
        !isEnglishSubjectName(nextSubject) &&
        /[\u0600-\u06FF]/.test(nextSubject)
      ) {
        return switchExamLanguage(prev, 'ar', nextSubject);
      }
      return {
        ...prev,
        header: { ...prev.header, subject: nextSubject },
      };
    });
  }

  function handleChangeLanguage(language: ExamLanguage) {
    setAutoSeededQuestionIds([]);
    updateActiveExam((prev) => switchExamLanguage(prev, language));
  }

  function handleChangeGender(gender: StudentGender) {
    setAutoSeededQuestionIds([]);
    updateActiveExam((prev) => syncGenderPhrasing(prev, gender));
  }

  function handleChangePageLayoutMode(mode: ExamPageLayoutMode) {
    if (mode === 'two_pages') {
      promptedLongExamIdsRef.current.add(activeExam.id);
    } else {
      setIsLongExamModalOpen(false);
    }
    updateActiveExam((prev) => ({
      ...prev,
      pageLayoutMode: mode,
    }));
  }

  function handleChangePageOrientation(orientation: ExamPageOrientation) {
    updateActiveExam((prev) => ({
      ...prev,
      pageOrientation: orientation,
    }));
  }

  function handleChangePageBorderStyle(borderStyle: ExamPageBorderStyle) {
    updateActiveExam((prev) => ({
      ...prev,
      pageBorderStyle: borderStyle,
    }));
  }

  function handleChangePageFontFamily(fontFamily: ExamFontFamily) {
    updateActiveExam((prev) => ({
      ...prev,
      pageFontFamily: fontFamily,
    }));
  }

  function handleChangePageFontSize(fontSize: number) {
    updateActiveExam((prev) => {
      const next: ExamDocument = {
        ...prev,
        pageFontSize: fontSize,
      };
      if (next.templateDesign) {
        next.templateDesign = {
          ...next.templateDesign,
          typographyAndSpacing: {
            ...next.templateDesign.typographyAndSpacing,
            baseFontSizePx: fontSize,
          },
        };
      }
      return next;
    });
  }

  function handleChangeTemplateDesign(design: ExamTemplateDesign | undefined) {
    updateActiveExam((prev) => ({
      ...prev,
      templateDesign: design,
    }));
  }

  function buildExamFromReadyTemplate(
    prev: ExamDocument,
    {
      inspection,
      applyHeader,
      applyPageSetup,
      applyDesign,
      applyEmblemAndWatermark,
      applyQuestions,
      questionsMode,
    }: ApplyReadyTemplateOptions
  ): { nextExam: ExamDocument; firstImportedQuestionId: string | null } {
    let firstImportedQuestionId: string | null = null;
    const {
      detectedHeader,
      detectedPageSetup,
      detectedDesign,
      extractedEmblemUrl,
      extractedEmblemAspectRatio,
      extractedSecondaryEmblemUrl,
      extractedSecondaryEmblemAspectRatio,
      extractedWatermarkUrl,
      questions: scannedQuestions,
    } = inspection;

    const nextLanguage: ExamLanguage = applyPageSetup
      ? (detectedPageSetup.language ?? getExamLanguage(prev.header))
      : getExamLanguage(prev.header);

    const nextNumeralSystem =
      nextLanguage === 'en'
        ? 'western'
        : applyPageSetup
          ? (detectedPageSetup.numeralSystem ?? prev.header.numeralSystem)
          : prev.header.numeralSystem;

    const nextGender: StudentGender = applyPageSetup
      ? (detectedPageSetup.studentGender ?? prev.header.studentGender)
      : prev.header.studentGender;

    const emblemPatch: Partial<ExamHeaderConfig> = {};
    if (applyEmblemAndWatermark && extractedEmblemUrl) {
      emblemPatch.showEmblem = true;
      emblemPatch.emblemUrl = extractedEmblemUrl;
      emblemPatch.emblemAspectRatio = extractedEmblemAspectRatio;
    } else if (
      applyDesign &&
      detectedDesign.headerLayout.emblemPlacement === 'none'
    ) {
      emblemPatch.showEmblem = false;
      emblemPatch.emblemUrl = undefined;
      emblemPatch.emblemAspectRatio = undefined;
    }

    const fallbackInstruction = applyDesign
      ? ''
      : nextLanguage === 'en'
        ? 'Answer all the following questions:'
        : 'أجب عن جميع الأسئلة الآتية:';

    const mergedHeaderRaw: ExamHeaderConfig = {
      ...prev.header,
      ...(applyHeader
        ? {
            country: detectedHeader.country ?? '',
            ministry: detectedHeader.ministry ?? '',
            directorate: detectedHeader.directorate ?? '',
            schoolName: detectedHeader.schoolName ?? '',
            examTitle: detectedHeader.examTitle ?? '',
            subject: detectedHeader.subject ?? '',
            grade: detectedHeader.grade ?? '',
            sectionLabel: detectedHeader.sectionLabel ?? '',
            modelLabel: detectedHeader.modelLabel ?? '',
            academicYear: detectedHeader.academicYear ?? '',
            instructionText:
              detectedHeader.instructionText ?? fallbackInstruction,
          }
        : {}),
      ...emblemPatch,
      language: nextLanguage,
      numeralSystem: nextNumeralSystem,
      studentGender: nextGender,
    };

    const nextHeader: ExamHeaderConfig = {
      ...mergedHeaderRaw,
      country: formatNumber(mergedHeaderRaw.country, nextNumeralSystem),
      ministry: formatNumber(mergedHeaderRaw.ministry, nextNumeralSystem),
      directorate: formatNumber(
        mergedHeaderRaw.directorate,
        nextNumeralSystem
      ),
      schoolName: formatNumber(mergedHeaderRaw.schoolName, nextNumeralSystem),
      examTitle: formatNumber(mergedHeaderRaw.examTitle, nextNumeralSystem),
      subject: formatNumber(mergedHeaderRaw.subject, nextNumeralSystem),
      grade: formatNumber(mergedHeaderRaw.grade, nextNumeralSystem),
      sectionLabel: formatNumber(
        mergedHeaderRaw.sectionLabel,
        nextNumeralSystem
      ),
      modelLabel: formatNumber(mergedHeaderRaw.modelLabel, nextNumeralSystem),
      academicYear: formatNumber(
        mergedHeaderRaw.academicYear,
        nextNumeralSystem
      ),
      instructionText: formatNumber(
        mergedHeaderRaw.instructionText,
        nextNumeralSystem
      ),
    };

    let nextTemplateDesign = prev.templateDesign;
    if (applyDesign) {
      const clonedDesign = cloneTemplateDesign(detectedDesign);
      clonedDesign.headerLayout.studentFields =
        clonedDesign.headerLayout.studentFields.map((sf) => ({
          ...sf,
          label: formatNumber(sf.label, nextNumeralSystem),
          value: formatNumber(sf.value, nextNumeralSystem),
        }));
      if (clonedDesign.footerLayout) {
        clonedDesign.footerLayout.closingText = formatNumber(
          clonedDesign.footerLayout.closingText,
          nextNumeralSystem
        );
        clonedDesign.footerLayout.signatureFields =
          clonedDesign.footerLayout.signatureFields.map((sig) =>
            formatNumber(sig, nextNumeralSystem)
          );
      }
      if (applyEmblemAndWatermark) {
        if (extractedSecondaryEmblemUrl) {
          clonedDesign.headerLayout.secondaryEmblemUrl =
            extractedSecondaryEmblemUrl;
          clonedDesign.headerLayout.secondaryEmblemAspectRatio =
            extractedSecondaryEmblemAspectRatio;
        }
        if (extractedWatermarkUrl) {
          clonedDesign.branding.watermarkType = 'image';
          clonedDesign.branding.watermarkUrl = extractedWatermarkUrl;
        }
      } else {
        clonedDesign.headerLayout.secondaryEmblemUrl = undefined;
        clonedDesign.headerLayout.secondaryEmblemAspectRatio = undefined;
        clonedDesign.branding.watermarkType = 'none';
        clonedDesign.branding.watermarkUrl = undefined;
        clonedDesign.branding.watermarkText = '';
      }
      nextTemplateDesign = clonedDesign;
    }

    const existingFormatted = applyPageSetup
      ? convertQuestionsNumerals(prev.questions, nextNumeralSystem)
      : prev.questions;

    let nextQuestions = existingFormatted;
    if (applyQuestions && scannedQuestions.length > 0) {
      const importedFormatted = convertQuestionsNumerals(
        scannedQuestions,
        nextNumeralSystem
      );
      firstImportedQuestionId = importedFormatted[0]?.id ?? null;
      nextQuestions =
        questionsMode === 'append'
          ? [...importedFormatted, ...existingFormatted]
          : importedFormatted;
    }

    const nextTitle =
      applyHeader && (nextHeader.examTitle || nextHeader.subject)
        ? `${nextHeader.examTitle} - ${nextHeader.subject}`.replace(
            /^\s*-\s*|\s*-\s*$/g,
            ''
          ) || prev.title
        : prev.title;

    return {
      firstImportedQuestionId,
      nextExam: {
        ...prev,
        title: nextTitle,
        updatedAt: new Date().toISOString(),
        pageLayoutMode: applyPageSetup
          ? (detectedPageSetup.pageLayoutMode ?? prev.pageLayoutMode)
          : prev.pageLayoutMode,
        pageOrientation: applyPageSetup
          ? (detectedPageSetup.pageOrientation ?? prev.pageOrientation)
          : prev.pageOrientation,
        pageBorderStyle: applyPageSetup
          ? (detectedPageSetup.pageBorderStyle ?? prev.pageBorderStyle)
          : prev.pageBorderStyle,
        pageFontFamily: applyPageSetup
          ? (detectedPageSetup.pageFontFamily ?? prev.pageFontFamily)
          : prev.pageFontFamily,
        pageFontSize: applyPageSetup
          ? (detectedPageSetup.pageFontSize ??
            nextTemplateDesign?.typographyAndSpacing.baseFontSizePx ??
            prev.pageFontSize)
          : prev.pageFontSize,
        templateDesign: nextTemplateDesign,
        header: nextHeader,
        questions: nextQuestions,
      },
    };
  }

  function handleStartReadyTemplateExam(options: ApplyReadyTemplateOptions) {
    const savedPreset = savedSchoolPreset ?? loadSchoolPreset();
    const blank = createBlankExam(savedPreset ?? undefined);
    const { nextExam, firstImportedQuestionId } = buildExamFromReadyTemplate(
      blank,
      options
    );
    setActiveExam(nextExam);
    setIsDraftDirty(true);
    setDraftSavedToast(false);
    setAutoFormState(createInitialAutoExamFormState());
    setAutoSeededQuestionIds([]);
    setEditorFlow('manual');
    setMobileEditorPane('editor');
    if (options.applyQuestions && nextExam.questions.length > 0) {
      setEditorStep('questions');
    } else if (options.applyHeader) {
      setEditorStep('header');
    } else {
      setEditorStep('page_setup');
    }
    navigateToView('editor');
    if (firstImportedQuestionId) {
      activateQuestionInPreview(firstImportedQuestionId, true);
    }
  }

  function handleSaveSchoolPreset() {
    const fullPreset: ExamHeaderConfig = {
      ...activeExam.header,
      language: examLanguage,
    };
    saveSchoolPreset(fullPreset);
    setSavedSchoolPreset(fullPreset);
  }

  function handleRestoreSchoolPreset() {
    const presetToApply = savedSchoolPreset ?? loadSchoolPreset();
    if (!presetToApply) return;
    updateActiveExam((prev) => applyHeaderPresetToExam(prev, presetToApply));
  }

  function handleAddQuestion(type: QuestionType) {
    const newQuestion = createEmptyQuestion(
      type,
      activeExam.header.studentGender,
      examLanguage
    );
    updateActiveExam((prev) => ({
      ...prev,
      questions: [...prev.questions, newQuestion],
    }));
    activateQuestionInPreview(newQuestion.id, true);
    setIsAddQuestionBarOpen(false);
    setIsBottomAddQuestionOpen(false);
    setPendingEditorScroll({
      questionId: newQuestion.id,
      focusInput: true,
      nonce: nextScrollNonce(),
    });
  }

  function handleUpdateQuestion(updated: ExamQuestion) {
    setAutoSeededQuestionIds([]);
    updateActiveExam((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === updated.id ? updated : q
      ),
    }));
    activateQuestionInPreview(updated.id, true);
  }

  function handleMoveQuestion(index: number, direction: 'up' | 'down') {
    if (
      (direction === 'up' && index <= 0) ||
      (direction === 'down' && index >= activeExam.questions.length - 1)
    ) {
      return;
    }
    setAutoSeededQuestionIds([]);
    const movedQuestion = activeExam.questions[index];
    updateActiveExam((prev) => ({
      ...prev,
      questions: reorderQuestions(prev.questions, index, direction),
    }));
    if (movedQuestion) {
      activateQuestionInPreview(movedQuestion.id, true);
      setPendingEditorScroll({
        questionId: movedQuestion.id,
        focusInput: false,
        nonce: nextScrollNonce(),
      });
    }
  }

  function handleDuplicateQuestion(question: ExamQuestion) {
    const cloned: ExamQuestion = {
      ...question,
      id: createId('q'),
      items: question.items.map((item) => ({
        ...item,
        id: createId('item'),
      })),
      matchingPairs: question.matchingPairs?.map((pair) => ({
        ...pair,
        id: createId('pair'),
      })),
      comparisonColumns: question.comparisonColumns
        ? [...question.comparisonColumns]
        : undefined,
      comparisonRows: question.comparisonRows?.map((row) => ({
        ...row,
        id: createId('row'),
        values: [...row.values],
      })),
      images: question.images?.map((img) => ({
        ...img,
        id: createId('img'),
      })),
    };
    updateActiveExam((prev) => ({
      ...prev,
      questions: [...prev.questions, cloned],
    }));
    activateQuestionInPreview(cloned.id, true);
    setPendingEditorScroll({
      questionId: cloned.id,
      focusInput: true,
      nonce: nextScrollNonce(),
    });
  }

  function handleSelectPreviewQuestion(questionId: string) {
    setMobileEditorPane('editor');
    setEditorStep('questions');
    activateQuestionInPreview(questionId, false);
    setPendingEditorScroll({
      questionId,
      focusInput: true,
      nonce: nextScrollNonce(),
    });
  }

  function handleDeleteQuestion(questionId: string) {
    setAutoSeededQuestionIds([]);
    updateActiveExam((prev) => ({
      ...prev,
      questions: prev.questions.filter((q) => q.id !== questionId),
    }));
  }

  function handlePreviewGeneratedAutoQuestions(
    generatedQuestions: ExamQuestion[],
    meta: AutoExamMetadata,
    enableAnswerKey: boolean
  ) {
    promptedLongExamIdsRef.current.delete(activeExam.id);
    updateActiveExam((prev) => ({
      ...prev,
      questions: generatedQuestions,
      autoExamMeta: meta,
    }));
    setAutoSeededQuestionIds(generatedQuestions.map((q) => q.id));
    setShowAnswerKey(enableAnswerKey);
  }

  function handleApplyAutoQuestions(
    generatedQuestions: ExamQuestion[],
    mode: 'replace' | 'append',
    enableAnswerKey: boolean,
    openPrintPreview = false,
    meta?: AutoExamMetadata
  ) {
    const isReplacingWithUnpreviewedSet =
      mode === 'append' ||
      generatedQuestions.some((q) => !autoSeededQuestionIds.includes(q.id));
    if (isReplacingWithUnpreviewedSet) {
      promptedLongExamIdsRef.current.delete(activeExam.id);
    }
    updateActiveExam((prev) => ({
      ...prev,
      questions:
        mode === 'replace'
          ? generatedQuestions
          : [...prev.questions, ...generatedQuestions],
      autoExamMeta: meta ?? prev.autoExamMeta,
    }));
    if (mode === 'replace') {
      setAutoSeededQuestionIds(generatedQuestions.map((q) => q.id));
    } else {
      setAutoSeededQuestionIds((prev) => [
        ...prev,
        ...generatedQuestions.map((q) => q.id),
      ]);
    }
    setShowAnswerKey(enableAnswerKey);
    setMobileEditorPane('editor');
    setEditorStep('questions');
    if (openPrintPreview) {
      navigateToView('preview');
    } else if (mode === 'append' && generatedQuestions[0]) {
      navigateToView('editor', { preserveEditorScroll: true });
      activateQuestionInPreview(generatedQuestions[0].id, true);
      setPendingEditorScroll({
        questionId: generatedQuestions[0].id,
        focusInput: false,
        nonce: nextScrollNonce(),
      });
    } else {
      navigateToView('editor');
    }
  }

  function handleCreateBlankExam() {
    const savedPreset = savedSchoolPreset ?? loadSchoolPreset();
    const blank = createBlankExam(savedPreset ?? undefined);
    setActiveExam(blank);
    setIsDraftDirty(true);
    setDraftSavedToast(false);
    setAutoFormState(createInitialAutoExamFormState());
    setAutoSeededQuestionIds([]);
    setEditorFlow('manual');
    setMobileEditorPane('editor');
    setEditorStep('page_setup');
    navigateToView('editor');
  }

  function handleStartAutoExam() {
    const savedPreset = savedSchoolPreset ?? loadSchoolPreset();
    const blank = createBlankExam(savedPreset ?? undefined);
    setActiveExam(blank);
    setIsDraftDirty(true);
    setDraftSavedToast(false);
    setAutoFormState(createInitialAutoExamFormState());
    setAutoSeededQuestionIds([]);
    setAutoSessionKey((k) => k + 1);
    setEditorFlow('auto');
    setMobileEditorPane('editor');
    setEditorStep('page_setup');
    navigateToView('editor');
  }

  function handleUseLibraryTemplate(templateExam: ExamDocument) {
    const savedPreset = savedSchoolPreset ?? loadSchoolPreset();
    const isEnglish = getExamLanguage(templateExam.header) === 'en';
    const nextHeader: ExamHeaderConfig =
      !isEnglish && savedPreset
        ? {
            ...templateExam.header,
            country: savedPreset.country ?? templateExam.header.country,
            ministry: savedPreset.ministry ?? templateExam.header.ministry,
            directorate:
              savedPreset.directorate ?? templateExam.header.directorate,
            schoolName:
              savedPreset.schoolName ?? templateExam.header.schoolName,
            academicYear:
              savedPreset.academicYear ?? templateExam.header.academicYear,
            showEmblem:
              savedPreset.showEmblem ?? templateExam.header.showEmblem,
            emblemUrl: savedPreset.emblemUrl ?? templateExam.header.emblemUrl,
            emblemAspectRatio:
              savedPreset.emblemAspectRatio ??
              templateExam.header.emblemAspectRatio,
          }
        : {
            ...templateExam.header,
            emblemUrl: savedPreset?.emblemUrl ?? templateExam.header.emblemUrl,
            emblemAspectRatio:
              savedPreset?.emblemAspectRatio ??
              templateExam.header.emblemAspectRatio,
          };

    const clonedExam: ExamDocument = {
      ...templateExam,
      id: createId('exam'),
      title: `${nextHeader.examTitle} — ${nextHeader.subject}`,
      updatedAt: new Date().toISOString(),
      header: nextHeader,
      questions: templateExam.questions.map((q) => ({
        ...q,
        id: createId('q'),
        items: q.items.map((item) => ({ ...item, id: createId('item') })),
        matchingPairs: q.matchingPairs?.map((pair) => ({
          ...pair,
          id: createId('pair'),
        })),
        comparisonColumns: q.comparisonColumns
          ? [...q.comparisonColumns]
          : undefined,
        comparisonRows: q.comparisonRows?.map((row) => ({
          ...row,
          id: createId('row'),
          values: [...row.values],
        })),
        images: q.images?.map((img) => ({
          ...img,
          id: createId('img'),
        })),
      })),
    };

    setActiveExam(clonedExam);
    setIsDraftDirty(true);
    setDraftSavedToast(false);
    setAutoFormState(createInitialAutoExamFormState());
    setAutoSeededQuestionIds([]);
    setEditorFlow('manual');
    setEditorStep('questions');
    navigateToView('editor');
  }

  function handleCreateExamFromUnit(unit: CurriculumUnit) {
    const savedPreset = savedSchoolPreset ?? loadSchoolPreset();
    const blank = createBlankExam(savedPreset ?? undefined);
    const examFromUnit: ExamDocument = {
      ...blank,
      title: `اختبار ${unit.title} — التربية الوطنية`,
      header: {
        ...blank.header,
        examTitle: `اختبار ${unit.title.split(':')[0] || unit.title}`,
        subject: 'التربية الوطنية',
        grade: 'التاسع',
      },
    };
    setActiveExam(examFromUnit);
    setIsDraftDirty(true);
    setDraftSavedToast(false);
    setAutoFormState(createInitialAutoExamFormState());
    setAutoSeededQuestionIds([]);
    setEditorFlow('manual');
    setEditorStep('questions');
    navigateToView('editor');
  }

  function handleDuplicateSavedExam(examId: string) {
    const source = savedExams.find((e) => e.id === examId);
    if (!source) return;
    const copy: ExamDocument = {
      ...source,
      id: createId('exam'),
      title: `${source.title} (نسخة)`,
      updatedAt: new Date().toISOString(),
      header: { ...source.header },
      questions: source.questions.map((q) => ({
        ...q,
        id: createId('q'),
        items: q.items.map((item) => ({ ...item, id: createId('item') })),
        matchingPairs: q.matchingPairs?.map((pair) => ({
          ...pair,
          id: createId('pair'),
        })),
        comparisonColumns: q.comparisonColumns
          ? [...q.comparisonColumns]
          : undefined,
        comparisonRows: q.comparisonRows?.map((row) => ({
          ...row,
          id: createId('row'),
          values: [...row.values],
        })),
        images: q.images?.map((img) => ({
          ...img,
          id: createId('img'),
        })),
      })),
    };
    const nextSaved = [copy, ...savedExams];
    setSavedExams(nextSaved);
    saveExams(nextSaved);
    saveActiveExamId(copy.id);
    setActiveExam(copy);
    setIsDraftDirty(false);
    setDraftSavedToast(false);
  }

  function handleDeleteSavedExam(examId: string) {
    const nextList = savedExams.filter((e) => e.id !== examId);
    setSavedExams(nextList);
    saveExams(nextList);
    if (nextList[0]) {
      saveActiveExamId(nextList[0].id);
    } else {
      saveActiveExamId('');
    }
  }

  function handleDeleteAllSavedExams() {
    setSavedExams([]);
    saveExams([]);
    saveActiveExamId('');
  }

  async function handleQuickDocxExport() {
    setQuickDocxBusy(true);
    try {
      await downloadExamAsDocx(activeExam, showAnswerKey, printColorMode);
    } finally {
      setQuickDocxBusy(false);
    }
  }

  async function handleQuickPdfExport() {
    setQuickPdfBusy(true);
    try {
      await downloadExamAsPdf(activeExam, showAnswerKey, printColorMode);
    } finally {
      setQuickPdfBusy(false);
    }
  }

  async function handleQuickJpgExport() {
    setQuickJpgBusy(true);
    try {
      await downloadExamAsJpg(activeExam, showAnswerKey, printColorMode);
    } finally {
      setQuickJpgBusy(false);
    }
  }

  const totalMarks = calculateTotalMarks(activeExam.questions);
  const sys =
    examLanguage === 'en' ? 'western' : activeExam.header.numeralSystem;
  const isMobileKeyboardActive =
    isMobileViewport &&
    activeView === 'editor' &&
    mobileEditorPane === 'editor' &&
    isMobileInputFocused;
  const activeMobileSymbolTool: ActiveMobileSymbolTool = showQuranPicker
    ? 'quran'
    : showRuqaaTajweedBar
      ? 'ruqaa'
      : showFloatingMathBar
        ? 'math'
        : showScienceSymbolBar
          ? 'science'
          : null;

  return (
    <div className="min-h-screen bg-[#f7f9fb] text-[#191c1e] flex flex-col overflow-x-clip">
      <TopBar
        activeView={activeView}
        onNavigate={navigateToView}
        savedCount={savedExams.length}
      />

      {/* VIEW 0: HOME SERVICES HUB */}
      {activeView === 'home' && (
        <>
          <div className="no-print flex-1 flex flex-col">
            <HomeView
              activeExam={activeSavedExam}
              savedCount={savedExams.length}
              onOpenExamBuilder={() => {
                setActiveExam(activeSavedExam);
                saveActiveExamId(activeSavedExam.id);
                setIsDraftDirty(false);
                setDraftSavedToast(false);
                setAutoFormState(
                  createAutoFormStateFromMeta(activeSavedExam.autoExamMeta)
                );
                setAutoSeededQuestionIds([]);
                setEditorFlow(activeSavedExam.autoExamMeta ? 'auto' : 'manual');
                setMobileEditorPane('editor');
                setEditorStep('questions');
                navigateToView('editor');
              }}
              onStartManualExam={handleCreateBlankExam}
              onStartAutoExam={handleStartAutoExam}
              onStartReadyTemplateExam={handleStartReadyTemplateExam}
            />
          </div>
          <div className="hidden print:block print-only-container">
            <ExamPaperPreview exam={activeExam} showAnswerKey={showAnswerKey} />
          </div>
        </>
      )}

      {/* VIEW: EDUCATIONAL LIBRARY */}
      {activeView === 'library' && (
        <>
          <div className="no-print flex-1 flex flex-col">
            <LibraryView
              onUseTemplate={handleUseLibraryTemplate}
              onCreateExamFromUnit={handleCreateExamFromUnit}
            />
          </div>
          <div className="hidden print:block print-only-container">
            <ExamPaperPreview exam={activeExam} showAnswerKey={showAnswerKey} />
          </div>
        </>
      )}

      {/* VIEW 1: SPLIT EXAM BUILDER + LIVE PREVIEW */}
      {activeView === 'editor' && (
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-5 pb-24 lg:py-6">
          {/* Workspace Sub-Header Bar */}
          <div className="no-print mb-3.5 lg:mb-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-lg sm:text-2xl font-bold text-[#173B56]">
                {editorFlow === 'auto'
                  ? 'إعداد الاختبار الآلي'
                  : 'إعداد الاختبار اليدوي'}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5 lg:mt-1 tabular-nums">
                <span>
                  {formatNumber(activeExam.questions.length, sys)} أسئلة رئيسية
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-bold text-[#006a63]">
                  مجموع الدرجات: {formatNumber(totalMarks, sys)}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    isActiveExamSaved && !isDraftDirty
                      ? 'text-[#006a63] font-medium'
                      : 'text-amber-700 font-medium'
                  }
                >
                  {!isActiveExamSaved
                    ? 'مسودة غير محفوظة'
                    : isDraftDirty
                      ? 'تعديلات غير محفوظة'
                      : 'محفوظ في المسودات'}
                </span>
              </div>
            </div>

            <div className="hidden lg:flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleSaveAsDraft}
                className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  draftSavedToast
                    ? 'bg-emerald-50 text-[#006a63] border border-[#269B91]/50'
                    : !isActiveExamSaved || isDraftDirty
                      ? 'border border-[#269B91]/40 bg-[#269B91]/10 hover:bg-[#269B91]/20 text-[#006a63]'
                      : 'border border-slate-200 bg-white hover:border-[#269B91] text-[#173B56]'
                }`}
              >
                {draftSavedToast ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>تم الحفظ كمسودة</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" aria-hidden="true" />
                    <span>حفظ كمسودة</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => navigateToView('preview')}
                className="inline-flex items-center gap-2 h-10 px-4 sm:px-5 rounded-lg bg-gradient-to-r from-[#006a63] to-[#269B91] hover:from-[#005751] hover:to-[#1e847c] text-white text-xs sm:text-sm font-bold transition-all duration-150 whitespace-nowrap cursor-pointer shadow-md hover:shadow-lg active:scale-[0.98] ring-2 ring-[#269B91]/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91]"
              >
                <Printer className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
                <span>طباعة وتصدير</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
            {/* Right Pane (RTL Start): 3-step setup flow & Questions */}
            <div
              className={`no-print lg:col-span-6 order-2 lg:order-1 min-w-0 space-y-5 ${
                mobileEditorPane === 'editor' ? 'block' : 'hidden lg:block'
              }`}
            >
              {isExamLong && pageLayoutMode === 'two_pages' && (
                <div
                  dir="rtl"
                  role="status"
                  className="lg:hidden flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900"
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <AlertTriangle
                      className="w-4 h-4 text-amber-600 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      تنبيه: الاختبار طويل ويتجاوز صفحة واحدة (A4).
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsLongExamModalOpen(true)}
                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-white border border-amber-300 text-[11px] font-bold text-amber-950 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Minimize2 className="w-3 h-3 text-[#269B91]" aria-hidden="true" />
                    <span>ضغط في صفحة واحدة؟</span>
                  </button>
                </div>
              )}
              {editorFlow === 'manual' && (
                <div
                  ref={editorTabsRef}
                  role="tablist"
                  aria-label="خطوات إعداد الاختبار اليدوي"
                  className="bg-white rounded-2xl border border-slate-200 shadow-[0_2px_8px_rgba(23,59,86,0.04)] p-1.5 grid grid-cols-3 gap-1.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editorStep === 'page_setup'}
                    onClick={() => navigateToEditorStep('page_setup')}
                    className={`h-10 px-2 sm:px-3 rounded-xl text-[11px] sm:text-sm font-bold transition-colors whitespace-nowrap truncate cursor-pointer ${
                      editorStep === 'page_setup'
                        ? 'bg-[#173B56] text-white'
                        : 'text-slate-600 hover:bg-[#f7f9fb] hover:text-[#173B56]'
                    }`}
                  >
                    ١. إعداد الصفحة
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editorStep === 'header'}
                    onClick={() => navigateToEditorStep('header')}
                    className={`h-10 px-2 sm:px-3 rounded-xl text-[11px] sm:text-sm font-bold transition-colors whitespace-nowrap truncate cursor-pointer ${
                      editorStep === 'header'
                        ? 'bg-[#173B56] text-white'
                        : 'text-slate-600 hover:bg-[#f7f9fb] hover:text-[#173B56]'
                    }`}
                  >
                    ٢. إعداد الترويسة
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editorStep === 'questions'}
                    onClick={() => navigateToEditorStep('questions')}
                    className={`h-10 px-2 sm:px-3 rounded-xl text-[11px] sm:text-sm font-bold transition-colors whitespace-nowrap truncate cursor-pointer ${
                      editorStep === 'questions'
                        ? 'bg-[#173B56] text-white'
                        : 'text-slate-600 hover:bg-[#f7f9fb] hover:text-[#173B56]'
                    }`}
                  >
                    ٣. إعداد الأسئلة
                  </button>
                </div>
              )}

              {editorFlow === 'auto' && (
                <div
                  ref={editorTabsRef}
                  role="tablist"
                  aria-label="خطوات إعداد الاختبار الآلي"
                  className="bg-white rounded-2xl border border-slate-200 shadow-[0_2px_8px_rgba(23,59,86,0.04)] p-1.5 grid grid-cols-2 sm:grid-cols-4 gap-1.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editorStep === 'page_setup'}
                    onClick={() => navigateToEditorStep('page_setup')}
                    className={`h-10 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap truncate cursor-pointer ${
                      editorStep === 'page_setup'
                        ? 'bg-[#173B56] text-white'
                        : 'text-slate-600 hover:bg-[#f7f9fb] hover:text-[#173B56]'
                    }`}
                  >
                    ١. إعداد الصفحة
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editorStep === 'header'}
                    onClick={() => navigateToEditorStep('header')}
                    className={`h-10 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap truncate cursor-pointer ${
                      editorStep === 'header'
                        ? 'bg-[#173B56] text-white'
                        : 'text-slate-600 hover:bg-[#f7f9fb] hover:text-[#173B56]'
                    }`}
                  >
                    ٢. إعداد الترويسة
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editorStep === 'auto_options'}
                    onClick={() => navigateToEditorStep('auto_options')}
                    className={`h-10 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap truncate cursor-pointer ${
                      editorStep === 'auto_options'
                        ? 'bg-[#173B56] text-white'
                        : 'text-slate-600 hover:bg-[#f7f9fb] hover:text-[#173B56]'
                    }`}
                  >
                    ٣. الإعداد الآلي
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editorStep === 'questions'}
                    onClick={() => navigateToEditorStep('questions')}
                    className={`h-10 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap truncate cursor-pointer ${
                      editorStep === 'questions'
                        ? 'bg-[#173B56] text-white'
                        : 'text-slate-600 hover:bg-[#f7f9fb] hover:text-[#173B56]'
                    }`}
                  >
                    ٤. تحرير الأسئلة
                  </button>
                </div>
              )}

              {editorStep === 'page_setup' && (
                <PageSetupEditor
                  exam={activeExam}
                  includeAnswerKey={showAnswerKey}
                  onUpdateHeader={handleUpdateHeader}
                  onChangeLanguage={handleChangeLanguage}
                  onChangeGender={handleChangeGender}
                  onToggleAnswerKey={setShowAnswerKey}
                  onChangePageOrientation={handleChangePageOrientation}
                  onChangePageBorderStyle={handleChangePageBorderStyle}
                  onChangePageFontFamily={handleChangePageFontFamily}
                  onChangePageFontSize={handleChangePageFontSize}
                  showFontSize={editorFlow !== 'auto'}
                  onChangeTemplateDesign={handleChangeTemplateDesign}
                  nextStepLabel="التالي: إعداد الترويسة"
                  onNextStep={() => navigateToEditorStep('header')}
                />
              )}

              {editorStep === 'header' && (
                <HeaderEditor
                  header={activeExam.header}
                  templateDesign={activeExam.templateDesign}
                  onUpdateHeader={handleUpdateHeader}
                  onUpdateTemplateDesign={handleChangeTemplateDesign}
                  onChangeSubject={handleChangeSubject}
                  onSaveSchoolPreset={handleSaveSchoolPreset}
                  onRestoreSchoolPreset={handleRestoreSchoolPreset}
                  hasSavedPreset={hasSavedPreset}
                  isPresetSynced={isPresetSynced}
                  nextStepLabel={
                    editorFlow === 'auto'
                      ? 'التالي: خيارات الاختبار الآلي'
                      : 'التالي: إعداد الأسئلة'
                  }
                  onNextStep={() =>
                    navigateToEditorStep(
                      editorFlow === 'auto' ? 'auto_options' : 'questions'
                    )
                  }
                />
              )}

              {editorFlow === 'auto' && (
                <div
                  key={autoSessionKey}
                  className={editorStep === 'auto_options' ? '' : 'hidden'}
                >
                  <AutoExamPanel
                    header={activeExam.header}
                    pageLayoutMode={pageLayoutMode}
                    includeAnswerKey={showAnswerKey}
                    onToggleAnswerKey={setShowAnswerKey}
                    formState={autoFormState}
                    onChangeFormState={setAutoFormState}
                    existingQuestionCount={activeExam.questions.length}
                    hasManualQuestions={hasManualQuestions}
                    onBackToHeader={() => navigateToEditorStep('header')}
                    onScrollToStepTop={() => {
                      if (editorStepRef.current === 'auto_options') {
                        requestRegionScroll('editor_tabs');
                      }
                    }}
                    onOpenPreviewOnly={() => navigateToView('preview')}
                    onPreviewGeneratedExam={handlePreviewGeneratedAutoQuestions}
                    onApplyQuestions={handleApplyAutoQuestions}
                  />
                </div>
              )}

              {editorStep === 'questions' && (
                <>
                  {showFloatingMathBar && (
                    <FloatingToolWindow
                      ariaLabel="شريط الرموز الرياضية العائم"
                      borderClassName="border-[#269B91]/45"
                      maxWidthClassName="max-w-[780px]"
                      dir={examLanguage === 'en' ? 'ltr' : 'rtl'}
                      position={floatingPanelPosition}
                      onPositionChange={setFloatingPanelPosition}
                      onResetPosition={() =>
                        setFloatingPanelPosition({ x: 0, y: 0 })
                      }
                    >
                      <MathSymbolBar
                        activeFieldLabel={
                          resolvedActiveMathTarget?.targetLabel ?? null
                        }
                        isEnglish={examLanguage === 'en'}
                        numeralSystem={sys}
                        onInsertSymbol={handleInsertFloatingMathSymbol}
                        onClose={() => setShowFloatingMathBar(false)}
                      />
                    </FloatingToolWindow>
                  )}

                  {showQuranPicker && (
                    <FloatingToolWindow
                      ariaLabel="نافذة إدراج الآيات القرآنية بالرسم العثماني"
                      borderClassName="border-[#173B56]/30"
                      maxWidthClassName="max-w-[740px]"
                      dir="rtl"
                      position={floatingPanelPosition}
                      onPositionChange={setFloatingPanelPosition}
                      onResetPosition={() =>
                        setFloatingPanelPosition({ x: 0, y: 0 })
                      }
                    >
                      <QuranVersePicker
                        activeFieldLabel={
                          resolvedActiveMathTarget?.targetLabel ?? null
                        }
                        hasQuestions={activeExam.questions.length > 0}
                        numeralSystem={sys}
                        onInsertVerse={(verse) => {
                          handleInsertFloatingMathSymbol({ insert: verse });
                          setShowQuranPicker(false);
                        }}
                        onCreateVerseQuestion={handleCreateQuranVerseQuestion}
                        onClose={() => setShowQuranPicker(false)}
                      />
                    </FloatingToolWindow>
                  )}

                  {showScienceSymbolBar && (
                    <FloatingToolWindow
                      ariaLabel="شريط الرموز العلمية العائم"
                      borderClassName="border-[#0D6E6E]/45"
                      maxWidthClassName="max-w-[780px]"
                      dir="rtl"
                      position={floatingPanelPosition}
                      onPositionChange={setFloatingPanelPosition}
                      onResetPosition={() =>
                        setFloatingPanelPosition({ x: 0, y: 0 })
                      }
                    >
                      <ScienceSymbolBar
                        activeFieldLabel={
                          resolvedActiveMathTarget?.targetLabel ?? null
                        }
                        numeralSystem={sys}
                        onInsertSymbol={handleInsertFloatingMathSymbol}
                        onClose={() => setShowScienceSymbolBar(false)}
                      />
                    </FloatingToolWindow>
                  )}

                  {showRuqaaTajweedBar && (
                    <FloatingToolWindow
                      ariaLabel="شريط خط الرقعة وعلامات التجويد العائم"
                      borderClassName="border-[#7A4E12]/45"
                      maxWidthClassName="max-w-[780px]"
                      dir="rtl"
                      position={floatingPanelPosition}
                      onPositionChange={setFloatingPanelPosition}
                      onResetPosition={() =>
                        setFloatingPanelPosition({ x: 0, y: 0 })
                      }
                    >
                      <RuqaaTajweedBar
                        activeFieldLabel={
                          resolvedActiveMathTarget?.targetLabel ?? null
                        }
                        hasQuestions={activeExam.questions.length > 0}
                        onInsertSymbol={handleInsertFloatingMathSymbol}
                        onClose={() => setShowRuqaaTajweedBar(false)}
                      />
                    </FloatingToolWindow>
                  )}

                  {/* Sticky Toolbars on Desktop / Scrollable on Mobile: 1. Fonts & Symbols, 2. Question Types */}
                  <div
                    ref={stickyToolbarsRef}
                    className="lg:sticky lg:z-20 lg:top-[72px] space-y-2.5"
                  >
                    {/* Section 1: Fonts & Symbols */}
                    <section
                      ref={symbolsSectionRef}
                      aria-label="خطوط ورموز"
                      className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200 shadow-[0_4px_12px_rgba(23,59,86,0.08)] overflow-hidden"
                    >
                      <button
                        type="button"
                        aria-expanded={isSymbolsBarOpen}
                        aria-label={
                          isSymbolsBarOpen
                            ? 'إخفاء خطوط ورموز'
                            : 'إظهار خطوط ورموز'
                        }
                        onClick={() => {
                          const nextOpen = !isSymbolsBarOpen;
                          setIsSymbolsBarOpen(nextOpen);
                          if (nextOpen) {
                            requestRegionScroll('symbols_bar');
                          }
                        }}
                        className={`w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-3 text-start hover:bg-[#f7f9fb]/80 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#269B91] ${
                          isSymbolsBarOpen ? 'border-b border-slate-100' : ''
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <h2 className="font-display text-sm font-bold text-[#173B56] whitespace-nowrap">
                            خطوط ورموز
                          </h2>
                          <span className="hidden sm:inline text-xs text-slate-500 truncate">
                            آيات قرآنية وخط الرقعة والتجويد والرموز التخصصية
                          </span>
                        </div>

                        {isSymbolsBarOpen ? (
                          <ChevronUp
                            className="w-4 h-4 text-[#269B91] shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronDown
                            className="w-4 h-4 text-[#269B91] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      {isSymbolsBarOpen && (
                        <div className="p-3 sm:p-3.5 flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <button
                            type="button"
                            aria-expanded={showQuranPicker}
                            aria-pressed={showQuranPicker}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setShowQuranPicker((prev) => !prev);
                              setShowFloatingMathBar(false);
                              setShowScienceSymbolBar(false);
                              setShowRuqaaTajweedBar(false);
                              setIsSymbolsBarOpen(false);
                            }}
                            title="اختيار سورة وآية وإدراجها بالرسم والتشكيل القرآني"
                            className={`inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-lg text-xs font-bold transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173B56] ${
                              showQuranPicker
                                ? 'bg-[#00253d] text-white ring-2 ring-[#173B56]/35'
                                : 'bg-[#173B56] hover:bg-[#00253d] text-white'
                            }`}
                          >
                            <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>آيات قرآنية</span>
                          </button>

                          <button
                            type="button"
                            aria-expanded={showRuqaaTajweedBar}
                            aria-pressed={showRuqaaTajweedBar}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setShowRuqaaTajweedBar((prev) => !prev);
                              setShowFloatingMathBar(false);
                              setShowScienceSymbolBar(false);
                              setShowQuranPicker(false);
                              setIsSymbolsBarOpen(false);
                            }}
                            title="إدراج نصوص بخط الرقعة وعلامات الوقف والتجويد القرآني"
                            className={`inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-lg text-xs font-bold transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173B56] ${
                              showRuqaaTajweedBar
                                ? 'bg-[#5E3B0C] text-white ring-2 ring-[#7A4E12]/35'
                                : 'bg-[#7A4E12] hover:bg-[#5E3B0C] text-white'
                            }`}
                          >
                            <Feather className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>الرقعة والتجويد</span>
                          </button>

                          <button
                            type="button"
                            aria-expanded={showFloatingMathBar}
                            aria-pressed={showFloatingMathBar}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setShowFloatingMathBar((prev) => !prev);
                              setShowScienceSymbolBar(false);
                              setShowQuranPicker(false);
                              setShowRuqaaTajweedBar(false);
                              setIsSymbolsBarOpen(false);
                            }}
                            title="فتح شريط الرموز الرياضية العائم أعلى الشاشة"
                            className={`inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-lg text-xs font-bold transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173B56] ${
                              showFloatingMathBar
                                ? 'bg-[#006a63] text-white ring-2 ring-[#269B91]/35'
                                : 'bg-[#269B91] hover:bg-[#006a63] text-white'
                            }`}
                          >
                            <Sigma className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>رموز رياضية</span>
                          </button>

                          <button
                            type="button"
                            aria-expanded={showScienceSymbolBar}
                            aria-pressed={showScienceSymbolBar}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setShowScienceSymbolBar((prev) => !prev);
                              setShowFloatingMathBar(false);
                              setShowQuranPicker(false);
                              setShowRuqaaTajweedBar(false);
                              setIsSymbolsBarOpen(false);
                            }}
                            title="فتح شريط الرموز العلمية للكيمياء والفيزياء والأحياء بالعربية"
                            className={`inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-lg text-xs font-bold transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173B56] ${
                              showScienceSymbolBar
                                ? 'bg-[#095252] text-white ring-2 ring-[#0D6E6E]/35'
                                : 'bg-[#0D6E6E] hover:bg-[#095252] text-white'
                            }`}
                          >
                            <FlaskConical className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>رموز علمية</span>
                          </button>
                        </div>
                      )}
                    </section>

                    {/* Section 2: Question Types */}
                    <section
                      ref={addQuestionSectionRef}
                      aria-label="إضافة سؤال جديد"
                      className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200 shadow-[0_4px_12px_rgba(23,59,86,0.08)] overflow-hidden"
                    >
                      <button
                        type="button"
                        aria-expanded={isAddQuestionBarOpen}
                        aria-label={
                          isAddQuestionBarOpen
                            ? 'إخفاء أنواع الأسئلة'
                            : 'إظهار أنواع الأسئلة'
                        }
                        onClick={() => {
                          const nextOpen = !isAddQuestionBarOpen;
                          setIsAddQuestionBarOpen(nextOpen);
                          if (nextOpen) {
                            requestRegionScroll('add_question_bar');
                          }
                        }}
                        className={`w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-3 text-start hover:bg-[#f7f9fb]/80 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#269B91] ${
                          isAddQuestionBarOpen ? 'border-b border-slate-100' : ''
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <h2 className="font-display text-sm font-bold text-[#173B56] whitespace-nowrap">
                            إضافة سؤال
                          </h2>
                          <span className="hidden sm:inline text-xs text-slate-500 truncate">
                            اختر نوع السؤال لإدراجه في الورقة
                          </span>
                        </div>

                        {isAddQuestionBarOpen ? (
                          <ChevronUp
                            className="w-4 h-4 text-[#269B91] shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronDown
                            className="w-4 h-4 text-[#269B91] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      {isAddQuestionBarOpen && (
                        <div className="p-3 sm:p-3.5 flex flex-wrap gap-2">
                          {QUESTION_TYPE_ACTIONS.map(({ type, label, icon: Icon }) => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => handleAddQuestion(type)}
                              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:bg-[#269B91] hover:border-[#269B91] hover:text-white text-xs font-bold text-[#173B56] transition-all duration-150 active:scale-[0.97] whitespace-nowrap cursor-pointer"
                            >
                              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>+ {label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>

                  {/* Questions List */}
                  {activeExam.questions.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
                      <p className="font-display text-base font-bold text-[#173B56]">
                        ورقة الأسئلة فارغة حالياً
                      </p>
                      <p className="text-xs text-slate-500">
                        اختر أحد أنواع الأسئلة أعلاه لبدء كتابة الاختبار.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {activeExam.questions.map((question, idx) => (
                        <QuestionCard
                          key={question.id}
                          question={question}
                          index={idx}
                          totalQuestions={activeExam.questions.length}
                          numeralSystem={sys}
                          examLanguage={examLanguage}
                          isHighlighted={highlightedQuestionId === question.id}
                          onChange={handleUpdateQuestion}
                          onMove={(dir) => handleMoveQuestion(idx, dir)}
                          onDuplicate={() => handleDuplicateQuestion(question)}
                          onDelete={() => handleDeleteQuestion(question.id)}
                          onActivate={() =>
                            activateQuestionInPreview(question.id, true)
                          }
                          onRegisterMathTarget={handleRegisterMathTarget}
                          onRegisterFallbackInserter={handleRegisterFallbackInserter}
                        />
                      ))}

                      {/* Mobile quick add question card right below the last question */}
                      <div
                        ref={bottomAddQuestionRef}
                        className="lg:hidden bg-white/95 rounded-2xl border border-dashed border-[#269B91]/50 shadow-[0_2px_10px_rgba(23,59,86,0.05)] overflow-hidden"
                      >
                        <button
                          type="button"
                          aria-expanded={isBottomAddQuestionOpen}
                          onClick={() => {
                            const nextOpen = !isBottomAddQuestionOpen;
                            setIsBottomAddQuestionOpen(nextOpen);
                            if (nextOpen) {
                              requestRegionScroll('bottom_add_question');
                            }
                          }}
                          className={`w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-2 text-sm font-bold text-[#173B56] hover:bg-[#269B91]/5 transition-colors cursor-pointer ${
                            isBottomAddQuestionOpen
                              ? 'border-b border-slate-100'
                              : ''
                          }`}
                        >
                          <span className="inline-flex items-center gap-2">
                            <PlusCircle
                              className="w-4 h-4 text-[#269B91] shrink-0"
                              aria-hidden="true"
                            />
                            <span>إضافة سؤال جديد</span>
                          </span>
                          {isBottomAddQuestionOpen ? (
                            <ChevronUp
                              className="w-4 h-4 text-[#269B91] shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronDown
                              className="w-4 h-4 text-[#269B91] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </button>

                        {isBottomAddQuestionOpen && (
                          <div className="p-3 flex flex-wrap gap-2">
                            {QUESTION_TYPE_ACTIONS.map(
                              ({ type, label, icon: Icon }) => (
                                <button
                                  key={`bottom-${type}`}
                                  type="button"
                                  onClick={() => handleAddQuestion(type)}
                                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:bg-[#269B91] hover:border-[#269B91] hover:text-white text-xs font-bold text-[#173B56] transition-all duration-150 active:scale-[0.97] whitespace-nowrap cursor-pointer"
                                >
                                  <Icon
                                    className="w-3.5 h-3.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>+ {label}</span>
                                </button>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Left Pane (RTL End on Desktop / Dedicated Full-Pane Tab on Mobile): Live A4 Paper Preview */}
            <div
              className={`lg:col-span-6 order-1 lg:order-2 min-w-0 lg:sticky lg:top-20 z-auto space-y-2 lg:space-y-3 ${
                mobileEditorPane === 'preview'
                  ? 'block'
                  : 'hidden print:block lg:block'
              }`}
            >
              <section
                aria-label="التحكم في معاينة الورقة"
                className="no-print bg-white rounded-xl border border-slate-200 shadow-[0_2px_8px_rgba(23,59,86,0.06)] px-3 py-2 lg:py-1.5 space-y-2 lg:space-y-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2 text-xs">
                    <span className="font-bold text-[#173B56] whitespace-nowrap">
                      معاينة الورقة
                    </span>
                    <span
                      aria-hidden="true"
                      className="hidden sm:inline lg:hidden text-slate-300"
                    >
                      ·
                    </span>
                    <span className="hidden sm:inline lg:hidden text-[11px] text-slate-500 truncate tabular-nums">
                      {mobilePinchScale > 1.05
                        ? `تكبير ${formatNumber(Math.round(mobilePinchScale * 100), sys)}٪`
                        : 'قرّب بإصبعيك للتكبير'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div
                      role="group"
                      aria-label="حجم عرض الورقة"
                      className="inline-flex items-center p-0.5 rounded-lg bg-[#f7f9fb] border border-slate-200"
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewZoomMode('fit')}
                        aria-pressed={previewZoomMode === 'fit'}
                        className={`h-7 px-2.5 sm:px-3 rounded-md text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          previewZoomMode === 'fit'
                            ? 'bg-[#173B56] text-white'
                            : 'text-slate-600 hover:text-[#173B56]'
                        }`}
                      >
                        ملاءمة العرض
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewZoomMode('actual')}
                        aria-pressed={previewZoomMode === 'actual'}
                        className={`h-7 px-2.5 sm:px-3 rounded-md text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                          previewZoomMode === 'actual'
                            ? 'bg-[#173B56] text-white'
                            : 'text-slate-600 hover:text-[#173B56]'
                        }`}
                      >
                        <span className="sm:hidden">١٠٠٪</span>
                        <span className="hidden sm:inline">الحجم الفعلي ١٠٠٪</span>
                      </button>
                    </div>

                    {mobilePinchScale > 1.05 && (
                      <button
                        type="button"
                        onClick={() => setPinchResetKey((k) => k + 1)}
                        className="lg:hidden inline-flex items-center gap-1 h-8 px-2 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:border-[#269B91] text-[11px] font-bold text-[#173B56] transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                      >
                        <RotateCcw className="w-3 h-3 text-[#269B91]" aria-hidden="true" />
                        <span className="hidden sm:inline">إعادة الضبط</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Mobile-only Save Draft & Print/Export Actions inside Preview Bar */}
                <div className="lg:hidden pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleSaveAsDraft}
                    className={`min-h-[44px] px-3 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                      draftSavedToast
                        ? 'bg-emerald-50 text-[#006a63] border border-[#269B91]/50'
                        : !isActiveExamSaved || isDraftDirty
                          ? 'border border-[#269B91]/40 bg-[#269B91]/10 hover:bg-[#269B91]/20 text-[#006a63]'
                          : 'border border-slate-200 bg-white hover:border-[#269B91] text-[#173B56]'
                    }`}
                  >
                    {draftSavedToast ? (
                      <>
                        <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>تم الحفظ كمسودة</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>حفظ كمسودة</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToView('preview')}
                    className="min-h-[44px] px-3 rounded-lg bg-gradient-to-r from-[#006a63] to-[#269B91] hover:from-[#005751] hover:to-[#1e847c] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all duration-150 whitespace-nowrap cursor-pointer shadow-sm active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91]"
                  >
                    <Printer className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
                    <span>طباعة وتصدير</span>
                  </button>
                </div>
              </section>

              <div className="print-only-container">
                <ExamPaperPreview
                  exam={activeExam}
                  showAnswerKey={showAnswerKey}
                  zoomMode={previewZoomMode}
                  scrollableTray
                  enablePinchZoom
                  pinchResetKey={pinchResetKey}
                  onPinchScaleChange={setMobilePinchScale}
                  activeQuestionId={activeQuestionId}
                  highlightedQuestionId={highlightedQuestionId}
                  scrollRequestKey={previewScrollKey}
                  onSelectQuestion={handleSelectPreviewQuestion}
                  onLayoutStatusChange={handlePreviewLayoutStatusChange}
                  onRequestCompressModal={() => setIsLongExamModalOpen(true)}
                />
              </div>
            </div>
          </div>

          {!isMobileKeyboardActive ? (
            <MobileEditorBottomNav
              activePane={mobileEditorPane}
              onSelectEditor={() => {
                setMobileEditorPane('editor');
                requestRegionScroll('editor_tabs');
              }}
              onSelectPreview={() => {
                setMobileEditorPane('preview');
                setShowFloatingMathBar(false);
                setShowScienceSymbolBar(false);
                setShowQuranPicker(false);
                setShowRuqaaTajweedBar(false);
                requestRegionScroll('top');
              }}
            />
          ) : (
            <MobileKeyboardAccessoryBar
              bottomOffset={keyboardBottomOffset}
              showSymbolTools={editorStep === 'questions'}
              activeTool={activeMobileSymbolTool}
              onToggleQuran={() => {
                setShowQuranPicker((prev) => !prev);
                setShowFloatingMathBar(false);
                setShowScienceSymbolBar(false);
                setShowRuqaaTajweedBar(false);
              }}
              onToggleRuqaa={() => {
                setShowRuqaaTajweedBar((prev) => !prev);
                setShowFloatingMathBar(false);
                setShowScienceSymbolBar(false);
                setShowQuranPicker(false);
              }}
              onToggleMath={() => {
                setShowFloatingMathBar((prev) => !prev);
                setShowScienceSymbolBar(false);
                setShowQuranPicker(false);
                setShowRuqaaTajweedBar(false);
              }}
              onToggleScience={() => {
                setShowScienceSymbolBar((prev) => !prev);
                setShowFloatingMathBar(false);
                setShowQuranPicker(false);
                setShowRuqaaTajweedBar(false);
              }}
              onDismissKeyboard={() => {
                const activeEl = document.activeElement;
                if (activeEl instanceof HTMLElement) {
                  activeEl.blur();
                }
              }}
            />
          )}
        </main>
      )}

      {/* VIEW 2: SAVED DRAFTS LIBRARY */}
      {activeView === 'saved' && (
        <>
          <div className="no-print flex-1">
            <SavedExamsView
              exams={savedExams}
              activeExamId={isActiveExamSaved ? activeExam.id : ''}
              onSelectExam={(id) => {
                const chosen = savedExams.find((e) => e.id === id);
                if (!chosen) return;
                setActiveExam(chosen);
                saveActiveExamId(chosen.id);
                setIsDraftDirty(false);
                setDraftSavedToast(false);
                setAutoFormState(createAutoFormStateFromMeta(chosen.autoExamMeta));
                setAutoSeededQuestionIds([]);
                setEditorFlow(chosen.autoExamMeta ? 'auto' : 'manual');
                setMobileEditorPane('editor');
                setEditorStep('questions');
                navigateToView('editor');
              }}
              onDuplicateExam={handleDuplicateSavedExam}
              onDeleteExam={handleDeleteSavedExam}
              onDeleteAllExams={handleDeleteAllSavedExams}
            />
          </div>
          {/* Keep print-ready sheet available if user prints from modal while in Saved view */}
          <div className="hidden print:block print-only-container">
            <ExamPaperPreview exam={activeExam} showAnswerKey={showAnswerKey} />
          </div>
        </>
      )}

      {/* VIEW 3: FULLSCREEN PRINT & EXPORT PREVIEW */}
      {activeView === 'preview' && (
        <main className="flex-1 max-w-[960px] w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
          <div className="no-print bg-white rounded-2xl border border-slate-200 px-5 py-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigateToView('editor')}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:border-[#173B56] text-xs font-bold text-[#173B56] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  <span>العودة للمحرر</span>
                </button>
                <div>
                  <h1 className="font-display text-lg font-bold text-[#173B56]">
                    معاينة الطباعة والتصدير النهائية
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {activeExam.header.schoolName} · {activeExam.header.subject} · مجموع الدرجات: {formatNumber(totalMarks, sys)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSaveAsDraft}
                  className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    draftSavedToast
                      ? 'bg-[#006a63] text-white'
                      : 'border border-slate-200 bg-white hover:border-[#269B91] text-[#173B56]'
                  }`}
                >
                  {draftSavedToast ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>تم الحفظ كمسودة</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 text-[#269B91]" aria-hidden="true" />
                      <span>حفظ كمسودة</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleQuickPdfExport}
                  disabled={quickPdfBusy}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#173B56] hover:bg-[#00253d] disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileDown className="w-4 h-4" aria-hidden="true" />
                  <span>{quickPdfBusy ? 'جاري الحفظ...' : 'تحميل PDF (.pdf)'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleQuickJpgExport}
                  disabled={quickJpgBusy}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-slate-200 bg-white hover:border-[#269B91] disabled:opacity-60 text-[#173B56] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ImageDown className="w-4 h-4 text-[#269B91]" aria-hidden="true" />
                  <span>{quickJpgBusy ? 'جاري الحفظ...' : 'حفظ صورة JPG'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleQuickDocxExport}
                  disabled={quickDocxBusy}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#269B91] hover:bg-[#006a63] disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>{quickDocxBusy ? 'جاري التحميل...' : 'تحميل Word (.docx)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:border-[#173B56] text-[#173B56] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  <span>طباعة</span>
                </button>
              </div>
            </div>

            {/* Print & Export Options Strip (Color Mode + Zoom Mode) */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-bold text-[#173B56]">
                  وضع ألوان الطباعة والتصدير:
                </span>
                <div
                  role="group"
                  aria-label="اختيار وضع ألوان الطباعة والتصدير"
                  className="inline-flex items-center p-0.5 rounded-lg bg-[#f7f9fb] border border-slate-200"
                >
                  <button
                    type="button"
                    aria-pressed={printColorMode === 'color'}
                    onClick={() => setPrintColorMode('color')}
                    className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      printColorMode === 'color'
                        ? 'bg-[#173B56] text-white'
                        : 'text-slate-600 hover:text-[#173B56]'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ملون</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={printColorMode === 'normal'}
                    onClick={() => setPrintColorMode('normal')}
                    className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      printColorMode === 'normal'
                        ? 'bg-[#173B56] text-white'
                        : 'text-slate-600 hover:text-[#173B56]'
                    }`}
                  >
                    <Contrast className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>عادي (أبيض وأسود)</span>
                  </button>
                </div>
              </div>

              <div
                role="group"
                aria-label="حجم عرض الورقة"
                className="inline-flex items-center p-0.5 rounded-lg bg-[#f7f9fb] border border-slate-200"
              >
                <button
                  type="button"
                  onClick={() => setPreviewZoomMode('fit')}
                  aria-pressed={previewZoomMode === 'fit'}
                  className={`h-8 px-3 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    previewZoomMode === 'fit'
                      ? 'bg-[#173B56] text-white'
                      : 'text-slate-600 hover:text-[#173B56]'
                  }`}
                >
                  ملاءمة العرض
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewZoomMode('actual')}
                  aria-pressed={previewZoomMode === 'actual'}
                  className={`h-8 px-3 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    previewZoomMode === 'actual'
                      ? 'bg-[#173B56] text-white'
                      : 'text-slate-600 hover:text-[#173B56]'
                  }`}
                >
                  الحجم الفعلي ١٠٠٪
                </button>
              </div>
            </div>
          </div>

          <div className="print-only-container pb-10">
            <ExamPaperPreview
              exam={activeExam}
              showAnswerKey={showAnswerKey}
              colorMode={printColorMode}
              zoomMode={previewZoomMode}
              onLayoutStatusChange={handlePreviewLayoutStatusChange}
              onRequestCompressModal={() => setIsLongExamModalOpen(true)}
            />
          </div>
        </main>
      )}

      <LongExamCompressModal
        open={isLongExamModalOpen}
        questionCount={activeExam.questions.length}
        estimatedPages={densityEstimate.estimatedPages}
        numeralSystem={sys}
        currentLayoutMode={pageLayoutMode}
        onCompressToSinglePage={() => {
          handleChangePageLayoutMode('single_page');
          setIsLongExamModalOpen(false);
        }}
        onKeepTwoPages={() => {
          promptedLongExamIdsRef.current.add(activeExam.id);
          if (activeExam.pageLayoutMode === 'single_page') {
            handleChangePageLayoutMode('two_pages');
          }
          setIsLongExamModalOpen(false);
        }}
      />

      <FloatingScrollButtons
        refreshTrigger={`${activeView}-${editorStep}-${mobileEditorPane}`}
        hasMobileBottomDock={activeView === 'editor'}
        hiddenOnMobile={isMobileKeyboardActive}
      />
    </div>
  );
}
