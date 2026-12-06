import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  FileUp,
  Loader2,
  Minus,
  PenLine,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { type DragEvent, useEffect, useRef, useState } from 'react';
import type {
  AutoAnswerKeyEntry,
  AutoExamMetadata,
  AutoGenerateExamResult,
  AutoQuestionSpec,
  ExamDifficulty,
  ExamHeaderConfig,
  ExamPageLayoutMode,
  ExamQuestion,
  PageSelectionMode,
  QuestionType,
} from '../types/exam';
import {
  calculateTotalMarks,
  createId,
  formatNumber,
  getExamLanguage,
  getQuestionTypeLabel,
} from '../utils/examLogic';
import {
  formatSelectedPagesPreview,
  resolveSelectedPages,
} from '../utils/pageSelection';
import { ensureElementInView } from '../utils/scrollHelpers';

export interface AutoExamFormState {
  selectedFile: File | null;
  pdfPageCount: number | null;
  previousReferenceFileName?: string;
  specs: AutoQuestionSpec[];
  difficulty: ExamDifficulty;
  pageMode: PageSelectionMode;
  pageFrom: string;
  pageTo: string;
  customPages: string;
  instructions: string;
  generatedResult: AutoGenerateExamResult | null;
}

export function createInitialAutoSpecs(): AutoQuestionSpec[] {
  return [
    { id: createId('spec'), type: 'fill_blank', itemCount: 5, marks: 10 },
    { id: createId('spec'), type: 'mcq', itemCount: 5, marks: 10 },
    { id: createId('spec'), type: 'true_false', itemCount: 5, marks: 10 },
  ];
}

export function createInitialAutoExamFormState(): AutoExamFormState {
  return {
    selectedFile: null,
    pdfPageCount: null,
    previousReferenceFileName: undefined,
    specs: createInitialAutoSpecs(),
    difficulty: 'progressive',
    pageMode: 'all',
    pageFrom: '1',
    pageTo: '',
    customPages: '',
    instructions: '',
    generatedResult: null,
  };
}

export function createAutoFormStateFromMeta(
  meta?: AutoExamMetadata
): AutoExamFormState {
  if (!meta) {
    return createInitialAutoExamFormState();
  }
  return {
    selectedFile: null,
    pdfPageCount: meta.pdfTotalPages ?? null,
    previousReferenceFileName: meta.referenceFileName,
    specs:
      Array.isArray(meta.specs) && meta.specs.length > 0
        ? meta.specs.map((s) => ({ ...s }))
        : createInitialAutoSpecs(),
    difficulty: meta.difficulty ?? 'progressive',
    pageMode: meta.pageMode ?? 'all',
    pageFrom: meta.pageFrom ?? '1',
    pageTo: meta.pageTo ?? '',
    customPages: meta.customPages ?? '',
    instructions: meta.instructions ?? '',
    generatedResult: null,
  };
}

interface AutoExamPanelProps {
  header: ExamHeaderConfig;
  pageLayoutMode?: ExamPageLayoutMode;
  includeAnswerKey: boolean;
  onToggleAnswerKey: (val: boolean) => void;
  formState: AutoExamFormState;
  onChangeFormState: (
    updater:
      | AutoExamFormState
      | ((prev: AutoExamFormState) => AutoExamFormState)
  ) => void;
  existingQuestionCount: number;
  hasManualQuestions?: boolean;
  onBackToHeader: () => void;
  onScrollToStepTop?: () => void;
  onOpenPreviewOnly?: () => void;
  onPreviewGeneratedExam?: (
    questions: ExamQuestion[],
    meta: AutoExamMetadata,
    enableAnswerKey: boolean
  ) => void;
  onApplyQuestions: (
    questions: ExamQuestion[],
    mode: 'replace' | 'append',
    enableAnswerKey: boolean,
    openPrintPreview?: boolean,
    meta?: AutoExamMetadata
  ) => void;
}

const DIFFICULTY_OPTIONS: { value: ExamDifficulty; label: string }[] = [
  { value: 'progressive', label: 'متدرج' },
  { value: 'easy', label: 'سهل' },
  { value: 'medium', label: 'متوسط' },
  { value: 'hard', label: 'صعب' },
];

const QUESTION_TYPE_OPTIONS: { value: QuestionType; label: string }[] = [
  { value: 'fill_blank', label: 'أكمل الفراغات' },
  { value: 'mcq', label: 'اختيار من متعدد' },
  { value: 'true_false', label: 'صح أو خطأ' },
  { value: 'matching', label: 'صل العمودين' },
  { value: 'comparison_table', label: 'جدول مقارنة' },
  { value: 'essay', label: 'أسئلة مقالية' },
];

const DEFAULT_ADDED_TYPE_SEQUENCE: QuestionType[] = [
  'essay',
  'matching',
  'comparison_table',
  'mcq',
  'fill_blank',
  'true_false',
];

const ACCEPTED_EXTENSIONS = new Set([
  '.pdf',
  '.docx',
  '.txt',
  '.md',
  '.csv',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
]);

const ACCEPTED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const ACCEPTED_DOC_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'text/csv',
]);

const MAX_FILE_BYTES = 15 * 1024 * 1024;

interface NumericDraftInputProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  integer?: boolean;
  disabled?: boolean;
  ariaLabel: string;
  className?: string;
  onCommit: (nextValue: number) => void;
}

function NumericDraftInput({
  value,
  min,
  max,
  step = 1,
  integer = true,
  disabled = false,
  ariaLabel,
  className = '',
  onCommit,
}: NumericDraftInputProps) {
  const [draft, setDraft] = useState(() => String(value));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(value));
    }
  }, [value, isFocused]);

  function clampValue(rawNum: number): number {
    const clamped = Math.max(min, Math.min(max, rawNum));
    return integer ? Math.floor(clamped) : Math.round(clamped * 10) / 10;
  }

  return (
    <input
      type="number"
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      value={draft}
      aria-label={ariaLabel}
      className={className}
      onFocus={() => setIsFocused(true)}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (!raw.trim()) return;
        const parsed = integer ? Number.parseInt(raw, 10) : Number.parseFloat(raw);
        if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
          onCommit(clampValue(parsed));
        }
      }}
      onBlur={() => {
        setIsFocused(false);
        const parsed = integer
          ? Number.parseInt(draft, 10)
          : Number.parseFloat(draft);
        if (!Number.isFinite(parsed)) {
          setDraft(String(value));
          return;
        }
        const finalValue = clampValue(parsed);
        onCommit(finalValue);
        setDraft(String(finalValue));
      }}
    />
  );
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} كيلوبايت`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} ميجابايت`;
}

export function AutoExamPanel({
  header,
  includeAnswerKey,
  onToggleAnswerKey,
  formState,
  onChangeFormState,
  existingQuestionCount,
  hasManualQuestions = false,
  onBackToHeader,
  onScrollToStepTop,
  onOpenPreviewOnly,
  onPreviewGeneratedExam,
  onApplyQuestions,
}: AutoExamPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fileLoadTokenRef = useRef(0);
  const requestSeqRef = useRef(0);
  const activeControllerRef = useRef<AbortController | null>(null);
  const userCancelledRef = useRef(false);
  const specRowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pendingFocusSpecIdRef = useRef<string | null>(null);

  const [isReadingPdfPages, setIsReadingPdfPages] = useState(false);
  const [pdfReadWarning, setPdfReadWarning] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cancelNotice, setCancelNotice] = useState<string | null>(null);
  const [resultsTab, setResultsTab] = useState<'questions' | 'answer_key'>(
    'questions'
  );

  const {
    selectedFile,
    pdfPageCount,
    previousReferenceFileName,
    specs,
    difficulty,
    pageMode,
    pageFrom,
    pageTo,
    customPages,
    instructions,
    generatedResult,
  } = formState;

  useEffect(() => {
    const specId = pendingFocusSpecIdRef.current;
    if (!specId) return;
    pendingFocusSpecIdRef.current = null;
    const rowEl = specRowRefs.current[specId];
    if (!rowEl) return;
    window.requestAnimationFrame(() => {
      const isDesktop = window.innerWidth >= 1024;
      ensureElementInView(rowEl, {
        topMargin: isDesktop ? 88 : 16,
        bottomMargin: isDesktop ? 24 : 96,
      });
    });
  }, [specs.length]);

  useEffect(() => {
    return () => {
      requestSeqRef.current += 1;
      userCancelledRef.current = true;
      activeControllerRef.current?.abort();
    };
  }, []);

  const examLanguage = getExamLanguage(header);
  const isEnglishExam = examLanguage === 'en';
  const sys = isEnglishExam ? 'western' : header.numeralSystem;
  const totalSpecItems = specs.reduce(
    (sum, s) => sum + (Number.isFinite(s.itemCount) ? s.itemCount : 0),
    0
  );
  const totalSpecMarks = specs.reduce(
    (sum, s) => sum + (Number.isFinite(s.marks) ? s.marks : 0),
    0
  );

  const selectedFileExt = selectedFile
    ? selectedFile.name
        .slice(Math.max(0, selectedFile.name.lastIndexOf('.')))
        .toLowerCase()
    : '';
  const selectedFileMime = selectedFile ? selectedFile.type.toLowerCase() : '';
  const isPdfSelected = Boolean(
    selectedFile &&
      (selectedFileExt === '.pdf' || selectedFileMime === 'application/pdf')
  );
  const isImageSelected = Boolean(
    selectedFile &&
      !isPdfSelected &&
      (ACCEPTED_IMAGE_MIME_TYPES.has(selectedFileMime) ||
        selectedFileExt === '.png' ||
        selectedFileExt === '.jpg' ||
        selectedFileExt === '.jpeg' ||
        selectedFileExt === '.webp')
  );

  const maxKnownPages = isPdfSelected
    ? pdfPageCount
    : isImageSelected
      ? 1
      : null;

  const pageSelectionPreview = resolveSelectedPages({
    mode: pageMode,
    fromPage: pageFrom,
    toPage: pageTo,
    customPages,
    maxPages: maxKnownPages,
  });

  function clearSelectedFile() {
    fileLoadTokenRef.current += 1;
    onChangeFormState((prev) => ({
      ...prev,
      selectedFile: null,
      pdfPageCount: null,
      pageMode: 'all',
      pageFrom: '1',
      pageTo: '',
      customPages: '',
    }));
    setIsReadingPdfPages(false);
    setPdfReadWarning(null);
    setErrorMessage(null);
  }

  async function inspectPdfPages(file: File, token: number) {
    setIsReadingPdfPages(true);
    setPdfReadWarning(null);
    try {
      const buffer = await file.arrayBuffer();
      const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
      if (fileLoadTokenRef.current !== token) return;
      const count = doc.getPageCount();
      if (count > 0) {
        onChangeFormState((prev) => {
          const parsedFrom = Number.parseInt(prev.pageFrom, 10);
          const nextFrom =
            !Number.isFinite(parsedFrom) || parsedFrom < 1 || parsedFrom > count
              ? '1'
              : prev.pageFrom;
          const parsedTo = Number.parseInt(prev.pageTo, 10);
          const nextTo =
            !prev.pageTo.trim() ||
            !Number.isFinite(parsedTo) ||
            parsedTo > count
              ? String(count)
              : prev.pageTo;
          return {
            ...prev,
            pdfPageCount: count,
            pageFrom: nextFrom,
            pageTo: nextTo,
          };
        });
      } else {
        onChangeFormState((prev) => ({
          ...prev,
          selectedFile: null,
          pdfPageCount: null,
        }));
        setErrorMessage('ملف PDF المرفق لا يحتوي على أي صفحات.');
      }
    } catch {
      if (fileLoadTokenRef.current !== token) return;
      onChangeFormState((prev) => ({ ...prev, pdfPageCount: null }));
      setPdfReadWarning(
        'تعذر حساب عدد صفحات PDF محلياً في المتصفح؛ يمكنك المتابعة بوضع «جميع الصفحات» أو التحقق من أن الملف غير محمي بكلمة مرور.'
      );
    } finally {
      if (fileLoadTokenRef.current === token) {
        setIsReadingPdfPages(false);
      }
    }
  }

  function validateAndAssignFile(file: File | null) {
    if (!file) return;
    setErrorMessage(null);
    setPdfReadWarning(null);
    const dotIndex = file.name.lastIndexOf('.');
    const ext = dotIndex >= 0 ? file.name.slice(dotIndex).toLowerCase() : '';
    const mime = (file.type || '').toLowerCase();

    if (ext === '.doc' || mime === 'application/msword') {
      setErrorMessage(
        'صيغة Word القديمة (.doc) غير مدعومة؛ يرجى حفظ الملف بصيغة (.docx) أو (PDF).'
      );
      return;
    }

    const hasAllowedExt = ACCEPTED_EXTENSIONS.has(ext);
    const hasAllowedMime =
      ACCEPTED_IMAGE_MIME_TYPES.has(mime) || ACCEPTED_DOC_MIME_TYPES.has(mime);

    if (!hasAllowedExt && !hasAllowedMime) {
      setErrorMessage(
        'صيغة الملف غير مدعومة. الصيغ المدعومة: PDF، Word (.docx)، نص (.txt)، أو صور (PNG, JPG, WEBP).'
      );
      return;
    }

    if (file.size <= 0) {
      setErrorMessage('الملف المرفق فارغ (٠ بايت). يرجى اختيار ملف صالح.');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setErrorMessage(
        'حجم الملف يتجاوز الحد الأقصى المسموح به (١٥ ميجابايت).'
      );
      return;
    }

    const isPdf = ext === '.pdf' || mime === 'application/pdf';
    const isImage =
      !isPdf &&
      (ACCEPTED_IMAGE_MIME_TYPES.has(mime) ||
        ext === '.png' ||
        ext === '.jpg' ||
        ext === '.jpeg' ||
        ext === '.webp');

    const token = fileLoadTokenRef.current + 1;
    fileLoadTokenRef.current = token;
    onChangeFormState((prev) => ({
      ...prev,
      selectedFile: file,
      pdfPageCount: null,
      previousReferenceFileName: undefined,
      ...(isImage
        ? {
            pageMode: 'all',
            pageFrom: '1',
            pageTo: '1',
            customPages: '',
          }
        : {}),
    }));
    setIsReadingPdfPages(false);

    if (isPdf) {
      void inspectPdfPages(file, token);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0] ?? null;
    validateAndAssignFile(dropped);
  }

  function updateSpec(id: string, patch: Partial<AutoQuestionSpec>) {
    onChangeFormState((prev) => ({
      ...prev,
      specs: prev.specs.map((row) =>
        row.id === id
          ? {
              ...row,
              ...patch,
              ...(patch.type === 'comparison_table' &&
              !row.comparisonColumnCount &&
              !patch.comparisonColumnCount
                ? { comparisonColumnCount: 2 }
                : {}),
            }
          : row
      ),
    }));
  }

  function setQuestionCount(nextCount: number) {
    const clamped = Math.max(1, Math.min(12, Math.floor(nextCount || 1)));
    onChangeFormState((prev) => {
      if (clamped === prev.specs.length) return prev;
      if (clamped < prev.specs.length) {
        return {
          ...prev,
          specs: prev.specs.slice(0, clamped),
        };
      }
      const nextSpecs = [...prev.specs];
      let lastCreatedSpecId: string | null = null;
      while (nextSpecs.length < clamped) {
        const addedType =
          DEFAULT_ADDED_TYPE_SEQUENCE[
            nextSpecs.length % DEFAULT_ADDED_TYPE_SEQUENCE.length
          ];
        const newSpecId = createId('spec');
        lastCreatedSpecId = newSpecId;
        nextSpecs.push({
          id: newSpecId,
          type: addedType,
          itemCount:
            addedType === 'comparison_table' || addedType === 'essay' ? 3 : 4,
          marks: 6,
          ...(addedType === 'comparison_table'
            ? { comparisonColumnCount: 2 }
            : {}),
        });
      }
      if (lastCreatedSpecId) {
        pendingFocusSpecIdRef.current = lastCreatedSpecId;
      }
      return {
        ...prev,
        specs: nextSpecs,
      };
    });
  }

  function addSpecRow() {
    if (specs.length >= 12) return;
    setQuestionCount(specs.length + 1);
  }

  function removeSpecRow(id: string) {
    if (specs.length <= 1) return;
    onChangeFormState((prev) => ({
      ...prev,
      specs: prev.specs.filter((row) => row.id !== id),
    }));
  }

  function buildMetaSnapshot(
    result: AutoGenerateExamResult
  ): AutoExamMetadata | undefined {
    if (!selectedFile) return undefined;
    return {
      referenceFileName: selectedFile.name,
      referenceFileSize: selectedFile.size,
      pdfTotalPages: isPdfSelected ? pdfPageCount : isImageSelected ? 1 : null,
      pageMode,
      pageFrom,
      pageTo,
      customPages,
      selectedPages: pageSelectionPreview.pages ?? null,
      difficulty,
      instructions: instructions.trim() || undefined,
      specs: specs.map((s) => ({ ...s })),
      sourceSummary: result.sourceSummary,
      warningMessage: result.warningMessage,
      status: result.status,
      blankSlotsCount: result.blankSlotsCount,
      answerKey: result.answerKey,
      generatedAt: new Date().toISOString(),
    };
  }

  function handleCancelGenerate() {
    if (!isGenerating) return;
    requestSeqRef.current += 1;
    userCancelledRef.current = true;
    activeControllerRef.current?.abort();
    activeControllerRef.current = null;
    setIsGenerating(false);
    setErrorMessage(null);
    setCancelNotice(
      'تم إلغاء عملية إنشاء الاختبار الآلي. يمكنك تعديل الإعدادات أو إعادة المحاولة.'
    );
  }

  async function handleGenerate() {
    if (!selectedFile) {
      setErrorMessage('يرجى اختيار أو إرفاق الملف المرجعي أولاً.');
      return;
    }

    for (let i = 0; i < specs.length; i += 1) {
      const s = specs[i];
      if (!Number.isFinite(s.itemCount) || s.itemCount < 1 || s.itemCount > 20) {
        setErrorMessage(
          `يرجى إدخال عدد فقرات صحيح (من ١ إلى ٢٠) في السؤال رقم ${formatNumber(i + 1, sys)}.`
        );
        return;
      }
      if (!Number.isFinite(s.marks) || s.marks <= 0) {
        setErrorMessage(
          `يرجى إدخال درجة أكبر من صفر في السؤال رقم ${formatNumber(i + 1, sys)}.`
        );
        return;
      }
    }

    if (pageSelectionPreview.error) {
      setErrorMessage(pageSelectionPreview.error);
      return;
    }

    setErrorMessage(null);
    setCancelNotice(null);
    setIsGenerating(true);
    userCancelledRef.current = false;

    const requestId = requestSeqRef.current + 1;
    requestSeqRef.current = requestId;
    const requestController = new AbortController();
    activeControllerRef.current = requestController;
    const requestTimeoutId = window.setTimeout(() => {
      requestController.abort();
    }, 195000);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('specs', JSON.stringify(specs));
      formData.append('studentGender', header.studentGender);
      formData.append('examLanguage', examLanguage);
      formData.append('numeralSystem', sys);
      formData.append('difficulty', difficulty);
      formData.append('country', header.country);
      formData.append('ministry', header.ministry);
      formData.append('directorate', header.directorate);
      formData.append('schoolName', header.schoolName);
      formData.append('examTitle', header.examTitle);
      formData.append('subject', header.subject);
      formData.append('grade', header.grade);
      formData.append('sectionLabel', header.sectionLabel);
      formData.append('modelLabel', header.modelLabel);
      formData.append('academicYear', header.academicYear);
      formData.append('instructionText', header.instructionText);
      formData.append('pageMode', pageMode);
      formData.append('pageFrom', pageFrom);
      formData.append('pageTo', pageTo);
      formData.append('customPages', customPages);
      formData.append('instructions', instructions.trim());

      const response = await fetch('/api/exams/generate', {
        method: 'POST',
        body: formData,
        signal: requestController.signal,
      });

      if (requestSeqRef.current !== requestId || userCancelledRef.current) {
        return;
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('application/json')) {
        throw new Error(
          response.ok
            ? 'تعذر الوصول إلى نقطة خدمة الذكاء الاصطناعي على الخادم. يرجى إعادة المحاولة.'
            : 'أعاد الخادم استجابة غير صالحة؛ يرجى المحاولة مرة أخرى.'
        );
      }

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        cancelled?: boolean;
        status?: 'success' | 'needs_clarification';
        questions?: ExamQuestion[];
        sourceSummary?: string;
        warningMessage?: string;
        totalQuestions?: number;
        totalMarks?: number;
        answerKey?: AutoAnswerKeyEntry[];
        blankSlotsCount?: number;
      };

      if (requestSeqRef.current !== requestId) {
        return;
      }

      if (response.status === 499 || payload.cancelled) {
        setCancelNotice(
          'تم إلغاء عملية إنشاء الاختبار الآلي. يمكنك تعديل الإعدادات أو إعادة المحاولة.'
        );
        return;
      }

      if (!response.ok) {
        const statusFallback =
          response.status === 413
            ? 'حجم الملف المرفق يتجاوز الحد المسموح به للرفع.'
            : response.status === 429
              ? 'تم تجاوز حد الطلبات مؤقتاً؛ يرجى الانتظار قليلاً ثم إعادة المحاولة.'
              : response.status === 504 || response.status === 408
                ? 'انتهت مهلة الخادم أثناء معالجة المرجع؛ يرجى تحديد عدد صفحات أقل والمحاولة مجدداً.'
                : response.status === 503
                  ? 'خدمة الذكاء الاصطناعي مشغولة مؤقتاً؛ يرجى المحاولة مرة أخرى بعد لحظات.'
                  : response.status === 502
                    ? 'تعذر استلام استجابة صالحة من خدمة التوليد؛ يرجى إعادة المحاولة.'
                    : 'تعذر إنشاء الاختبار من الخادم. يرجى المحاولة لاحقاً.';
        throw new Error(payload.error || statusFallback);
      }

      const questions = Array.isArray(payload.questions)
        ? payload.questions
        : [];
      const status =
        payload.status === 'needs_clarification'
          ? 'needs_clarification'
          : 'success';

      if (questions.length === 0 && !payload.warningMessage) {
        throw new Error('لم يرجع الخادم أسئلة صالحة من المرجع المرفق.');
      }

      const nextResult: AutoGenerateExamResult = {
        status,
        questions,
        sourceSummary: payload.sourceSummary,
        warningMessage: payload.warningMessage,
        totalQuestions: payload.totalQuestions ?? questions.length,
        totalMarks: payload.totalMarks ?? calculateTotalMarks(questions),
        answerKey: Array.isArray(payload.answerKey) ? payload.answerKey : undefined,
        blankSlotsCount:
          typeof payload.blankSlotsCount === 'number'
            ? payload.blankSlotsCount
            : undefined,
      };

      setResultsTab('questions');
      onChangeFormState((prev) => ({
        ...prev,
        generatedResult: nextResult,
      }));
      onScrollToStepTop?.();

      if (!hasManualQuestions && questions.length > 0 && onPreviewGeneratedExam) {
        const meta = buildMetaSnapshot(nextResult);
        if (meta) {
          onPreviewGeneratedExam(questions, meta, includeAnswerKey);
        }
      }
    } catch (err) {
      if (requestSeqRef.current !== requestId || userCancelledRef.current) {
        return;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        setErrorMessage(
          'استغرقت معالجة المرجع وقتاً أطول من المتوقع؛ يرجى تحديد نطاق صفحات أصغر أو تقليل عدد الأسئلة ثم إعادة المحاولة.'
        );
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'حدث خطأ أثناء الاتصال بالخادم لتوليد الاختبار.'
        );
      }
    } finally {
      window.clearTimeout(requestTimeoutId);
      if (activeControllerRef.current === requestController) {
        activeControllerRef.current = null;
      }
      if (requestSeqRef.current === requestId) {
        setIsGenerating(false);
      }
    }
  }

  function handleCommit(
    mode: 'replace' | 'append',
    openPrintPreview = false
  ) {
    if (!generatedResult || generatedResult.questions.length === 0) return;
    const meta = buildMetaSnapshot(generatedResult);
    onApplyQuestions(
      generatedResult.questions,
      mode,
      includeAnswerKey,
      openPrintPreview,
      meta
    );
    setErrorMessage(null);
    setCancelNotice(null);
  }

  const pageScopeSummaryText =
    pageMode === 'all'
      ? isPdfSelected && pdfPageCount !== null
        ? `جميع الصفحات (${formatNumber(pdfPageCount, sys)} صفحة)`
        : 'جميع صفحات المرجع'
      : pageSelectionPreview.pages
        ? `الصفحات ${formatSelectedPagesPreview(pageSelectionPreview.pages, sys)} (${formatNumber(pageSelectionPreview.pages.length, sys)} صفحة)`
        : 'غير محدد';

  return (
    <section
      aria-labelledby="auto-exam-panel-title"
      className="bg-white rounded-2xl border border-slate-200 shadow-[0_2px_8px_rgba(23,59,86,0.04)] overflow-hidden"
    >
      {/* Panel Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FileUp className="w-5 h-5 text-[#269B91]" aria-hidden="true" />
            <h2
              id="auto-exam-panel-title"
              className="font-display text-base font-bold text-[#173B56]"
            >
              {generatedResult
                ? 'مراجعة الأسئلة المولدة من المرجع'
                : 'خيارات إعداد الاختبار الآلي'}
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {header.schoolName || 'لم تُحدد المدرسة'} · {header.subject || 'المادة'} ·{' '}
            {header.grade || '—'} ·{' '}
            {isEnglishExam ? 'أسئلة باللغة الإنجليزية' : 'أسئلة باللغة العربية'}
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToHeader}
          disabled={isGenerating}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#173B56] text-xs font-bold text-[#173B56] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span>تعديل الترويسة</span>
        </button>
      </div>

      {/* Inline Content */}
      <div className="p-5 space-y-6">
        {!generatedResult ? (
          <>
            {/* Section 1: Reference File Upload */}
            <section aria-label="رفع الملف المرجعي" className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-sm font-bold text-[#173B56]">
                  ١. الملف المرجعي للمادة
                </label>
                <span className="text-xs text-slate-500">
                  PDF · Word (.docx) · نص (.txt) · صور (PNG / JPG / WEBP)
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,.md,.csv,.png,.jpg,.jpeg,.webp"
                onChange={(e) => {
                  validateAndAssignFile(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
                className="hidden"
              />

              {!selectedFile ? (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
                    isDragging
                      ? 'border-[#269B91] bg-[#269B91]/5'
                      : 'border-slate-300 bg-[#f7f9fb] hover:border-[#269B91]'
                  }`}
                >
                  <UploadCloud
                    className="w-8 h-8 text-[#269B91] mx-auto mb-2"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-bold text-[#173B56]">
                    اضغط لاختيار ملف المرجع أو اسحبه وأفلته هنا
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    الحد الأقصى لحجم الملف ١٥ ميجابايت
                  </p>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-[#269B91]/40 bg-[#269B91]/5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <FileCheck2
                        className="w-5 h-5 text-[#006a63]"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#173B56] truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {formatFileSize(selectedFile.size)}
                        {isPdfSelected &&
                          isReadingPdfPages &&
                          ' · جاري قراءة الصفحات...'}
                        {isPdfSelected &&
                          !isReadingPdfPages &&
                          pdfPageCount !== null &&
                          ` · ${formatNumber(pdfPageCount, sys)} صفحة`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isGenerating}
                      className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#173B56] text-xs font-bold text-[#173B56] transition-colors cursor-pointer"
                    >
                      تغيير الملف
                    </button>
                    <button
                      type="button"
                      onClick={clearSelectedFile}
                      disabled={isGenerating}
                      aria-label="إزالة الملف المرجعي"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#ba1a1a] text-xs font-bold text-[#ba1a1a] transition-colors cursor-pointer"
                    >
                      إزالة
                    </button>
                  </div>
                </div>
              )}

              {!selectedFile && previousReferenceFileName && (
                <p className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                  تم إعداد هذا الاختبار سابقاً من المرجع:{' '}
                  <span className="font-bold text-[#173B56]">
                    {previousReferenceFileName}
                  </span>
                  . يمكنك إرفاق ملف مرجعي فقط إذا رغبت في إعادة توليد الأسئلة.
                </p>
              )}

              {pdfReadWarning && !errorMessage && (
                <p
                  role="status"
                  className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900"
                >
                  {pdfReadWarning}
                </p>
              )}
            </section>

            {/* Section 2: Question Specs Builder */}
            <section
              aria-label="تحديد الأسئلة والفقرات والدرجات"
              className="space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <h3 className="text-sm font-bold text-[#173B56]">
                    ٢. تحديد عدد الأسئلة والفقرات والدرجات
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5 tabular-nums">
                    <span>الأسئلة: {formatNumber(specs.length, sys)}</span>
                    <span aria-hidden="true">·</span>
                    <span>الفقرات: {formatNumber(totalSpecItems, sys)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-bold text-[#006a63]">
                      المجموع: {formatNumber(totalSpecMarks, sys)} درجة
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Direct Main Question Count Stepper */}
                  <div
                    role="group"
                    aria-label="عدد الأسئلة الرئيسية"
                    className="inline-flex items-center h-9 rounded-lg border border-slate-200 bg-[#f7f9fb] overflow-hidden"
                  >
                    <span className="px-2.5 text-[11px] font-bold text-[#173B56] whitespace-nowrap">
                      عدد الأسئلة
                    </span>
                    <button
                      type="button"
                      disabled={isGenerating || specs.length <= 1}
                      onClick={() => setQuestionCount(specs.length - 1)}
                      aria-label="إنقاص عدد الأسئلة الرئيسية"
                      className="w-7 h-full flex items-center justify-center border-s border-slate-200 bg-white text-slate-600 hover:text-[#173B56] hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <NumericDraftInput
                      min={1}
                      max={12}
                      step={1}
                      integer
                      disabled={isGenerating}
                      value={specs.length}
                      onCommit={setQuestionCount}
                      ariaLabel="قيمة عدد الأسئلة الرئيسية"
                      className="w-10 h-full bg-white text-center text-xs font-bold text-[#173B56] tabular-nums border-s border-slate-200 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isGenerating || specs.length >= 12}
                      onClick={() => setQuestionCount(specs.length + 1)}
                      aria-label="زيادة عدد الأسئلة الرئيسية"
                      className="w-7 h-full flex items-center justify-center border-s border-slate-200 bg-white text-slate-600 hover:text-[#269B91] hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={addSpecRow}
                    disabled={isGenerating || specs.length >= 12}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#269B91] text-xs font-bold text-[#173B56] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus
                      className="w-3.5 h-3.5 text-[#269B91]"
                      aria-hidden="true"
                    />
                    <span>إضافة سؤال</span>
                  </button>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-3 py-2 bg-[#f7f9fb] border-b border-slate-200 text-xs font-bold text-[#173B56]">
                  <div className="col-span-1 text-center">س</div>
                  <div className="col-span-5">نوع السؤال</div>
                  <div className="col-span-2 text-center">الفقرات</div>
                  <div className="col-span-3 text-center">الدرجة</div>
                  <div className="col-span-1 text-center" aria-hidden="true" />
                </div>

                <div className="divide-y divide-slate-100">
                  {specs.map((row, idx) => (
                    <div
                      key={row.id}
                      ref={(el) => {
                        specRowRefs.current[row.id] = el;
                      }}
                      className="grid grid-cols-12 gap-2 items-center px-3 py-2.5 bg-white"
                    >
                      <div className="col-span-2 sm:col-span-1 text-center text-xs font-bold text-[#173B56] tabular-nums">
                        س{formatNumber(idx + 1, sys)}
                      </div>

                      <div className="col-span-8 sm:col-span-5 space-y-1.5">
                        <select
                          value={row.type}
                          disabled={isGenerating}
                          onChange={(e) =>
                            updateSpec(row.id, {
                              type: e.target.value as QuestionType,
                            })
                          }
                          aria-label={`نوع السؤال ${idx + 1}`}
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#191c1e] focus:outline-none focus:border-[#269B91]"
                        >
                          {QUESTION_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>

                        {row.type === 'comparison_table' && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
                            <span className="font-bold text-[#173B56] shrink-0">
                              أعمدة المقارنة:
                            </span>
                            <div className="inline-grid grid-cols-3 gap-1 p-0.5 rounded-md bg-slate-100">
                              {[2, 3, 4].map((colCount) => {
                                const active =
                                  (row.comparisonColumnCount ?? 2) === colCount;
                                return (
                                  <button
                                    key={colCount}
                                    type="button"
                                    disabled={isGenerating}
                                    onClick={() =>
                                      updateSpec(row.id, {
                                        comparisonColumnCount: colCount,
                                      })
                                    }
                                    className={`h-6 px-2 rounded text-[11px] font-bold tabular-nums cursor-pointer ${
                                      active
                                        ? 'bg-white text-[#173B56] shadow-xs'
                                        : 'text-slate-500 hover:text-[#173B56]'
                                    }`}
                                  >
                                    {formatNumber(colCount, sys)}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Delete on mobile stays on top row */}
                      <div className="col-span-2 sm:hidden flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeSpecRow(row.id)}
                          disabled={isGenerating || specs.length <= 1}
                          aria-label={`حذف السؤال ${idx + 1}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#ba1a1a] hover:bg-red-50 disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="col-span-6 sm:col-span-2">
                        <span className="sm:hidden block text-[10px] font-bold text-slate-500 mb-1">
                          عدد الفقرات
                        </span>
                        <div
                          role="group"
                          aria-label={`عدد فقرات السؤال ${idx + 1}`}
                          className="inline-flex w-full h-9 items-center rounded-lg border border-slate-200 bg-white overflow-hidden"
                        >
                          <NumericDraftInput
                            min={1}
                            max={20}
                            step={1}
                            integer
                            disabled={isGenerating}
                            value={row.itemCount}
                            onCommit={(nextItemCount) =>
                              updateSpec(row.id, { itemCount: nextItemCount })
                            }
                            ariaLabel={`قيمة فقرات السؤال ${idx + 1}`}
                            className="flex-1 min-w-0 w-full h-full px-1 text-center text-xs sm:text-sm font-bold text-[#173B56] tabular-nums focus:outline-none"
                          />
                          <div className="w-6 sm:w-7 h-full flex flex-col border-s border-slate-200 divide-y divide-slate-100 shrink-0">
                            <button
                              type="button"
                              disabled={isGenerating || row.itemCount >= 20}
                              onClick={() =>
                                updateSpec(row.id, {
                                  itemCount: Math.min(20, row.itemCount + 1),
                                })
                              }
                              aria-label={`زيادة فقرات السؤال ${idx + 1}`}
                              className="flex-1 w-full flex items-center justify-center text-slate-500 hover:bg-[#f7f9fb] hover:text-[#269B91] disabled:opacity-30 disabled:pointer-events-none transition-all duration-150 active:scale-90 cursor-pointer"
                            >
                              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={isGenerating || row.itemCount <= 1}
                              onClick={() =>
                                updateSpec(row.id, {
                                  itemCount: Math.max(1, row.itemCount - 1),
                                })
                              }
                              aria-label={`إنقاص فقرات السؤال ${idx + 1}`}
                              className="flex-1 w-full flex items-center justify-center text-slate-500 hover:bg-[#f7f9fb] hover:text-[#173B56] disabled:opacity-30 disabled:pointer-events-none transition-all duration-150 active:scale-90 cursor-pointer"
                            >
                              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="col-span-6 sm:col-span-3">
                        <span className="sm:hidden block text-[10px] font-bold text-slate-500 mb-1">
                          الدرجة
                        </span>
                        <div
                          role="group"
                          aria-label={`درجة السؤال ${idx + 1}`}
                          className="inline-flex w-full h-9 items-center rounded-lg border border-slate-200 bg-white overflow-hidden"
                        >
                          <NumericDraftInput
                            min={0.5}
                            max={100}
                            step={0.5}
                            integer={false}
                            disabled={isGenerating}
                            value={row.marks}
                            onCommit={(nextMarks) =>
                              updateSpec(row.id, { marks: nextMarks })
                            }
                            ariaLabel={`قيمة درجة السؤال ${idx + 1}`}
                            className="flex-1 min-w-0 w-full h-full px-1 text-center text-xs sm:text-sm font-bold text-[#173B56] tabular-nums focus:outline-none"
                          />
                          <div className="w-6 sm:w-7 h-full flex flex-col border-s border-slate-200 divide-y divide-slate-100 shrink-0">
                            <button
                              type="button"
                              disabled={isGenerating || row.marks >= 100}
                              onClick={() =>
                                updateSpec(row.id, {
                                  marks: Math.min(
                                    100,
                                    Math.round((row.marks + 0.5) * 10) / 10
                                  ),
                                })
                              }
                              aria-label={`زيادة درجة السؤال ${idx + 1}`}
                              className="flex-1 w-full flex items-center justify-center text-slate-500 hover:bg-[#f7f9fb] hover:text-[#269B91] disabled:opacity-30 disabled:pointer-events-none transition-all duration-150 active:scale-90 cursor-pointer"
                            >
                              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={isGenerating || row.marks <= 0.5}
                              onClick={() =>
                                updateSpec(row.id, {
                                  marks: Math.max(
                                    0.5,
                                    Math.round((row.marks - 0.5) * 10) / 10
                                  ),
                                })
                              }
                              aria-label={`إنقاص درجة السؤال ${idx + 1}`}
                              className="flex-1 w-full flex items-center justify-center text-slate-500 hover:bg-[#f7f9fb] hover:text-[#173B56] disabled:opacity-30 disabled:pointer-events-none transition-all duration-150 active:scale-90 cursor-pointer"
                            >
                              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="hidden sm:flex sm:col-span-1 justify-center">
                        <button
                          type="button"
                          onClick={() => removeSpecRow(row.id)}
                          disabled={isGenerating || specs.length <= 1}
                          aria-label={`حذف السؤال ${idx + 1}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#ba1a1a] hover:bg-red-50 disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Difficulty Level Selector */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs font-bold text-[#173B56]">
                  مستوى الصعوبة
                </span>
                <div
                  role="group"
                  aria-label="مستوى صعوبة الاختبار"
                  className="inline-grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#f7f9fb] border border-slate-200"
                >
                  {DIFFICULTY_OPTIONS.map((opt) => {
                    const active = difficulty === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        disabled={isGenerating}
                        onClick={() =>
                          onChangeFormState((prev) => ({
                            ...prev,
                            difficulty: opt.value,
                          }))
                        }
                        className={`h-8 px-3 rounded-lg text-xs font-bold transition-all duration-150 active:scale-[0.97] whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-white text-[#173B56] shadow-sm border border-slate-200'
                            : 'text-slate-600 hover:text-[#173B56]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Section 3: Source Pages Selection & Brief Content Note */}
            <section
              aria-label="تحديد الصفحات التي ينشأ منها الاختبار"
              className="space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#173B56]">
                  ٣. تحديد الصفحات التي ينشأ منها الاختبار
                </h3>
                <div className="text-xs text-slate-500 tabular-nums">
                  {isPdfSelected && pdfPageCount !== null ? (
                    <span>
                      إجمالي PDF: {formatNumber(pdfPageCount, sys)} صفحة
                      <span aria-hidden="true"> · </span>
                      {pageMode === 'all' ? (
                        <span className="font-bold text-[#006a63]">
                          جميع الصفحات
                        </span>
                      ) : pageSelectionPreview.pages ? (
                        <span className="font-bold text-[#006a63]">
                          المحدد:{' '}
                          {formatNumber(pageSelectionPreview.pages.length, sys)}{' '}
                          صفحة
                        </span>
                      ) : (
                        <span>حدد الصفحات المطلوبة</span>
                      )}
                    </span>
                  ) : isImageSelected ? (
                    <span>صورة واحدة (صفحة ١)</span>
                  ) : selectedFile ? (
                    <span>توجيه حسب ترقيم الصفحات في المستند</span>
                  ) : (
                    <span>يدعم اقتصاص PDF فعلياً</span>
                  )}
                </div>
              </div>

              {/* Page Selection Mode Switch */}
              <div
                role="tablist"
                aria-label="نمط تحديد الصفحات"
                className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f7f9fb] border border-slate-200"
              >
                {(
                  [
                    { id: 'all', label: 'جميع الصفحات' },
                    { id: 'range', label: 'نطاق (من - إلى)' },
                    { id: 'custom', label: 'صفحات متفرقة' },
                  ] as const
                ).map((tab) => {
                  const active = pageMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      disabled={isGenerating}
                      onClick={() => {
                        onChangeFormState((prev) => ({
                          ...prev,
                          pageMode: tab.id,
                        }));
                        setErrorMessage(null);
                      }}
                      className={`h-9 px-2 rounded-lg text-xs font-bold transition-all duration-150 active:scale-[0.97] whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white text-[#173B56] shadow-sm border border-slate-200'
                          : 'text-slate-600 hover:text-[#173B56]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {pageMode === 'all' && (
                <p className="px-3.5 py-2.5 rounded-xl bg-[#f7f9fb] border border-slate-200 text-xs text-slate-600 tabular-nums">
                  {isPdfSelected && pdfPageCount !== null
                    ? `سيتم توليد الأسئلة من كامل صفحات الملف (${formatNumber(pdfPageCount, sys)} صفحة).`
                    : 'سيتم توليد الأسئلة من كامل محتوى المرجع المرفق.'}
                </p>
              )}

              {pageMode === 'range' && (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="auto-exam-page-from"
                        className="block text-xs font-bold text-[#173B56]"
                      >
                        من صفحة
                      </label>
                      <input
                        id="auto-exam-page-from"
                        type="number"
                        min={1}
                        max={maxKnownPages ?? undefined}
                        disabled={isGenerating}
                        value={pageFrom}
                        onChange={(e) => {
                          onChangeFormState((prev) => ({
                            ...prev,
                            pageFrom: e.target.value,
                          }));
                          setErrorMessage(null);
                        }}
                        className="w-full h-9 px-3 rounded-xl border border-slate-200 text-center text-sm font-bold text-[#173B56] tabular-nums focus:outline-none focus:border-[#269B91]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="auto-exam-page-to"
                        className="block text-xs font-bold text-[#173B56]"
                      >
                        إلى صفحة
                      </label>
                      <input
                        id="auto-exam-page-to"
                        type="number"
                        min={1}
                        max={maxKnownPages ?? undefined}
                        disabled={isGenerating}
                        value={pageTo}
                        onChange={(e) => {
                          onChangeFormState((prev) => ({
                            ...prev,
                            pageTo: e.target.value,
                          }));
                          setErrorMessage(null);
                        }}
                        placeholder={
                          pdfPageCount ? String(pdfPageCount) : 'مثال: 10'
                        }
                        className="w-full h-9 px-3 rounded-xl border border-slate-200 text-center text-sm font-bold text-[#173B56] tabular-nums focus:outline-none focus:border-[#269B91]"
                      />
                    </div>
                  </div>

                  {pageSelectionPreview.error ? (
                    <p className="text-xs font-bold text-[#ba1a1a] tabular-nums">
                      {pageSelectionPreview.error}
                    </p>
                  ) : pageSelectionPreview.pages ? (
                    <p className="text-xs text-[#006a63] font-bold tabular-nums">
                      المحدد: الصفحات{' '}
                      {formatSelectedPagesPreview(
                        pageSelectionPreview.pages,
                        sys
                      )}{' '}
                      ({formatNumber(pageSelectionPreview.pages.length, sys)}{' '}
                      صفحة)
                    </p>
                  ) : null}
                </div>
              )}

              {pageMode === 'custom' && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="auto-exam-custom-pages"
                    className="block text-xs font-bold text-[#173B56]"
                  >
                    أرقام الصفحات أو النطاقات المختلطة
                  </label>
                  <input
                    id="auto-exam-custom-pages"
                    type="text"
                    disabled={isGenerating}
                    value={customPages}
                    onChange={(e) => {
                      onChangeFormState((prev) => ({
                        ...prev,
                        customPages: e.target.value,
                      }));
                      setErrorMessage(null);
                    }}
                    placeholder="مثال: 2, 5, 8-12 أو ٢، ٥، ٨-١٢"
                    className="w-full h-9 px-3.5 rounded-xl border border-slate-200 text-xs font-bold text-[#173B56] tabular-nums focus:outline-none focus:border-[#269B91]"
                  />
                  {customPages.trim() && pageSelectionPreview.error ? (
                    <p className="text-xs font-bold text-[#ba1a1a] tabular-nums">
                      {pageSelectionPreview.error}
                    </p>
                  ) : pageSelectionPreview.pages ? (
                    <p className="text-xs text-[#006a63] font-bold tabular-nums">
                      الصفحات المعتمدة (
                      {formatNumber(pageSelectionPreview.pages.length, sys)}):{' '}
                      {formatSelectedPagesPreview(
                        pageSelectionPreview.pages,
                        sys
                      )}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500">
                      افصل بين الصفحات بفاصلة، واستخدم الشرطة (-) للنطاقات المتتابعة.
                    </p>
                  )}
                </div>
              )}

              {/* Brief Content Note */}
              <div className="pt-1 space-y-1">
                <label
                  htmlFor="auto-exam-instructions"
                  className="block text-xs font-bold text-[#173B56]"
                >
                  ملاحظة مختصرة للمحتوى (اختياري)
                </label>
                <input
                  id="auto-exam-instructions"
                  type="text"
                  disabled={isGenerating}
                  value={instructions}
                  onChange={(e) =>
                    onChangeFormState((prev) => ({
                      ...prev,
                      instructions: e.target.value,
                    }))
                  }
                  placeholder="مثال: ركّز على المفاهيم الأساسية، واجعل الأسئلة متدرجة في الصعوبة..."
                  className="w-full h-9 px-3.5 rounded-xl border border-slate-200 text-xs text-[#191c1e] focus:outline-none focus:border-[#269B91]"
                />
              </div>
            </section>
          </>
        ) : (
          /* Generated Result Summary, Warnings, Answer Key Table & Unified Export */
          <div className="space-y-4">
            {/* Selected Auto-Setup Recap Strip */}
            {selectedFile && (
              <div className="px-3.5 py-2.5 rounded-xl bg-[#f7f9fb] border border-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
                <span className="font-bold text-[#173B56]">
                  المرجع: {selectedFile.name}
                </span>
                <span aria-hidden="true">·</span>
                <span>{pageScopeSummaryText}</span>
                <span aria-hidden="true">·</span>
                <span>
                  الصعوبة:{' '}
                  {DIFFICULTY_OPTIONS.find((d) => d.value === difficulty)?.label}
                </span>
              </div>
            )}

            {generatedResult.status === 'needs_clarification' ||
            (generatedResult.blankSlotsCount ?? 0) > 0 ||
            generatedResult.warningMessage ? (
              <div
                role="status"
                className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3"
              >
                <AlertTriangle
                  className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-amber-950">
                    تم تجهيز{' '}
                    {formatNumber(generatedResult.questions.length, sys)}{' '}
                    أسئلة رئيسية (مع تنبيه نقص محتوى أو فقرات فارغة)
                  </p>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    {generatedResult.warningMessage ||
                      'تم ترك بعض الفقرات فارغة لعدم كفاية المحتوى في الصفحات المحددة، ويمكنك تعديلها وإكمالها مباشرة في المحرر.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-amber-800 tabular-nums pt-0.5">
                    <span>
                      مجموع الدرجات:{' '}
                      {formatNumber(
                        calculateTotalMarks(generatedResult.questions),
                        sys
                      )}{' '}
                      درجة
                    </span>
                    {(generatedResult.blankSlotsCount ?? 0) > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          فقرات فارغة للتعبئة:{' '}
                          {formatNumber(
                            generatedResult.blankSlotsCount ?? 0,
                            sys
                          )}
                        </span>
                      </>
                    )}
                    {generatedResult.sourceSummary && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{generatedResult.sourceSummary}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                <CheckCircle2
                  className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-emerald-900">
                    تم توليد الاختبار ونموذج الإجابة بنجاح
                  </p>
                  <p className="text-xs text-emerald-800 tabular-nums">
                    {formatNumber(generatedResult.questions.length, sys)} أسئلة
                    رئيسية ·{' '}
                    {formatNumber(
                      calculateTotalMarks(generatedResult.questions),
                      sys
                    )}{' '}
                    درجة
                    {generatedResult.sourceSummary
                      ? ` · ${generatedResult.sourceSummary}`
                      : ''}
                  </p>
                </div>
              </div>
            )}

            {generatedResult.questions.length > 0 && (
              <>
                {/* View Switcher: Questions Summary vs Answer Key & Source Pages Table */}
                <div
                  role="tablist"
                  aria-label="عرض نتائج التوليد"
                  className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f7f9fb] border border-slate-200"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={resultsTab === 'questions'}
                    onClick={() => setResultsTab('questions')}
                    className={`h-9 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      resultsTab === 'questions'
                        ? 'bg-white text-[#173B56] shadow-sm border border-slate-200'
                        : 'text-slate-600 hover:text-[#173B56]'
                    }`}
                  >
                    ملخص الأسئلة (
                    {formatNumber(generatedResult.questions.length, sys)})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={resultsTab === 'answer_key'}
                    onClick={() => setResultsTab('answer_key')}
                    className={`h-9 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      resultsTab === 'answer_key'
                        ? 'bg-white text-[#173B56] shadow-sm border border-slate-200'
                        : 'text-slate-600 hover:text-[#173B56]'
                    }`}
                  >
                    جدول الإجابات النموذجية والصفحات
                  </button>
                </div>

                {resultsTab === 'questions' ? (
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {generatedResult.questions.map((q, idx) => {
                      const subCount =
                        q.type === 'matching' || q.type === 'text_image_matching'
                          ? q.matchingPairs?.length ?? 0
                          : q.type === 'comparison_table'
                            ? q.comparisonRows?.length ?? 0
                            : q.items.length;

                      const blankCountInQ =
                        q.type === 'matching' || q.type === 'text_image_matching'
                          ? (q.matchingPairs ?? []).filter(
                              (p) => !p.columnA.trim() && !p.columnB.trim()
                            ).length
                          : q.type === 'comparison_table'
                            ? (q.comparisonRows ?? []).filter(
                                (r) =>
                                  !r.criterion.trim() &&
                                  r.values.every((v) => !v.trim())
                              ).length
                            : q.items.filter((it) => !it.text.trim()).length;

                      const firstNonBlankSample =
                        q.type === 'matching' || q.type === 'text_image_matching'
                          ? (() => {
                              const p = q.matchingPairs?.find((x) =>
                                x.columnA.trim()
                              );
                              return p ? `${p.columnA} ← ${p.columnB}` : '';
                            })()
                          : q.type === 'comparison_table'
                            ? (() => {
                                const r = q.comparisonRows?.find((x) =>
                                  x.criterion.trim()
                                );
                                return r
                                  ? `${r.criterion}: ${(q.comparisonColumns ?? []).join(' / ')}`
                                  : '';
                              })()
                            : q.items.find((it) => it.text.trim())?.text ?? '';

                      const pageSet = new Set<number>();
                      if (
                        q.type === 'matching' ||
                        q.type === 'text_image_matching'
                      ) {
                        q.matchingPairs?.forEach((p) => {
                          if (p.sourcePage) pageSet.add(p.sourcePage);
                        });
                      } else if (q.type === 'comparison_table') {
                        q.comparisonRows?.forEach((r) => {
                          if (r.sourcePage) pageSet.add(r.sourcePage);
                        });
                      } else {
                        q.items.forEach((it) => {
                          if (it.sourcePage) pageSet.add(it.sourcePage);
                        });
                      }
                      const sourcePages = Array.from(pageSet).sort(
                        (a, b) => a - b
                      );

                      return (
                        <div key={q.id} className="p-3.5 bg-white space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              dir={isEnglishExam ? 'ltr' : 'rtl'}
                              className="text-xs font-bold text-[#173B56] tabular-nums"
                            >
                              {isEnglishExam ? 'Q' : 'س'}
                              {formatNumber(
                                idx + 1,
                                isEnglishExam ? 'western' : sys
                              )}
                              : {q.promptTitle}
                            </span>
                            <span className="text-xs font-bold text-[#006a63] tabular-nums">
                              {getQuestionTypeLabel(q.type)} ·{' '}
                              {formatNumber(subCount, sys)} فقرات
                              {blankCountInQ > 0 &&
                                ` (${formatNumber(blankCountInQ, sys)} فارغة)`}{' '}
                              · {formatNumber(q.marks, sys)} درجات
                              {sourcePages.length > 0 &&
                                ` · ص ${formatSelectedPagesPreview(sourcePages, sys)}`}
                            </span>
                          </div>
                          {firstNonBlankSample ? (
                            <p
                              dir={isEnglishExam ? 'ltr' : 'rtl'}
                              className="text-xs text-slate-500 truncate"
                            >
                              {isEnglishExam
                                ? `Sample: ${firstNonBlankSample}`
                                : `نموذج: ${firstNonBlankSample}`}
                            </p>
                          ) : (
                            <p className="text-xs text-amber-800">
                              جميع فقرات هذا السؤال فارغة للتعبئة اليدوية في المحرر.
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden max-h-72 overflow-y-auto bg-white">
                    <table className="w-full text-xs border-collapse">
                      <thead className="bg-[#f7f9fb] border-b border-slate-200 sticky top-0 text-[#173B56]">
                        <tr>
                          <th className="py-2 px-2.5 text-start font-bold whitespace-nowrap">
                            الفقرة
                          </th>
                          <th className="py-2 px-2.5 text-start font-bold whitespace-nowrap">
                            النوع
                          </th>
                          <th className="py-2 px-2.5 text-start font-bold">
                            الإجابة النموذجية
                          </th>
                          <th className="py-2 px-2.5 text-center font-bold whitespace-nowrap">
                            الدرجة
                          </th>
                          <th className="py-2 px-2.5 text-center font-bold whitespace-nowrap">
                            الصفحة
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(generatedResult.answerKey ?? []).map((entry, eIdx) => (
                          <tr
                            key={`${entry.questionNumber}-${entry.subNumber}-${eIdx}`}
                            className="hover:bg-slate-50/70"
                          >
                            <td className="py-2 px-2.5 font-bold text-[#173B56] tabular-nums whitespace-nowrap">
                              س{formatNumber(entry.questionNumber, sys)}/
                              {formatNumber(entry.subNumber, sys)}
                            </td>
                            <td className="py-2 px-2.5 text-slate-600 whitespace-nowrap">
                              {getQuestionTypeLabel(entry.questionType)}
                            </td>
                            <td
                              dir={isEnglishExam ? 'ltr' : 'rtl'}
                              className={`py-2 px-2.5 max-w-[260px] truncate ${
                                entry.isBlankSlot
                                  ? 'text-amber-800 font-medium'
                                  : 'text-[#191c1e]'
                              }`}
                              title={entry.answerText}
                            >
                              {entry.answerText}
                            </td>
                            <td className="py-2 px-2.5 text-center text-slate-700 tabular-nums whitespace-nowrap">
                              {formatNumber(entry.marks, sys)}
                            </td>
                            <td className="py-2 px-2.5 text-center text-[#006a63] font-bold tabular-nums whitespace-nowrap">
                              {entry.sourcePage
                                ? `ص ${formatNumber(entry.sourcePage, sys)}`
                                : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {hasManualQuestions && existingQuestionCount > 0 && (
                  <div
                    role="status"
                    className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900"
                  >
                    يحتوي الاختبار الحالي على أسئلة أو تعديلات محفوظة ({formatNumber(existingQuestionCount, sys)} أسئلة). اختر بالأسفل «إضافة إلى الاختبار الحالي» أو «استبدال أسئلة الاختبار الحالي»، ولن يتم استبدال تعديلاتك تلقائياً.
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#f7f9fb] border border-slate-200">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeAnswerKey}
                      onChange={(e) => onToggleAnswerKey(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#269B91]"
                    />
                    <span className="text-xs font-bold text-[#173B56]">
                      إظهار نموذج الإجابة في المعاينة والتصدير
                    </span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      if (
                        hasManualQuestions &&
                        existingQuestionCount > 0 &&
                        onOpenPreviewOnly
                      ) {
                        onOpenPreviewOnly();
                        return;
                      }
                      handleCommit('replace', true);
                    }}
                    className="inline-flex items-center gap-2 h-10 px-4 sm:px-5 rounded-lg bg-gradient-to-r from-[#006a63] to-[#269B91] hover:from-[#005751] hover:to-[#1e847c] text-white text-xs sm:text-sm font-bold transition-all duration-150 whitespace-nowrap cursor-pointer shadow-md hover:shadow-lg active:scale-[0.98] ring-2 ring-[#269B91]/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91]"
                  >
                    <Printer
                      className="w-4 h-4 text-white shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {hasManualQuestions && existingQuestionCount > 0
                        ? 'معاينة الاختبار الحالي وطباعته'
                        : 'عرض في صفحة المعاينة والطباعة'}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {cancelNotice && !errorMessage && (
          <div
            role="status"
            className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-[#173B56]"
          >
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5 text-[#269B91]"
              aria-hidden="true"
            />
            <span>{cancelNotice}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-[#ba1a1a]"
          >
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="px-5 py-4 border-t border-slate-100 bg-[#f7f9fb] flex flex-wrap items-center justify-between gap-3">
        {!generatedResult ? (
          <>
            <button
              type="button"
              onClick={onBackToHeader}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-slate-200 bg-white hover:border-[#173B56] text-xs font-bold text-[#173B56] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
              <span>السابق: إعداد الترويسة</span>
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {isGenerating && (
                <button
                  type="button"
                  onClick={handleCancelGenerate}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-xs font-bold text-[#ba1a1a] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  <span>إلغاء الإنشاء</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating || !selectedFile || isReadingPdfPages}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#173B56] hover:bg-[#00253d] disabled:opacity-55 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                {isGenerating ? (
                  <>
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>جاري قراءة المرجع وتوليد الاختبار...</span>
                  </>
                ) : (
                  <>
                    <FileUp className="w-4 h-4" aria-hidden="true" />
                    <span>إنشاء الاختبار بالذكاء الاصطناعي</span>
                  </>
                )}
              </button>
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                onChangeFormState((prev) => ({
                  ...prev,
                  generatedResult: null,
                }));
                setErrorMessage(null);
                setCancelNotice(null);
                onScrollToStepTop?.();
              }}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-slate-200 bg-white hover:border-[#173B56] text-xs font-bold text-[#173B56] transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
              <span>العودة لتعديل التوزيع والصفحات</span>
            </button>

            {generatedResult.questions.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5">
                {hasManualQuestions && existingQuestionCount > 0 && (
                  <button
                    type="button"
                    onClick={() => handleCommit('append', false)}
                    className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#269B91] hover:bg-[#006a63] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>إضافة إلى الاختبار الحالي</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleCommit('replace', false)}
                  className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl bg-[#173B56] hover:bg-[#00253d] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {hasManualQuestions && existingQuestionCount > 0 ? (
                    <>
                      <RefreshCw className="w-4 h-4" aria-hidden="true" />
                      <span>استبدال أسئلة الاختبار الحالي</span>
                    </>
                  ) : (
                    <>
                      <PenLine className="w-4 h-4" aria-hidden="true" />
                      <span>تحرير الأسئلة يدوياً</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
