import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  FileUp,
  Loader2,
  Palette,
  PenLine,
  RefreshCw,
  ScanSearch,
  UploadCloud,
  X,
} from 'lucide-react';
import { type DragEvent, useEffect, useRef, useState } from 'react';
import type {
  ApplyReadyTemplateOptions,
  TemplateInspectionResult,
} from '../types/exam';
import { getExamFontOption } from '../utils/examFonts';
import {
  createId,
  formatNumber,
  getQuestionTypeLabel,
} from '../utils/examLogic';
import { ensureElementInView } from '../utils/scrollHelpers';
import {
  createDefaultTemplateDesign,
  HEADER_LAYOUT_VARIANT_LABELS,
  LAYOUT_STRUCTURE_LABELS,
  MARGIN_SCALE_LABELS,
  MCQ_CHOICES_LAYOUT_LABELS,
  PROMPT_HEADER_STYLE_LABELS,
  QUESTION_CONTAINER_STYLE_LABELS,
  QUESTION_NUMBER_STYLE_LABELS,
} from '../utils/templateDesign';
import { extractTemplateVisualMedia } from '../utils/templateMediaExtractor';

const ACCEPTED_TEMPLATE_EXTENSIONS = new Set([
  '.pdf',
  '.docx',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
]);

const ACCEPTED_TEMPLATE_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

const INSPECTION_TIMEOUT_MS = 120_000;
const MAX_TEMPLATE_FILE_BYTES = 15 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} كيلوبايت`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} ميجابايت`;
}

function getFileExtension(fileName: string): string {
  const dotIdx = fileName.lastIndexOf('.');
  if (dotIdx < 0) return '';
  return fileName.slice(dotIdx).toLowerCase();
}

function isSupportedTemplateFile(file: File): boolean {
  const ext = getFileExtension(file.name);
  if (ACCEPTED_TEMPLATE_EXTENSIONS.has(ext)) {
    return true;
  }
  const mime = (file.type || '').toLowerCase();
  if (!ext && (mime.startsWith('image/') || ACCEPTED_TEMPLATE_MIME_TYPES.has(mime))) {
    return true;
  }
  return ACCEPTED_TEMPLATE_MIME_TYPES.has(mime);
}

const BORDER_LABELS: Record<string, string> = {
  double: 'إطار مزدوج',
  single: 'إطار متصل',
  thick: 'إطار عريض',
  none: 'بدون إطار',
};

const HEADER_FIELD_LABELS: Array<{
  key: keyof TemplateInspectionResult['detectedHeader'];
  label: string;
}> = [
  { key: 'country', label: 'الدولة' },
  { key: 'ministry', label: 'الوزارة' },
  { key: 'directorate', label: 'المديرية' },
  { key: 'schoolName', label: 'المدرسة' },
  { key: 'examTitle', label: 'عنوان الاختبار' },
  { key: 'subject', label: 'المادة' },
  { key: 'grade', label: 'الصف' },
  { key: 'sectionLabel', label: 'الشعبة' },
  { key: 'modelLabel', label: 'النموذج' },
  { key: 'academicYear', label: 'العام الدراسي' },
  { key: 'instructionText', label: 'التوجيه العام' },
];

interface ReadyTemplateImporterProps {
  existingQuestionCount: number;
  onApplyTemplate: (options: ApplyReadyTemplateOptions) => void;
  onJumpToHeader?: () => void;
  onJumpToQuestions?: () => void;
  embeddedInModal?: boolean;
}

export function ReadyTemplateImporter({
  existingQuestionCount,
  onApplyTemplate,
  onJumpToHeader,
  onJumpToQuestions,
  embeddedInModal = false,
}: ReadyTemplateImporterProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const reviewCardRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const userCancelledRef = useRef(false);

  const [isDragging, setIsDragging] = useState(false);
  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectingFileName, setInspectingFileName] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [inspection, setInspection] = useState<TemplateInspectionResult | null>(
    null
  );

  const [applyHeader, setApplyHeader] = useState(true);
  const [applyPageSetup, setApplyPageSetup] = useState(true);
  const [applyDesign, setApplyDesign] = useState(true);
  const [applyEmblemAndWatermark, setApplyEmblemAndWatermark] = useState(true);
  const [applyQuestions, setApplyQuestions] = useState(true);
  const [questionsMode, setQuestionsMode] = useState<'replace' | 'append'>(
    'replace'
  );
  const [appliedBanner, setAppliedBanner] = useState<{
    appliedHeader: boolean;
    appliedPageSetup: boolean;
    appliedDesign: boolean;
    appliedEmblemAndWatermark: boolean;
    appliedQuestionsCount: number;
    questionsMode: 'replace' | 'append';
  } | null>(null);

  useEffect(() => {
    return () => {
      userCancelledRef.current = true;
      abortControllerRef.current?.abort();
    };
  }, []);

  async function inspectFile(file: File) {
    const ext = getFileExtension(file.name);
    if (ext === '.doc') {
      setErrorMessage(
        'صيغة Word القديمة (.doc) غير مدعومة مباشرة؛ يرجى حفظ الملف بصيغة (.docx) أو (PDF) وإعادة المحاولة.'
      );
      return;
    }
    if (!isSupportedTemplateFile(file)) {
      setErrorMessage(
        'صيغة الملف غير مدعومة. الصيغ المدعومة هي: PDF، Word (.docx)، أو صور (JPG, PNG, WEBP).'
      );
      return;
    }
    if (file.size === 0) {
      setErrorMessage('الملف المحدد فارغ (0 بايت). يرجى اختيار ملف صالح.');
      return;
    }
    if (file.size > MAX_TEMPLATE_FILE_BYTES) {
      setErrorMessage('حجم الملف يتجاوز الحد الأقصى المسموح (١٥ ميجابايت).');
      return;
    }

    userCancelledRef.current = true;
    abortControllerRef.current?.abort();
    userCancelledRef.current = false;

    const controller = new AbortController();
    abortControllerRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, INSPECTION_TIMEOUT_MS);

    setErrorMessage(null);
    setAppliedBanner(null);
    setInspection(null);
    setIsInspecting(true);
    setInspectingFileName(file.name || 'ملف القالب');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/templates/inspect', {
        method: 'POST',
        body: formData,
        credentials: 'same-origin',
        signal: controller.signal,
      });

      if (userCancelledRef.current) {
        return;
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('application/json')) {
        throw new Error(
          response.ok
            ? 'تعذر الوصول إلى خدمة فحص القوالب على الخادم (قد يكون الخادم قيد التحديث أو تم فتح نسخة معاينة قديمة). يرجى تحديث الصفحة والمحاولة مجدداً.'
            : `أعاد الخادم استجابة غير صالحة (رمز ${response.status})؛ يرجى تحديث الصفحة والمحاولة مرة أخرى.`
        );
      }

      const payload = (await response.json().catch(() => null)) as
        | (Partial<TemplateInspectionResult> & {
            error?: string;
            cancelled?: boolean;
          })
        | null;

      if (response.status === 499 || payload?.cancelled) {
        return;
      }

      if (!response.ok) {
        const statusFallback =
          response.status === 413
            ? 'حجم الملف المرفق يتجاوز الحد المسموح به للرفع.'
            : response.status === 504 || response.status === 408
              ? 'انتهت مهلة الخادم أثناء معالجة القالب؛ يرجى المحاولة بملف أصغر أو أوضح.'
              : response.status === 503
                ? 'خدمة الفحص الذكي مشغولة مؤقتاً؛ يرجى المحاولة مرة أخرى بعد لحظات.'
                : response.status === 502
                  ? 'تعذر استلام استجابة صالحة من خدمة الفحص؛ يرجى إعادة المحاولة.'
                  : 'تعذر فحص القالب المرفق. يرجى التأكد من وضوح الملف وإعادة المحاولة.';
        throw new Error(payload?.error || statusFallback);
      }

      if (
        !payload ||
        !payload.detectedHeader ||
        !payload.detectedPageSetup ||
        !Array.isArray(payload.questions)
      ) {
        throw new Error(
          'أعاد الخادم بيانات غير مكتملة أثناء فحص القالب؛ يرجى إعادة المحاولة.'
        );
      }

      const serverResult = payload as TemplateInspectionResult;
      const normalizedDesign = createDefaultTemplateDesign(
        serverResult.detectedDesign
      );

      let finalEmblemUrl = serverResult.extractedEmblemUrl;
      let finalEmblemAspectRatio = serverResult.extractedEmblemAspectRatio;
      let finalSecondaryEmblemUrl =
        serverResult.extractedSecondaryEmblemUrl ??
        normalizedDesign.headerLayout.secondaryEmblemUrl;
      let finalSecondaryEmblemAspectRatio =
        serverResult.extractedSecondaryEmblemAspectRatio ??
        normalizedDesign.headerLayout.secondaryEmblemAspectRatio;
      let finalWatermarkUrl =
        serverResult.extractedWatermarkUrl ??
        normalizedDesign.branding.watermarkUrl;

      const questionJobsToRun = (serverResult.questionMediaJobs ?? []).filter(
        (job) => {
          const targetQ = serverResult.questions[job.questionIndex];
          return (
            targetQ &&
            targetQ.type === 'image_question' &&
            (!targetQ.images || targetQ.images.length === 0)
          );
        }
      );

      if (
        (!finalEmblemUrl && serverResult.emblemCropBox) ||
        (!finalSecondaryEmblemUrl && serverResult.secondaryEmblemCropBox) ||
        (!finalWatermarkUrl && serverResult.watermarkCropBox) ||
        questionJobsToRun.length > 0
      ) {
        const cropped = await extractTemplateVisualMedia(file, {
          emblemCropBox: !finalEmblemUrl ? serverResult.emblemCropBox : null,
          secondaryEmblemCropBox: !finalSecondaryEmblemUrl
            ? serverResult.secondaryEmblemCropBox
            : null,
          watermarkCropBox: !finalWatermarkUrl
            ? serverResult.watermarkCropBox
            : null,
          questionMediaJobs: questionJobsToRun,
        });
        if (!finalEmblemUrl && cropped.emblemUrl) {
          finalEmblemUrl = cropped.emblemUrl;
          finalEmblemAspectRatio = cropped.emblemAspectRatio;
        }
        if (!finalSecondaryEmblemUrl && cropped.secondaryEmblemUrl) {
          finalSecondaryEmblemUrl = cropped.secondaryEmblemUrl;
          finalSecondaryEmblemAspectRatio = cropped.secondaryEmblemAspectRatio;
        }
        if (!finalWatermarkUrl && cropped.watermarkUrl) {
          finalWatermarkUrl = cropped.watermarkUrl;
          normalizedDesign.branding.watermarkType = 'image';
          normalizedDesign.branding.watermarkUrl = cropped.watermarkUrl;
        }
        if (cropped.questionImages && cropped.questionImages.length > 0) {
          cropped.questionImages.forEach((imgEntry) => {
            const targetQ = serverResult.questions[imgEntry.questionIndex];
            if (!targetQ || targetQ.type !== 'image_question') return;
            targetQ.images = [
              {
                id: createId('img'),
                dataUrl: imgEntry.dataUrl,
                sizePercent: targetQ.imageSizePercent ?? 55,
                aspectRatio: imgEntry.aspectRatio,
              },
            ];
          });
        }
      }

      if (userCancelledRef.current) {
        return;
      }

      if (finalSecondaryEmblemUrl) {
        normalizedDesign.headerLayout.secondaryEmblemUrl =
          finalSecondaryEmblemUrl;
        normalizedDesign.headerLayout.secondaryEmblemAspectRatio =
          finalSecondaryEmblemAspectRatio;
      }

      if (finalWatermarkUrl) {
        normalizedDesign.branding.watermarkType = 'image';
        normalizedDesign.branding.watermarkUrl = finalWatermarkUrl;
      }

      const enrichedInspection: TemplateInspectionResult = {
        ...serverResult,
        detectedDesign: normalizedDesign,
        extractedEmblemUrl: finalEmblemUrl,
        extractedEmblemAspectRatio: finalEmblemAspectRatio,
        extractedSecondaryEmblemUrl: finalSecondaryEmblemUrl,
        extractedSecondaryEmblemAspectRatio: finalSecondaryEmblemAspectRatio,
        extractedWatermarkUrl: finalWatermarkUrl,
      };

      const hasMediaOrWatermark = Boolean(
        finalEmblemUrl ||
          finalSecondaryEmblemUrl ||
          finalWatermarkUrl ||
          (normalizedDesign.branding.watermarkType === 'text' &&
            normalizedDesign.branding.watermarkText?.trim())
      );

      setInspection(enrichedInspection);
      setApplyHeader(enrichedInspection.headerFieldsCount > 0);
      setApplyPageSetup(true);
      setApplyDesign(true);
      setApplyEmblemAndWatermark(hasMediaOrWatermark);
      setApplyQuestions(enrichedInspection.questions.length > 0);
      setQuestionsMode('replace');

      window.requestAnimationFrame(() => {
        ensureElementInView(reviewCardRef.current);
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (timedOut) {
          setErrorMessage(
            'انتهت مهلة فحص القالب المحددة (دقيقتان)؛ يرجى المحاولة بملف أصغر أو التأكد من استقرار الاتصال.'
          );
        } else if (!userCancelledRef.current) {
          setErrorMessage(
            'تم قطع الاتصال أثناء فحص القالب؛ يرجى إعادة المحاولة.'
          );
        }
        return;
      }
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'حدث خطأ غير متوقع أثناء فحص القالب.'
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsInspecting(false);
    }
  }

  function handleCancelInspection() {
    userCancelledRef.current = true;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsInspecting(false);
    setInspectingFileName('');
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void inspectFile(file);
    }
  }

  function handleApplySelected() {
    if (!inspection) return;
    const canHeader = applyHeader && inspection.headerFieldsCount > 0;
    const canQuestions = applyQuestions && inspection.questions.length > 0;
    const hasExtractedMedia = Boolean(
      inspection.extractedEmblemUrl ||
        inspection.extractedSecondaryEmblemUrl ||
        inspection.extractedWatermarkUrl ||
        (inspection.detectedDesign.branding.watermarkType === 'text' &&
          inspection.detectedDesign.branding.watermarkText?.trim())
    );
    const canMedia = applyEmblemAndWatermark && hasExtractedMedia;
    if (!canHeader && !applyPageSetup && !applyDesign && !canMedia && !canQuestions) {
      return;
    }

    onApplyTemplate({
      inspection,
      applyHeader: canHeader,
      applyPageSetup,
      applyDesign,
      applyEmblemAndWatermark: canMedia,
      applyQuestions: canQuestions,
      questionsMode,
    });

    setAppliedBanner({
      appliedHeader: canHeader,
      appliedPageSetup: applyPageSetup,
      appliedDesign: applyDesign,
      appliedEmblemAndWatermark: canMedia,
      appliedQuestionsCount: canQuestions ? inspection.questions.length : 0,
      questionsMode,
    });
    setInspection(null);
  }

  const detectedHeaderEntries = inspection
    ? HEADER_FIELD_LABELS.filter(({ key }) =>
        Boolean(inspection.detectedHeader[key]?.trim())
      )
    : [];

  const detectedFont = inspection
    ? getExamFontOption(inspection.detectedPageSetup.pageFontFamily)
    : null;

  const hasExtractedBranding = Boolean(
    inspection &&
      (inspection.extractedEmblemUrl ||
        inspection.extractedSecondaryEmblemUrl ||
        inspection.extractedWatermarkUrl ||
        (inspection.detectedDesign.branding.watermarkType === 'text' &&
          inspection.detectedDesign.branding.watermarkText?.trim()))
  );

  const canSubmitApply =
    Boolean(inspection) &&
    ((applyHeader && (inspection?.headerFieldsCount ?? 0) > 0) ||
      applyPageSetup ||
      applyDesign ||
      (applyEmblemAndWatermark && hasExtractedBranding) ||
      (applyQuestions && (inspection?.questions.length ?? 0) > 0));

  return (
    <div className={embeddedInModal ? 'space-y-3' : 'pt-4 border-t border-slate-100 space-y-3'}>
      <div
        className={
          embeddedInModal
            ? 'space-y-3.5'
            : 'p-4 rounded-xl bg-[#f7f9fb] border border-slate-200 space-y-3.5'
        }
      >
        {!embeddedInModal && (
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <ScanSearch
                  className="w-4 h-4 text-[#269B91] shrink-0"
                  aria-hidden="true"
                />
                <h3 className="font-display text-sm font-bold text-[#173B56]">
                  إضافة قالب جاهز (فحص واستيراد ملف)
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                ارفع نموذج اختبار جاهزاً بصيغة PDF أو Word (.docx) أو صورة (JPG /
                PNG) ليفحص التطبيق الترويسة وتنسيق الصفحة والأسئلة ويتيح لك تعديلها
                بالكامل.
              </p>
            </div>
            {inspection && !isInspecting && (
              <button
                type="button"
                onClick={() => {
                  setInspection(null);
                  setErrorMessage(null);
                }}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-rose-300 hover:text-rose-700 text-[11px] font-bold text-slate-600 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>مسح نتيجة الفحص</span>
              </button>
            )}
          </div>
        )}

        {embeddedInModal && inspection && !isInspecting && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setInspection(null);
                setErrorMessage(null);
              }}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:border-rose-300 hover:text-rose-700 text-[11px] font-bold text-slate-600 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>مسح نتيجة الفحص</span>
            </button>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.png,.jpg,.jpeg,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) {
              void inspectFile(file);
            }
          }}
        />

        {/* Upload Dropzone (idle or inspecting) */}
        {!inspection && !isInspecting && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`rounded-xl border-2 border-dashed p-4 sm:p-5 text-center transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91] ${
              isDragging
                ? 'border-[#269B91] bg-[#269B91]/10'
                : 'border-slate-300 bg-white hover:border-[#269B91] hover:bg-[#269B91]/[0.03]'
            }`}
          >
            <UploadCloud
              className="w-7 h-7 mx-auto text-[#269B91] mb-2"
              aria-hidden="true"
            />
            <p className="text-xs sm:text-sm font-bold text-[#173B56]">
              اسحب ملف القالب الجاهز وأفلته هنا، أو اضغط لاختيار ملف
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              الصيغ المدعومة: PDF · Word (.docx) · صور الاختبارات (JPG / PNG /
              WEBP) — حتى ١٥ ميجابايت
            </p>
          </div>
        )}

        {/* Active Scanning Progress */}
        {isInspecting && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[#269B91]/40 bg-white p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Loader2
                className="w-5 h-5 text-[#269B91] animate-spin shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-[#173B56] truncate">
                  جاري فحص القالب: {inspectingFileName}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  يتم الآن تحليل الترويسة وإعدادات الصفحة واستخراج الأسئلة
                  والفقرات لتجهيزها للتعديل...
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCancelInspection}
              className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:border-rose-300 hover:text-rose-700 text-xs font-bold text-slate-700 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>إلغاء الفحص</span>
            </button>
          </div>
        )}

        {/* Error Banner */}
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 flex items-start justify-between gap-2 text-xs text-rose-800"
          >
            <div className="flex items-start gap-2">
              <AlertCircle
                className="w-4 h-4 text-rose-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="إغلاق التنبيه"
              className="text-rose-600 hover:text-rose-900 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Applied Confirmation Notice */}
        {appliedBanner && !inspection && !isInspecting && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 space-y-2.5"
          >
            <div className="flex items-start gap-2 text-xs text-emerald-950">
              <CheckCircle2
                className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="font-bold">
                  تم تطبيق القالب المحدد وتصميمه وتحويله إلى حقول المحرر بنجاح.
                </p>
                <p className="text-[11px] text-emerald-800 mt-0.5">
                  {[
                    appliedBanner.appliedDesign
                      ? 'تم استنساخ التصميم والألوان والتنسيق'
                      : '',
                    appliedBanner.appliedHeader ? 'تم تحديث الترويسة' : '',
                    appliedBanner.appliedEmblemAndWatermark
                      ? 'تم إدراج الشعار/العلامة المائية'
                      : '',
                    appliedBanner.appliedPageSetup
                      ? 'تم تحديث إعدادات الصفحة'
                      : '',
                    appliedBanner.appliedQuestionsCount > 0
                      ? `${
                          appliedBanner.questionsMode === 'append'
                            ? 'تمت إضافة'
                            : 'تم استبدال الأسئلة بـ'
                        } ${formatNumber(appliedBanner.appliedQuestionsCount, 'arabic_indic')} أسئلة`
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            </div>
            {(onJumpToHeader || onJumpToQuestions) && (
              <div className="flex flex-wrap items-center gap-2">
                {appliedBanner.appliedHeader && onJumpToHeader && (
                  <button
                    type="button"
                    onClick={onJumpToHeader}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-emerald-300 bg-white hover:border-[#269B91] text-xs font-bold text-[#173B56] transition-colors cursor-pointer"
                  >
                    <PenLine className="w-3.5 h-3.5 text-[#269B91]" aria-hidden="true" />
                    <span>تعديل الترويسة المستوردة</span>
                  </button>
                )}
                {appliedBanner.appliedQuestionsCount > 0 && onJumpToQuestions && (
                  <button
                    type="button"
                    onClick={onJumpToQuestions}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#173B56] hover:bg-[#00253d] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>الانتقال لتحرير الأسئلة</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Review Summary & Selective Apply Controls */}
        {inspection && !isInspecting && (
          <div
            ref={reviewCardRef}
            className="rounded-xl border border-[#269B91]/40 bg-white p-4 space-y-4"
          >
            {/* File Meta & Summary */}
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-start gap-2.5 min-w-0">
                <FileCheck2
                  className="w-5 h-5 text-[#006a63] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="text-xs sm:text-sm font-bold text-[#173B56] truncate max-w-[260px]"
                      title={inspection.fileName}
                    >
                      {inspection.fileName}
                    </span>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      ({formatFileSize(inspection.fileSize)}
                      {inspection.pdfTotalPages
                        ? ` · ${formatNumber(inspection.pdfTotalPages, 'arabic_indic')} صفحة`
                        : ''}
                      )
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                    {inspection.summary}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:border-[#269B91] text-[11px] font-bold text-[#173B56] transition-colors cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>فحص ملف آخر</span>
              </button>
            </div>

            {/* Warnings if any */}
            {inspection.warnings.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 space-y-1 text-xs text-amber-950">
                {inspection.warnings.map((warn, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <AlertTriangle
                      className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{warn}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Selective Section 1: Header */}
            <div className="rounded-xl border border-slate-200 bg-[#f7f9fb] p-3 space-y-2.5">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={applyHeader && detectedHeaderEntries.length > 0}
                    disabled={detectedHeaderEntries.length === 0}
                    onChange={(e) => setApplyHeader(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#269B91] cursor-pointer disabled:cursor-not-allowed"
                  />
                  <span className="text-xs sm:text-sm font-bold text-[#173B56]">
                    ١. بيانات الترويسة المكتشفة
                  </span>
                </div>
                <span className="text-[11px] font-bold text-[#006a63] tabular-nums">
                  {detectedHeaderEntries.length > 0
                    ? `${formatNumber(detectedHeaderEntries.length, 'arabic_indic')} حقول`
                    : 'لم تُرصد ترويسة'}
                </span>
              </label>

              {detectedHeaderEntries.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 text-[11px]">
                  {detectedHeaderEntries.map(({ key, label }) => (
                    <div
                      key={key}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80 min-w-0"
                    >
                      <span className="text-slate-500">{label}: </span>
                      <span className="font-bold text-[#173B56] break-words">
                        {inspection.detectedHeader[key]}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Selective Section 2: Page Setup & Cloned Visual Design */}
            <div className="rounded-xl border border-slate-200 bg-[#f7f9fb] p-3 space-y-2.5">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={applyDesign}
                    onChange={(e) => setApplyDesign(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#269B91] cursor-pointer"
                  />
                  <span className="text-xs sm:text-sm font-bold text-[#173B56] inline-flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-[#269B91]" aria-hidden="true" />
                    <span>٢. التصميم والتنسيق البصري المطابق للقالب</span>
                  </span>
                </div>
                <span className="text-[11px] font-bold text-[#006a63]">
                  قابل للتخصيص
                </span>
              </label>

              {/* Color Swatches & Cloned Layout Preview */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div className="px-2.5 py-2 rounded-lg bg-white border border-slate-200/80 flex items-center justify-between gap-2">
                  <span className="text-slate-500">لوحة الألوان المستخلصة:</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {[
                      {
                        label: 'الأساسي',
                        color: inspection.detectedDesign.palette.primaryColor,
                      },
                      {
                        label: 'خلفية الترويسة',
                        color: inspection.detectedDesign.palette.headerBgColor,
                      },
                      {
                        label: 'تظليل الأسئلة',
                        color:
                          inspection.detectedDesign.palette.questionHeaderBgColor,
                      },
                      {
                        label: 'الإطار',
                        color: inspection.detectedDesign.palette.borderColor,
                      },
                    ].map((swatch, idx) => (
                      <span
                        key={idx}
                        title={`${swatch.label}: ${swatch.color}`}
                        style={{ backgroundColor: swatch.color }}
                        className="w-4 h-4 rounded border border-slate-300 inline-block"
                      />
                    ))}
                  </div>
                </div>
                <div className="px-2.5 py-2 rounded-lg bg-white border border-slate-200/80">
                  <span className="text-slate-500">هيكل الورقة: </span>
                  <span className="font-bold text-[#173B56]">
                    {LAYOUT_STRUCTURE_LABELS[
                      inspection.detectedDesign.layoutStructure ?? 'fused_box'
                    ]}
                  </span>
                </div>
                <div className="px-2.5 py-2 rounded-lg bg-white border border-slate-200/80">
                  <span className="text-slate-500">تخطيط الترويسة: </span>
                  <span className="font-bold text-[#173B56]">
                    {HEADER_LAYOUT_VARIANT_LABELS[
                      inspection.detectedDesign.headerLayout.variant
                    ]?.label ?? 'ثلاثي الأعمدة'}
                  </span>
                </div>
                <div className="px-2.5 py-2 rounded-lg bg-white border border-slate-200/80">
                  <span className="text-slate-500">أسلوب عرض الأسئلة: </span>
                  <span className="font-bold text-[#173B56]">
                    {QUESTION_CONTAINER_STYLE_LABELS[
                      inspection.detectedDesign.questionLayout.containerStyle
                    ]?.label ?? 'جدول شبكي'}
                  </span>
                </div>
                <div className="px-2.5 py-2 rounded-lg bg-white border border-slate-200/80">
                  <span className="text-slate-500">الترقيم والاختيارات: </span>
                  <span className="font-bold text-[#173B56]">
                    {QUESTION_NUMBER_STYLE_LABELS[
                      inspection.detectedDesign.questionLayout
                        .questionNumberStyle ?? 'short_q'
                    ]}
                    {' · '}
                    {MCQ_CHOICES_LAYOUT_LABELS[
                      inspection.detectedDesign.questionLayout
                        .mcqChoicesLayout ?? 'inline_parens'
                    ]}
                  </span>
                </div>
                <div className="px-2.5 py-2 rounded-lg bg-white border border-slate-200/80">
                  <span className="text-slate-500">عناوين الأسئلة والفقرات: </span>
                  <span className="font-bold text-[#173B56]">
                    {PROMPT_HEADER_STYLE_LABELS[
                      inspection.detectedDesign.questionLayout.promptHeaderStyle
                    ] ?? 'تسطير'}
                    {' · '}
                    {inspection.detectedDesign.questionLayout.subItemsColumns === 2
                      ? 'عمودان'
                      : 'عمود واحد'}
                  </span>
                </div>
              </div>

              {inspection.detectedDesign.headerLayout.studentFields.length > 0 && (
                <div className="px-2.5 py-2 rounded-lg bg-white border border-slate-200/80 text-[11px]">
                  <span className="text-slate-500 font-medium">
                    حقول بيانات الطالب المرصودة ({formatNumber(inspection.detectedDesign.headerLayout.studentFields.length, 'arabic_indic')}):{' '}
                  </span>
                  <span className="font-bold text-[#173B56]">
                    {inspection.detectedDesign.headerLayout.studentFields
                      .map((f) =>
                        f.value ? `${f.label}: ${f.value}` : f.label
                      )
                      .join(' · ')}
                  </span>
                </div>
              )}

              {inspection.detectedDesign.footerLayout &&
                (inspection.detectedDesign.footerLayout.closingText ||
                  inspection.detectedDesign.footerLayout.signatureFields.length >
                    0) && (
                  <div className="px-2.5 py-2 rounded-lg bg-white border border-slate-200/80 text-[11px]">
                    <span className="text-slate-500 font-medium">
                      التذييل والتوقيعات المرصودة:{' '}
                    </span>
                    <span className="font-bold text-[#173B56]">
                      {[
                        inspection.detectedDesign.footerLayout.closingText,
                        ...inspection.detectedDesign.footerLayout.signatureFields,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                )}

              {hasExtractedBranding && (
                <label className="flex flex-wrap items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg bg-white border border-slate-200/80 cursor-pointer">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={applyEmblemAndWatermark}
                      onChange={(e) =>
                        setApplyEmblemAndWatermark(e.target.checked)
                      }
                      className="w-4 h-4 rounded accent-[#269B91] cursor-pointer"
                    />
                    <span className="text-xs font-bold text-[#173B56]">
                      إدراج الشعار أو العلامة المائية المستخلصة من القالب
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {inspection.extractedEmblemUrl && (
                      <img
                        src={inspection.extractedEmblemUrl}
                        alt="الشعار المستخرج"
                        className="w-8 h-8 object-contain rounded border border-slate-200 bg-white p-0.5"
                      />
                    )}
                    {inspection.extractedSecondaryEmblemUrl && (
                      <img
                        src={inspection.extractedSecondaryEmblemUrl}
                        alt="الشعار الثانوي المستخرج"
                        className="w-8 h-8 object-contain rounded border border-slate-200 bg-white p-0.5"
                      />
                    )}
                    {inspection.extractedWatermarkUrl ? (
                      <img
                        src={inspection.extractedWatermarkUrl}
                        alt="العلامة المائية المستخرجة"
                        className="w-8 h-8 object-contain rounded border border-slate-200 bg-white p-0.5 opacity-60"
                      />
                    ) : inspection.detectedDesign.branding.watermarkType ===
                        'text' &&
                      inspection.detectedDesign.branding.watermarkText ? (
                      <span className="text-[11px] text-slate-600">
                        علامة نصية: {inspection.detectedDesign.branding.watermarkText}
                      </span>
                    ) : null}
                  </div>
                </label>
              )}

              <label className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={applyPageSetup}
                    onChange={(e) => setApplyPageSetup(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#269B91] cursor-pointer"
                  />
                  <span className="text-xs font-bold text-[#173B56]">
                    إعدادات اللغة والأرقام وحجم الخط والهوامش
                  </span>
                </div>
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px]">
                <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80">
                  <span className="text-slate-500">اللغة: </span>
                  <span className="font-bold text-[#173B56]">
                    {inspection.detectedPageSetup.language === 'en'
                      ? 'English (LTR)'
                      : 'العربية (RTL)'}
                  </span>
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80">
                  <span className="text-slate-500">الأرقام: </span>
                  <span className="font-bold text-[#173B56]">
                    {inspection.detectedPageSetup.numeralSystem === 'western'
                      ? 'إنجليزية (1, 2)'
                      : 'عربية (١، ٢)'}
                  </span>
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80">
                  <span className="text-slate-500">الخط والقياس: </span>
                  <span className="font-bold text-[#173B56] tabular-nums">
                    {detectedFont?.shortLabel ?? 'نوتو نسخ'} ·{' '}
                    {formatNumber(
                      inspection.detectedDesign.typographyAndSpacing
                        .baseFontSizePx,
                      'arabic_indic'
                    )}
                  </span>
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80">
                  <span className="text-slate-500">الاتجاه: </span>
                  <span className="font-bold text-[#173B56]">
                    {inspection.detectedPageSetup.pageOrientation === 'landscape'
                      ? 'أفقي'
                      : 'عمودي'}
                  </span>
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80">
                  <span className="text-slate-500">الإطار: </span>
                  <span className="font-bold text-[#173B56]">
                    {BORDER_LABELS[
                      inspection.detectedPageSetup.pageBorderStyle ?? 'single'
                    ] ?? 'إطار متصل'}
                  </span>
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80">
                  <span className="text-slate-500">الهوامش: </span>
                  <span className="font-bold text-[#173B56]">
                    {MARGIN_SCALE_LABELS[
                      inspection.detectedDesign.typographyAndSpacing
                        .pageMarginScale
                    ] ?? 'متوازن'}
                  </span>
                </div>
              </div>
            </div>

            {/* Selective Section 3: Questions + Replace/Append */}
            <div className="rounded-xl border border-slate-200 bg-[#f7f9fb] p-3 space-y-2.5">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={applyQuestions && inspection.questions.length > 0}
                    disabled={inspection.questions.length === 0}
                    onChange={(e) => setApplyQuestions(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#269B91] cursor-pointer disabled:cursor-not-allowed"
                  />
                  <span className="text-xs sm:text-sm font-bold text-[#173B56]">
                    ٣. الأسئلة المستخرجة
                  </span>
                </div>
                <span className="text-[11px] font-bold text-[#006a63] tabular-nums">
                  {inspection.questions.length > 0
                    ? `${formatNumber(inspection.questions.length, 'arabic_indic')} أسئلة · ${formatNumber(inspection.totalMarks, 'arabic_indic')} درجة`
                    : 'لم تُرصد أسئلة'}
                </span>
              </label>

              {inspection.questions.length > 0 && (
                <>
                  <div className="max-h-48 overflow-y-auto space-y-1.5 pe-0.5">
                    {inspection.questions.map((q, idx) => {
                      const subCount =
                        q.type === 'matching' || q.type === 'text_image_matching'
                          ? q.matchingPairs?.length ?? 0
                          : q.type === 'comparison_table'
                            ? q.comparisonRows?.length ?? 0
                            : q.items.length;
                      return (
                        <div
                          key={q.id}
                          className="px-2.5 py-2 rounded-lg bg-white border border-slate-200/80 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            {q.type === 'image_question' && q.images?.[0]?.dataUrl && (
                              <img
                                src={q.images[0].dataUrl}
                                alt=""
                                className="w-6 h-6 object-contain rounded border border-slate-200 bg-white shrink-0"
                              />
                            )}
                            <span className="font-bold text-[#173B56] tabular-nums shrink-0">
                              س{formatNumber(idx + 1, 'arabic_indic')}:
                            </span>
                            <span className="text-[#191c1e] truncate inline-block max-w-[210px] sm:max-w-[330px] align-bottom">
                              {q.promptTitle}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-600 shrink-0 tabular-nums">
                            <span>{getQuestionTypeLabel(q.type)}</span>
                            <span>·</span>
                            <span>
                              {formatNumber(subCount, 'arabic_indic')} فقرات
                            </span>
                            <span>·</span>
                            <span className="font-bold text-[#006a63]">
                              {formatNumber(q.marks, 'arabic_indic')} د
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {applyQuestions && existingQuestionCount > 0 && (
                    <div className="pt-1">
                      <span className="block text-[11px] font-bold text-[#173B56] mb-1.5">
                        يوجد حالياً {formatNumber(existingQuestionCount, 'arabic_indic')}{' '}
                        أسئلة في الاختبار — كيف تفضل تطبيق أسئلة القالب؟
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-1 bg-slate-200/70 rounded-lg">
                        <button
                          type="button"
                          aria-pressed={questionsMode === 'replace'}
                          onClick={() => setQuestionsMode('replace')}
                          className={`h-9 px-3 rounded-md text-xs font-bold transition-all cursor-pointer ${
                            questionsMode === 'replace'
                              ? 'bg-white text-[#173B56] shadow-xs'
                              : 'text-slate-600 hover:text-[#173B56]'
                          }`}
                        >
                          استبدال الأسئلة الحالية بأسئلة القالب
                        </button>
                        <button
                          type="button"
                          aria-pressed={questionsMode === 'append'}
                          onClick={() => setQuestionsMode('append')}
                          className={`h-9 px-3 rounded-md text-xs font-bold transition-all cursor-pointer ${
                            questionsMode === 'append'
                              ? 'bg-white text-[#173B56] shadow-xs'
                              : 'text-slate-600 hover:text-[#173B56]'
                          }`}
                        >
                          إضافة أسئلة القالب فوق الأسئلة الحالية
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Apply Action Button */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-slate-500">
                بعد الاعتماد يمكنك تعديل كل حقل أو سؤال يدوياً من خطوتي الترويسة
                والأسئلة.
              </span>
              <button
                type="button"
                disabled={!canSubmitApply}
                onClick={handleApplySelected}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-gradient-to-r from-[#006a63] to-[#269B91] hover:from-[#005751] hover:to-[#1e847c] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold transition-all duration-150 active:scale-[0.98] cursor-pointer shadow-sm"
              >
                <FileUp className="w-4 h-4" aria-hidden="true" />
                <span>اعتماد وتطبيق القالب المحدد</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
