import {
  ChevronDown,
  ChevronUp,
  FileText,
  LayoutTemplate,
  PenLine,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import type {
  ExamDifficulty,
  ExamDocument,
  ExamPageBorderStyle,
  ExamPageLayoutMode,
  ExamPageOrientation,
} from '../types/exam';
import { getExamFontOption } from '../utils/examFonts';
import {
  calculateTotalMarks,
  formatNumber,
  getExamLanguage,
  getQuestionTypeLabel,
} from '../utils/examLogic';
import {
  estimateExamVisualDensity,
  getEffectivePageLayoutMode,
} from '../utils/pageLayout';
import { formatSelectedPagesPreview } from '../utils/pageSelection';
import { PageLayoutControl } from './PageLayoutControl';

interface PreviewOutputOptionsCardProps {
  exam: ExamDocument;
  includeAnswerKey: boolean;
  onToggleAnswerKey: (val: boolean) => void;
  onChangePageLayoutMode: (mode: ExamPageLayoutMode) => void;
  onChangePageOrientation?: (orientation: ExamPageOrientation) => void;
  onChangePageBorderStyle?: (borderStyle: ExamPageBorderStyle) => void;
  onEditPageSetup?: () => void;
  onEditHeader?: () => void;
  onEditAutoExam?: () => void;
  onEditQuestions?: () => void;
}

const BORDER_LABELS: Record<ExamPageBorderStyle, string> = {
  double: 'مزدوج رسمي',
  single: 'بسيط متصل',
  thick: 'عريض بارز',
  none: 'بدون إطار',
};

const DIFFICULTY_LABELS: Record<ExamDifficulty, string> = {
  progressive: 'متدرج',
  easy: 'سهل',
  medium: 'متوسط',
  hard: 'صعب',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} كيلوبايت`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} ميجابايت`;
}

export function PreviewOutputOptionsCard({
  exam,
  includeAnswerKey,
  onToggleAnswerKey,
  onChangePageLayoutMode,
  onChangePageOrientation,
  onChangePageBorderStyle,
  onEditPageSetup,
  onEditHeader,
  onEditAutoExam,
  onEditQuestions,
}: PreviewOutputOptionsCardProps) {
  const [showAutoAnswerKeyTable, setShowAutoAnswerKeyTable] = useState(true);

  const layoutMode = getEffectivePageLayoutMode(exam);
  const densityEstimate = estimateExamVisualDensity(exam);
  const orientation: ExamPageOrientation = exam.pageOrientation ?? 'portrait';
  const borderStyle: ExamPageBorderStyle = exam.pageBorderStyle ?? 'single';
  const fontOption = getExamFontOption(exam.pageFontFamily);
  const examLang = getExamLanguage(exam.header);
  const sys = examLang === 'en' ? 'western' : exam.header.numeralSystem;
  const totalMarks = calculateTotalMarks(exam.questions);
  const autoMeta = exam.autoExamMeta;

  const autoPageSummary = autoMeta
    ? autoMeta.pageMode === 'all'
      ? autoMeta.pdfTotalPages !== null && autoMeta.pdfTotalPages !== undefined
        ? `جميع صفحات المرجع (${formatNumber(autoMeta.pdfTotalPages, sys)} صفحة)`
        : 'جميع صفحات المرجع'
      : autoMeta.selectedPages && autoMeta.selectedPages.length > 0
        ? `الصفحات ${formatSelectedPagesPreview(autoMeta.selectedPages, sys)} (${formatNumber(autoMeta.selectedPages.length, sys)} صفحة)`
        : autoMeta.pageMode === 'range'
          ? `من ص ${formatNumber(autoMeta.pageFrom ?? '', sys)} إلى ص ${formatNumber(autoMeta.pageTo ?? '', sys)}`
          : formatNumber(autoMeta.customPages || 'غير محدد', sys)
    : '';

  const autoTotalItems = autoMeta
    ? autoMeta.specs.reduce((sum, s) => sum + s.itemCount, 0)
    : 0;
  const autoTotalMarks = autoMeta
    ? autoMeta.specs.reduce((sum, s) => sum + s.marks, 0)
    : 0;

  return (
    <div className="no-print space-y-5">
      {/* 1. Page Settings & Print Options */}
      <section
        aria-label="إعدادات الصفحة وخيارات المعاينة"
        className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <SlidersHorizontal
              className="w-4 h-4 text-[#269B91]"
              aria-hidden="true"
            />
            <h2 className="font-display text-sm sm:text-base font-bold text-[#173B56]">
              إعدادات الصفحة المعتمدة وخيارات الطباعة
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onEditQuestions && (
              <button
                type="button"
                onClick={onEditQuestions}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:border-[#269B91] text-xs font-bold text-[#173B56] transition-colors cursor-pointer"
              >
                <PenLine className="w-3.5 h-3.5 text-[#269B91]" aria-hidden="true" />
                <span>تحرير الأسئلة</span>
              </button>
            )}
            {onEditPageSetup && (
              <button
                type="button"
                onClick={onEditPageSetup}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#173B56] text-xs font-bold text-[#173B56] transition-colors cursor-pointer"
              >
                <span>تعديل إعداد الصفحة</span>
              </button>
            )}
          </div>
        </div>

        {/* Interactive Page Layout, Orientation & Border Controls */}
        <div className="p-3.5 rounded-xl bg-[#f7f9fb] border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="block text-sm font-bold text-[#173B56]">
              توزيع صفحات الأسئلة (A4)
            </span>
            <span className="block text-xs text-slate-500 mt-0.5">
              {layoutMode === 'single_page'
                ? 'ضغط تلقائي لحجم النص والمسافات ليتسع في صفحة واحدة.'
                : densityEstimate.isLong
                  ? 'الاختبار طويل وسيُوزع تلقائياً على صفحتين بمسافات مريحة.'
                  : 'الوضع القياسي (يتوزع تلقائياً عند زيادة المحتوى).'}
            </span>
          </div>
          <PageLayoutControl
            value={layoutMode}
            onChange={onChangePageLayoutMode}
          />
        </div>

        {(onChangePageOrientation || onChangePageBorderStyle) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {onChangePageOrientation && (
              <div className="p-3 rounded-xl bg-[#f7f9fb] border border-slate-200 space-y-2">
                <span className="block text-xs font-bold text-[#173B56]">
                  اتجاه الورقة (A4)
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    aria-pressed={orientation === 'portrait'}
                    onClick={() => onChangePageOrientation('portrait')}
                    className={`h-8 px-2 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                      orientation === 'portrait'
                        ? 'bg-white text-[#173B56] shadow-xs'
                        : 'text-slate-600 hover:text-[#173B56]'
                    }`}
                  >
                    عمودي (طولي)
                  </button>
                  <button
                    type="button"
                    aria-pressed={orientation === 'landscape'}
                    onClick={() => onChangePageOrientation('landscape')}
                    className={`h-8 px-2 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                      orientation === 'landscape'
                        ? 'bg-white text-[#173B56] shadow-xs'
                        : 'text-slate-600 hover:text-[#173B56]'
                    }`}
                  >
                    أفقي (عرضي)
                  </button>
                </div>
              </div>
            )}

            {onChangePageBorderStyle && (
              <div className="p-3 rounded-xl bg-[#f7f9fb] border border-slate-200 space-y-2">
                <span className="block text-xs font-bold text-[#173B56]">
                  حدود وإطار الصفحة
                </span>
                <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    ['double', 'single', 'thick', 'none'] as ExamPageBorderStyle[]
                  ).map((styleKey) => (
                    <button
                      key={styleKey}
                      type="button"
                      aria-pressed={borderStyle === styleKey}
                      onClick={() => onChangePageBorderStyle(styleKey)}
                      className={`h-8 px-1.5 rounded-md text-[11px] font-bold transition-colors truncate cursor-pointer ${
                        borderStyle === styleKey
                          ? 'bg-white text-[#173B56] shadow-xs'
                          : 'text-slate-600 hover:text-[#173B56]'
                      }`}
                    >
                      {styleKey === 'double'
                        ? 'مزدوج'
                        : styleKey === 'single'
                          ? 'متصل'
                          : styleKey === 'thick'
                            ? 'عريض'
                            : 'بدون'}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Answer Key Toggle */}
        <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#f7f9fb] border border-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={includeAnswerKey}
            onChange={(e) => onToggleAnswerKey(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded accent-[#269B91] cursor-pointer"
          />
          <div>
            <span className="block text-sm font-bold text-[#173B56]">
              تضمين نموذج الإجابة في صفحة مستقلة
            </span>
            <span className="block text-xs text-slate-500 mt-0.5">
              يُضاف نموذج الإجابة في صفحة منفصلة بعد ورقة الأسئلة عند الطباعة أو
              التحميل.
            </span>
          </div>
        </label>

        {/* Applied Page Settings Readout */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="p-2.5 rounded-xl bg-[#f7f9fb] border border-slate-200">
            <span className="block text-[11px] text-slate-500">لغة الورقة</span>
            <span className="block font-bold text-[#173B56] mt-0.5">
              {examLang === 'en' ? 'English (LTR)' : 'العربية (RTL)'}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#f7f9fb] border border-slate-200">
            <span className="block text-[11px] text-slate-500">نظام الأرقام</span>
            <span className="block font-bold text-[#173B56] mt-0.5">
              {examLang === 'ar' && exam.header.numeralSystem === 'arabic_indic'
                ? 'عربية (١، ٢، ٣)'
                : 'إنجليزية (1, 2, 3)'}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#f7f9fb] border border-slate-200">
            <span className="block text-[11px] text-slate-500">صيغة الخطاب</span>
            <span className="block font-bold text-[#173B56] mt-0.5">
              {exam.header.studentGender === 'female'
                ? 'للبنات (أجيبي)'
                : 'للبنين (أجب)'}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#f7f9fb] border border-slate-200">
            <span className="block text-[11px] text-slate-500">اتجاه الورقة</span>
            <span className="block font-bold text-[#173B56] mt-0.5">
              {orientation === 'landscape' ? 'أفقي (عرضي)' : 'عمودي (طولي)'}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#f7f9fb] border border-slate-200">
            <span className="block text-[11px] text-slate-500">إطار الصفحة</span>
            <span className="block font-bold text-[#173B56] mt-0.5">
              {BORDER_LABELS[borderStyle]}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#f7f9fb] border border-slate-200">
            <span className="block text-[11px] text-slate-500">نوع الخط</span>
            <span className="block font-bold text-[#173B56] mt-0.5 truncate">
              {fontOption.shortLabel}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#f7f9fb] border border-slate-200 tabular-nums">
            <span className="block text-[11px] text-slate-500">
              الأسئلة والدرجات
            </span>
            <span className="block font-bold text-[#006a63] mt-0.5">
              {formatNumber(exam.questions.length, sys)} أسئلة ·{' '}
              {formatNumber(totalMarks, sys)} درجة
            </span>
          </div>
        </div>
      </section>

      {/* 2. Header Configuration Summary */}
      <section
        aria-label="ملخص بيانات الترويسة المعتمدة"
        className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <LayoutTemplate
              className="w-4 h-4 text-[#269B91]"
              aria-hidden="true"
            />
            <h2 className="font-display text-sm sm:text-base font-bold text-[#173B56]">
              بيانات الترويسة المعتمدة
            </h2>
          </div>
          {onEditHeader && (
            <button
              type="button"
              onClick={onEditHeader}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#173B56] text-xs font-bold text-[#173B56] transition-colors cursor-pointer"
            >
              <span>تعديل الترويسة</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 text-xs">
          {[
            { label: 'الدولة', value: exam.header.country },
            { label: 'الوزارة', value: exam.header.ministry },
            { label: 'المديرية / المحافظة', value: exam.header.directorate },
            { label: 'المدرسة', value: exam.header.schoolName },
            { label: 'عنوان الاختبار', value: exam.header.examTitle },
            { label: 'المادة الدراسية', value: exam.header.subject },
            { label: 'الصف الدراسي', value: exam.header.grade },
            { label: 'الشعبة', value: exam.header.sectionLabel || '—' },
            { label: 'النموذج', value: exam.header.modelLabel || '—' },
            { label: 'العام الدراسي', value: exam.header.academicYear },
            {
              label: 'الشعار الرسمي',
              value: exam.header.showEmblem
                ? exam.header.emblemUrl
                  ? 'مرفق ومفعّل'
                  : 'الشعار الافتراضي مفعّل'
                : 'مخفي',
            },
            {
              label: 'عبارة التوجيه',
              value: exam.header.instructionText || '—',
            },
          ].map((field) => (
            <div
              key={field.label}
              className="p-2.5 rounded-xl bg-[#f7f9fb] border border-slate-200 min-w-0"
            >
              <span className="block text-[11px] text-slate-500">
                {field.label}
              </span>
              <span
                className="block font-bold text-[#173B56] mt-0.5 truncate"
                title={field.value || '—'}
              >
                {field.value || '—'}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Automated Exam Setup Recap & Answer Key */}
      {autoMeta && (
        <section
          aria-label="ملخص إعداد الاختبار الآلي المحدد مسبقاً"
          className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Sparkles
                className="w-4 h-4 text-[#269B91]"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-display text-sm sm:text-base font-bold text-[#173B56]">
                  إعدادات الاختبار الآلي المحددة مسبقاً
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  تفاصيل الملف المرجعي ونطاق الصفحات وتوزيع الأسئلة الذي اعتمدته
                  عند التوليد
                </p>
              </div>
            </div>
            {onEditAutoExam && (
              <button
                type="button"
                onClick={onEditAutoExam}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:border-[#269B91] text-xs font-bold text-[#173B56] transition-colors cursor-pointer"
              >
                <span>تعديل إعدادات الاختبار الآلي</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[#f7f9fb] border border-slate-200 min-w-0">
              <span className="block text-[11px] text-slate-500">
                الملف المرجعي
              </span>
              <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                <FileText
                  className="w-3.5 h-3.5 text-[#006a63] shrink-0"
                  aria-hidden="true"
                />
                <span
                  className="font-bold text-[#173B56] truncate"
                  title={autoMeta.referenceFileName}
                >
                  {autoMeta.referenceFileName}
                </span>
              </div>
              <span className="block text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {formatBytes(autoMeta.referenceFileSize)}
                {autoMeta.pdfTotalPages !== null &&
                  autoMeta.pdfTotalPages !== undefined &&
                  ` · ${formatNumber(autoMeta.pdfTotalPages, sys)} صفحة`}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#f7f9fb] border border-slate-200">
              <span className="block text-[11px] text-slate-500">
                الصفحات المحددة للتوليد
              </span>
              <span className="block font-bold text-[#173B56] mt-0.5 tabular-nums">
                {autoPageSummary}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#f7f9fb] border border-slate-200">
              <span className="block text-[11px] text-slate-500">
                مستوى الصعوبة
              </span>
              <span className="block font-bold text-[#173B56] mt-0.5">
                {DIFFICULTY_LABELS[autoMeta.difficulty]}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#f7f9fb] border border-slate-200 tabular-nums">
              <span className="block text-[11px] text-slate-500">
                إجمالي التوزيع المطلوب
              </span>
              <span className="block font-bold text-[#006a63] mt-0.5">
                {formatNumber(autoMeta.specs.length, sys)} أسئلة ·{' '}
                {formatNumber(autoTotalItems, sys)} فقرة ·{' '}
                {formatNumber(autoTotalMarks, sys)} درجة
              </span>
            </div>
          </div>

          {autoMeta.instructions && (
            <div className="p-3 rounded-xl bg-[#f7f9fb] border border-slate-200 text-xs">
              <span className="font-bold text-[#173B56]">
                ملاحظة المحتوى المحددة:{' '}
              </span>
              <span className="text-slate-700">{autoMeta.instructions}</span>
            </div>
          )}

          {autoMeta.sourceSummary && (
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950">
              <span className="font-bold">ملخص المرجع المستخلص: </span>
              <span>{autoMeta.sourceSummary}</span>
            </div>
          )}

          {autoMeta.warningMessage && (
            <div
              role="status"
              className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950"
            >
              <span className="font-bold">تنبيه حول المحتوى: </span>
              <span>{autoMeta.warningMessage}</span>
              {(autoMeta.blankSlotsCount ?? 0) > 0 && (
                <span className="font-bold tabular-nums">
                  {' '}
                  (عدد الفقرات الفارغة للتعبئة:{' '}
                  {formatNumber(autoMeta.blankSlotsCount ?? 0, sys)})
                </span>
              )}
            </div>
          )}

          {/* Requested Specs Breakdown Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-3 py-2 bg-[#f7f9fb] border-b border-slate-200 text-xs font-bold text-[#173B56]">
              توزيع الأسئلة والفقرات والدرجات المحدد
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 text-start font-bold">السؤال</th>
                    <th className="py-2 px-3 text-start font-bold">النوع</th>
                    <th className="py-2 px-3 text-center font-bold">
                      عدد الفقرات
                    </th>
                    <th className="py-2 px-3 text-center font-bold">الدرجة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {autoMeta.specs.map((spec, idx) => (
                    <tr key={spec.id} className="bg-white">
                      <td className="py-2 px-3 font-bold text-[#173B56] tabular-nums">
                        س{formatNumber(idx + 1, sys)}
                      </td>
                      <td className="py-2 px-3 text-[#191c1e]">
                        {getQuestionTypeLabel(spec.type)}
                        {spec.type === 'comparison_table' &&
                          spec.comparisonColumnCount &&
                          ` (${formatNumber(spec.comparisonColumnCount, sys)} أعمدة مقارنة)`}
                      </td>
                      <td className="py-2 px-3 text-center font-medium text-slate-700 tabular-nums">
                        {formatNumber(spec.itemCount, sys)}
                      </td>
                      <td className="py-2 px-3 text-center font-bold text-[#006a63] tabular-nums">
                        {formatNumber(spec.marks, sys)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Generated Answer Key & Source Pages Table */}
          {autoMeta.answerKey && autoMeta.answerKey.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                aria-expanded={showAutoAnswerKeyTable}
                onClick={() => setShowAutoAnswerKeyTable((prev) => !prev)}
                className="w-full px-3.5 py-2.5 bg-[#f7f9fb] hover:bg-slate-100/80 border-b border-slate-200 flex items-center justify-between gap-2 text-xs font-bold text-[#173B56] cursor-pointer"
              >
                <span>
                  جدول الإجابات النموذجية وأرقام صفحات المرجع (
                  {formatNumber(autoMeta.answerKey.length, sys)} فقرة)
                </span>
                {showAutoAnswerKeyTable ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" aria-hidden="true" />
                )}
              </button>

              {showAutoAnswerKeyTable && (
                <div className="overflow-x-auto max-h-80 overflow-y-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 text-[#173B56]">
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
                          صفحة المرجع
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {autoMeta.answerKey.map((entry, eIdx) => (
                        <tr
                          key={`${entry.questionNumber}-${entry.subNumber}-${eIdx}`}
                          className="bg-white hover:bg-slate-50/70"
                        >
                          <td className="py-2 px-2.5 font-bold text-[#173B56] tabular-nums whitespace-nowrap">
                            س{formatNumber(entry.questionNumber, sys)}/
                            {formatNumber(entry.subNumber, sys)}
                          </td>
                          <td className="py-2 px-2.5 text-slate-600 whitespace-nowrap">
                            {getQuestionTypeLabel(entry.questionType)}
                          </td>
                          <td
                            dir={examLang === 'en' ? 'ltr' : 'rtl'}
                            className={`py-2 px-2.5 ${
                              entry.isBlankSlot
                                ? 'text-amber-800 font-medium'
                                : 'text-[#191c1e]'
                            }`}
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
            </div>
          )}
        </section>
      )}
    </div>
  );
}
