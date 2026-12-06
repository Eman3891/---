import { AlertTriangle, Columns2, Minimize2, X } from 'lucide-react';
import { useEffect } from 'react';
import type { ExamPageLayoutMode, NumeralSystem } from '../types/exam';
import { formatNumber } from '../utils/examLogic';

interface LongExamCompressModalProps {
  open: boolean;
  questionCount: number;
  estimatedPages: number;
  numeralSystem: NumeralSystem;
  currentLayoutMode: ExamPageLayoutMode;
  onCompressToSinglePage: () => void;
  onKeepTwoPages: () => void;
}

export function LongExamCompressModal({
  open,
  questionCount,
  estimatedPages,
  numeralSystem,
  currentLayoutMode,
  onCompressToSinglePage,
  onKeepTwoPages,
}: LongExamCompressModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onKeepTwoPages();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onKeepTwoPages]);

  if (!open) return null;

  const pageCountText =
    estimatedPages > 2
      ? `${formatNumber(estimatedPages, numeralSystem)} صفحات`
      : 'صفحتين (A4)';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="long-exam-modal-title"
      onClick={onKeepTwoPages}
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#00253d]/45 backdrop-blur-[2px]"
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3 bg-amber-50/60">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle
                className="w-5 h-5 text-amber-700"
                aria-hidden="true"
              />
            </div>
            <div>
              <h2
                id="long-exam-modal-title"
                className="font-display text-base font-bold text-[#173B56]"
              >
                تنبيه: الاختبار طويل
              </h2>
              <p className="text-xs text-amber-900 mt-0.5">
                يتجاوز محتوى الاختبار سعة الورقة الواحدة (A4)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onKeepTwoPages}
            aria-label="إغلاق نافذة تنبيه طول الاختبار"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#173B56] hover:bg-white/80 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-[#191c1e] leading-relaxed">
            هل ترغب في <strong className="text-[#173B56]">ضغط الاختبار تلقائياً في صفحة واحدة</strong> عبر تقليل حجم الخط والمسافات، أم إبقائه موزعاً على {pageCountText} بشكل مريح؟
          </p>

          <div className="p-3 rounded-xl bg-[#f7f9fb] border border-slate-200 grid grid-cols-2 gap-2.5 text-xs tabular-nums">
            <div>
              <span className="block text-[11px] text-slate-500">عدد الأسئلة</span>
              <span className="block font-bold text-[#173B56] mt-0.5">
                {formatNumber(questionCount, numeralSystem)} أسئلة
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500">الوضع الحالي</span>
              <span className="block font-bold text-[#006a63] mt-0.5">
                {currentLayoutMode === 'single_page'
                  ? 'ضغط في صفحة واحدة'
                  : 'موزع على صفحتين'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onCompressToSinglePage}
              className="min-h-[44px] px-4 rounded-xl bg-[#173B56] hover:bg-[#00253d] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Minimize2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>نعم، ضغط في صفحة واحدة</span>
            </button>

            <button
              type="button"
              onClick={onKeepTwoPages}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:border-[#173B56] hover:bg-slate-50 text-[#173B56] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Columns2 className="w-4 h-4 text-[#269B91] shrink-0" aria-hidden="true" />
              <span>لا، الإبقاء في صفحتين</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
