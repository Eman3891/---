import { AlertTriangle, Copy, FileText, Search, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ExamDocument } from '../types/exam';
import { calculateTotalMarks, formatNumber } from '../utils/examLogic';

interface SavedExamsViewProps {
  exams: ExamDocument[];
  activeExamId: string;
  onSelectExam: (examId: string) => void;
  onDuplicateExam: (examId: string) => void;
  onDeleteExam: (examId: string) => void;
  onDeleteAllExams: () => void;
}

export function SavedExamsView({
  exams,
  activeExamId,
  onSelectExam,
  onDuplicateExam,
  onDeleteExam,
  onDeleteAllExams,
}: SavedExamsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteAllOpen, setConfirmDeleteAllOpen] = useState(false);

  useEffect(() => {
    if (!confirmDeleteAllOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setConfirmDeleteAllOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmDeleteAllOpen]);

  const filtered = exams.filter((exam) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      exam.title.toLowerCase().includes(q) ||
      exam.header.subject.toLowerCase().includes(q) ||
      exam.header.schoolName.toLowerCase().includes(q) ||
      exam.header.grade.toLowerCase().includes(q)
    );
  });

  return (
    <main className="max-w-[1120px] mx-auto px-5 sm:px-6 py-8 space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#173B56]">
            المستندات المحفوظة
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            المستندات التي تحفظها عبر زر «حفظ كمسودة» تبقى مخزنة محلياً في متصفحك.
          </p>
        </div>

        {exams.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setConfirmDeleteAllOpen(true)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-red-200 bg-white hover:bg-red-50 hover:border-[#ba1a1a] text-[#ba1a1a] text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>حذف جميع المسودات</span>
            </button>
          </div>
        )}
      </div>

      {/* Search Bar */}
      {exams.length > 0 && (
        <div className="relative max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم المادة أو المدرسة أو الصف..."
            aria-label="البحث في مسودات المستندات"
            className="w-full h-11 pr-10 pl-4 rounded-xl border border-slate-200 bg-white text-sm text-[#191c1e] placeholder:text-slate-400 focus:outline-none focus:border-[#269B91] focus:ring-2 focus:ring-[#269B91]/15"
          />
        </div>
      )}

      {/* Saved List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <FileText
            className="w-10 h-10 text-slate-300 mx-auto"
            aria-hidden="true"
          />
          <h2 className="font-display text-lg font-bold text-[#173B56]">
            {exams.length === 0
              ? 'لا توجد مسودات محفوظة حالياً'
              : 'لا توجد مسودات مطابقة'}
          </h2>
          <p className="text-sm text-slate-500">
            {exams.length === 0
              ? 'ابدأ بإنشاء مستند جديد من الصفحة الرئيسية ثم اضغط «حفظ كمسودة» لحفظه هنا.'
              : 'جرّب البحث بكلمة أخرى للعثور على المسودة المطلوبة.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((exam) => {
            const totalMarks = calculateTotalMarks(exam.questions);
            const isActive = exam.id === activeExamId;
            const formattedDate = new Date(exam.updatedAt).toLocaleDateString(
              'ar-YE',
              {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              }
            );

            return (
              <article
                key={exam.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectExam(exam.id)}
                onKeyDown={(e) => {
                  if (
                    e.target === e.currentTarget &&
                    (e.key === 'Enter' || e.key === ' ')
                  ) {
                    e.preventDefault();
                    onSelectExam(exam.id);
                  }
                }}
                className={`bg-white rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91] ${
                  isActive
                    ? 'border-[#269B91] shadow-[0_4px_14px_rgba(38,155,145,0.1)] hover:shadow-[0_6px_18px_rgba(38,155,145,0.16)]'
                    : 'border-slate-200 hover:border-[#269B91] shadow-[0_2px_8px_rgba(23,59,86,0.04)] hover:shadow-[0_6px_18px_rgba(23,59,86,0.08)]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-base font-bold text-[#173B56] leading-snug">
                      {exam.header.examTitle || exam.title} —{' '}
                      {exam.header.subject || 'بدون مادة'}
                    </h2>
                    {isActive && (
                      <span className="text-xs font-bold text-[#006a63] shrink-0">
                        مفتوح حالياً
                      </span>
                    )}
                  </div>

                  {/* Clean unboxed metadata with typographic separators */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{exam.header.schoolName || 'مدرسة غير محددة'}</span>
                    <span aria-hidden="true">·</span>
                    <span>الصف {exam.header.grade || '—'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatNumber(exam.questions.length, exam.header.numeralSystem)}{' '}
                      أسئلة
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatNumber(totalMarks, exam.header.numeralSystem)} درجة
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formattedDate}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectExam(exam.id);
                    }}
                    className="h-9 px-4 rounded-lg bg-[#173B56] hover:bg-[#00253d] text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {isActive ? 'متابعة التحرير' : 'فتح في المحرر'}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicateExam(exam.id);
                      }}
                      aria-label={`نسخ مستند ${exam.header.subject}`}
                      className="inline-flex items-center gap-1 h-9 px-3 rounded-lg text-xs font-medium text-slate-600 hover:text-[#173B56] hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>تكرار</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteExam(exam.id);
                      }}
                      aria-label={`حذف مستند ${exam.header.subject}`}
                      className="inline-flex items-center gap-1 h-9 px-3 rounded-lg text-xs font-medium text-slate-500 hover:text-[#ba1a1a] hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {confirmDeleteAllOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-all-title"
          onClick={() => setConfirmDeleteAllOpen(false)}
          className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#00253d]/45 backdrop-blur-[2px]"
        >
          <div
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-red-50 text-[#ba1a1a] flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2
                  id="confirm-delete-all-title"
                  className="font-display text-base font-bold text-[#173B56]"
                >
                  تأكيد حذف جميع المسودات
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeleteAllOpen(false)}
                aria-label="إغلاق نافذة التأكيد"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#173B56] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-2">
              <p className="text-sm text-slate-700 leading-relaxed tabular-nums">
                هل أنت متأكد من حذف جميع المسودات المحفوظة ({exams.length})؟ لا يمكن التراجع عن هذا الإجراء بعد التنفيذ.
              </p>
            </div>

            <div className="px-6 py-4 bg-[#f7f9fb] border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteAllOpen(false)}
                className="h-9 px-4 rounded-lg border border-slate-200 bg-white hover:border-slate-300 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteAllOpen(false);
                  setSearchQuery('');
                  onDeleteAllExams();
                }}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#ba1a1a] hover:bg-red-800 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>نعم، حذف الكل</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
