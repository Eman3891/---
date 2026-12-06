import {
  AlertCircle,
  CheckCircle2,
  Contrast,
  Eye,
  FileDown,
  FileText,
  ImageDown,
  Palette,
  Printer,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { ExamDocument, ExamPrintColorMode } from '../types/exam';
import { downloadExamAsDocx } from '../utils/docxExporter';
import {
  calculateTotalMarks,
  formatNumber,
  validateExam,
} from '../utils/examLogic';
import { downloadExamAsJpg } from '../utils/imageExporter';
import { downloadExamAsPdf } from '../utils/pdfExporter';
import { ExamPaperPreview } from './ExamPaperPreview';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  exam: ExamDocument;
  includeAnswerKey: boolean;
}

export function ExportModal({
  open,
  onClose,
  exam,
  includeAnswerKey,
}: ExportModalProps) {
  const [exportingDocx, setExportingDocx] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingJpg, setExportingJpg] = useState(false);
  const [colorMode, setColorMode] = useState<ExamPrintColorMode>('color');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!open) return null;

  const validation = validateExam(exam);
  const totalMarks = calculateTotalMarks(exam.questions);
  const isAnyExportBusy = exportingPdf || exportingDocx || exportingJpg;

  async function handleDownloadPdf() {
    setExportingPdf(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await downloadExamAsPdf(exam, includeAnswerKey, colorMode);
      setStatusMessage('تم تجهيز وتحميل ملف PDF بنجاح.');
    } catch {
      setErrorMessage('تعذر إنشاء ملف PDF. يرجى المحاولة مرة أخرى.');
    } finally {
      setExportingPdf(false);
    }
  }

  async function handleDownloadJpg() {
    setExportingJpg(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await downloadExamAsJpg(exam, includeAnswerKey, colorMode);
      setStatusMessage('تم تجهيز وتحميل صورة JPG بنجاح.');
    } catch {
      setErrorMessage('تعذر إنشاء صورة JPG. يرجى المحاولة مرة أخرى.');
    } finally {
      setExportingJpg(false);
    }
  }

  async function handleDownloadDocx() {
    setExportingDocx(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await downloadExamAsDocx(exam, includeAnswerKey, colorMode);
      setStatusMessage('تم تجهيز وتحميل ملف Word (.docx) بنجاح.');
    } catch {
      setErrorMessage('تعذر إنشاء ملف Word. يرجى المحاولة مرة أخرى.');
    } finally {
      setExportingDocx(false);
    }
  }

  function handlePrintPaper() {
    onClose();
    window.setTimeout(() => {
      window.print();
    }, 150);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#00253d]/40 backdrop-blur-[2px]"
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
        dir="rtl"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div>
            <h2
              id="export-modal-title"
              className="font-display text-lg font-bold text-[#173B56]"
            >
              تصدير وطباعة الاختبار
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {exam.header.subject} · {formatNumber(exam.questions.length, exam.header.numeralSystem)} أسئلة · {formatNumber(totalMarks, exam.header.numeralSystem)} درجة
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة التصدير"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#173B56] hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {/* Validation summary if anything missing */}
          {!validation.valid && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>تنبيه قبل التصدير:</span>
              </div>
              <ul className="pr-5 list-disc space-y-0.5">
                {validation.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-5 items-start">
            {/* Compact Miniature Preview Page */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#173B56]">
                  <Eye className="w-3.5 h-3.5 text-[#269B91]" aria-hidden="true" />
                  <span>معاينة مصغرة للورقة</span>
                </span>
                {includeAnswerKey && (
                  <span className="text-[11px] font-medium text-[#006a63]">
                    شامل الإجابة
                  </span>
                )}
              </div>

              <div className="max-h-[340px] overflow-y-auto scrollbar-hidden rounded-xl pointer-events-none select-none">
                <ExamPaperPreview
                  exam={exam}
                  showAnswerKey={includeAnswerKey}
                  colorMode={colorMode}
                  zoomMode="fit"
                  minScale={0.2}
                />
              </div>
            </div>

            {/* Export Action Buttons */}
            <div className="space-y-3">
              <div className="p-2.5 rounded-xl bg-[#f7f9fb] border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#173B56]">
                  وضع ألوان الورقة:
                </span>
                <div
                  role="group"
                  aria-label="وضع ألوان الورقة عند الطباعة والتصدير"
                  className="inline-flex items-center p-0.5 rounded-lg bg-white border border-slate-200"
                >
                  <button
                    type="button"
                    aria-pressed={colorMode === 'color'}
                    onClick={() => setColorMode('color')}
                    className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      colorMode === 'color'
                        ? 'bg-[#173B56] text-white'
                        : 'text-slate-600 hover:text-[#173B56]'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ملون</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={colorMode === 'normal'}
                    onClick={() => setColorMode('normal')}
                    className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      colorMode === 'normal'
                        ? 'bg-[#173B56] text-white'
                        : 'text-slate-600 hover:text-[#173B56]'
                    }`}
                  >
                    <Contrast className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>عادي (أبيض وأسود)</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isAnyExportBusy}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl bg-[#173B56] hover:bg-[#00253d] disabled:opacity-60 text-white transition-colors cursor-pointer"
                >
                  <FileDown className="w-6 h-6" aria-hidden="true" />
                  <span className="text-sm font-bold whitespace-nowrap">
                    {exportingPdf ? 'جاري التجهيز...' : 'تحميل PDF'}
                  </span>
                  <span className="text-[11px] text-white/80 text-center">
                    ملف A4 جاهز للحفظ
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadJpg}
                  disabled={isAnyExportBusy}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border border-[#173B56] bg-white hover:bg-slate-50 disabled:opacity-60 text-[#173B56] transition-colors cursor-pointer"
                >
                  <ImageDown className="w-6 h-6 text-[#269B91]" aria-hidden="true" />
                  <span className="text-sm font-bold whitespace-nowrap">
                    {exportingJpg ? 'جاري التجهيز...' : 'حفظ صورة JPG'}
                  </span>
                  <span className="text-[11px] text-slate-500 text-center">
                    صورة عالية الدقة
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadDocx}
                  disabled={isAnyExportBusy}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl bg-[#269B91] hover:bg-[#006a63] disabled:opacity-60 text-white transition-colors cursor-pointer"
                >
                  <FileText className="w-6 h-6" aria-hidden="true" />
                  <span className="text-sm font-bold whitespace-nowrap">
                    {exportingDocx ? 'جاري التجهيز...' : 'تحميل Word'}
                  </span>
                  <span className="text-[11px] text-white/90 text-center">
                    ملف (.docx) قابل للتعديل
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={handlePrintPaper}
                className="w-full inline-flex items-center justify-center gap-2 h-10 rounded-xl border border-slate-200 bg-white hover:border-[#173B56] text-xs font-bold text-[#173B56] transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>طباعة مباشرة عبر الطابعة</span>
              </button>

              {statusMessage && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {errorMessage && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-[#ba1a1a]">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
