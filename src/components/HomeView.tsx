import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpenCheck,
  CalendarDays,
  ClipboardList,
  Clock,
  FileSpreadsheet,
  FileText,
  FileUp,
  PenLine,
  ScanSearch,
  X,
} from 'lucide-react';
import {
  TEACHER_SERVICES_CATALOG,
  type TeacherServiceId,
} from '../data/servicesCatalog';
import type {
  ApplyReadyTemplateOptions,
  ExamDocument,
} from '../types/exam';
import { formatNumber } from '../utils/examLogic';
import { ReadyTemplateImporter } from './ReadyTemplateImporter';

interface HomeViewProps {
  activeExam: ExamDocument;
  savedCount: number;
  onOpenExamBuilder: () => void;
  onStartManualExam: () => void;
  onStartAutoExam: () => void;
  onStartReadyTemplateExam: (options: ApplyReadyTemplateOptions) => void;
}

const SERVICE_ICONS: Record<TeacherServiceId, typeof FileText> = {
  lesson_prep: BookOpenCheck,
  exam_builder: FileText,
  study_plan: CalendarDays,
  timetable: Clock,
  records_sheets: FileSpreadsheet,
  certificate_design: Award,
};

const HERO_BANNER_SRC =
  '/assets/aistudio/___________________________________8dd630d4.png';

export function HomeView({
  activeExam,
  savedCount,
  onOpenExamBuilder,
  onStartManualExam,
  onStartAutoExam,
  onStartReadyTemplateExam,
}: HomeViewProps) {
  const sys = activeExam.header.numeralSystem;
  const [bannerError, setBannerError] = useState(false);
  const [examModeModalOpen, setExamModeModalOpen] = useState(false);
  const [examModalStep, setExamModalStep] = useState<'choose' | 'ready_template'>(
    'choose'
  );

  function openExamModeModal() {
    setExamModalStep('choose');
    setExamModeModalOpen(true);
  }

  function closeExamModeModal() {
    setExamModeModalOpen(false);
    setExamModalStep('choose');
  }

  useEffect(() => {
    if (!examModeModalOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        closeExamModeModal();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [examModeModalOpen]);

  return (
    <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Welcome Cover Banner */}
      <section
        aria-label="غلاف منصة مُعين"
        className="rounded-2xl border border-slate-200 bg-white shadow-[0_4px_16px_rgba(23,59,86,0.06)] overflow-hidden"
      >
        {!bannerError ? (
          <img
            src={HERO_BANNER_SRC}
            alt="مُعين — مساعد المعلم الذكي: منهجك .. خطتك .. اختبارك .. بذكاء وسهولة"
            referrerPolicy="no-referrer"
            onError={() => setBannerError(true)}
            className="w-full h-auto block"
          />
        ) : (
          <div className="px-6 py-10 bg-gradient-to-l from-[#173B56]/5 via-white to-[#269B91]/10 flex flex-col items-center justify-center text-center gap-2">
            <div className="font-display text-2xl sm:text-3xl font-bold text-[#173B56]">
              مُعين — مساعد المعلم الذكي
            </div>
            <p className="text-sm text-slate-600">
              منهجك .. خطتك .. اختبارك .. بذكاء وسهولة
            </p>
          </div>
        )}
      </section>

      {/* Intro Bar */}
      <section className="pb-6 border-b border-slate-200">
        <div className="space-y-2 max-w-2xl">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#173B56] [text-wrap:balance]">
            حقيبة المعلم الذكية
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            ابدأ من خدمة إعداد الاختبارات المفعّلة حالياً، بينما يتم تجهيز بقية
            الأدوات التعليمية اليومية تباعاً في التحديثات القادمة.
          </p>
        </div>
      </section>

      {/* 6 Service Cards Grid */}
      <section aria-label="الخدمات التعليمية">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {TEACHER_SERVICES_CATALOG.map((service) => {
            const Icon = SERVICE_ICONS[service.id];
            const isActive = service.status === 'active';

            if (isActive) {
              return (
                <article
                  key={service.id}
                  role="button"
                  tabIndex={0}
                  onClick={openExamModeModal}
                  onKeyDown={(e) => {
                    if (
                      e.target === e.currentTarget &&
                      (e.key === 'Enter' || e.key === ' ')
                    ) {
                      e.preventDefault();
                      openExamModeModal();
                    }
                  }}
                  className="bg-white rounded-2xl border border-[#269B91]/60 hover:border-[#269B91] shadow-[0_4px_16px_rgba(23,59,86,0.06)] hover:shadow-[0_6px_20px_rgba(23,59,86,0.1)] p-6 flex flex-col justify-between gap-6 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91]"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-11 h-11 rounded-xl bg-[#173B56] text-white flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5 text-[#269B91]" aria-hidden="true" />
                      </div>
                      <span className="text-xs font-bold text-[#006a63] tabular-nums">
                        متاح الآن · {formatNumber(savedCount, sys)} مسودات
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <h2 className="font-display text-lg font-bold text-[#173B56]">
                        {service.title}
                      </h2>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {service.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      {service.highlights.map((item, idx) => (
                        <span key={item} className="inline-flex items-center gap-2">
                          {idx > 0 && <span aria-hidden="true">·</span>}
                          <span>{item}</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openExamModeModal();
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-[#173B56] hover:bg-[#00253d] text-white text-sm font-bold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91]"
                    >
                      <span>فتح إعداد الاختبار</span>
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            }

            return (
              <article
                key={service.id}
                aria-disabled="true"
                className="bg-white/80 rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-6 select-none"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-bold text-slate-500">
                      قريباً
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="font-display text-lg font-bold text-slate-700">
                      {service.title}
                    </h2>
                    <p className="text-sm text-slate-500 leading-relaxed">
                      {service.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                    {service.highlights.map((item, idx) => (
                      <span key={item} className="inline-flex items-center gap-2">
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <span>{item}</span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>قيد التجهيز — غير مفعّل بعد</span>
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Active Draft Context Strip */}
      {savedCount > 0 && (
        <section
          role="button"
          tabIndex={0}
          onClick={onOpenExamBuilder}
          onKeyDown={(e) => {
            if (
              e.target === e.currentTarget &&
              (e.key === 'Enter' || e.key === ' ')
            ) {
              e.preventDefault();
              onOpenExamBuilder();
            }
          }}
          className="bg-white rounded-2xl border border-slate-200 hover:border-[#269B91] hover:shadow-[0_4px_14px_rgba(23,59,86,0.08)] p-5 flex flex-wrap items-center justify-between gap-4 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91]"
        >
          <div className="space-y-1">
            <div className="text-xs text-slate-500">المسودة النشطة حالياً</div>
            <div className="font-display text-base font-bold text-[#173B56]">
              {activeExam.header.examTitle || 'اختبار'} —{' '}
              {activeExam.header.subject || 'بدون مادة'}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
              <span>{activeExam.header.schoolName}</span>
              <span aria-hidden="true">·</span>
              <span>الصف {activeExam.header.grade}</span>
              <span aria-hidden="true">·</span>
              <span>{formatNumber(activeExam.questions.length, sys)} أسئلة رئيسية</span>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenExamBuilder();
            }}
            className="h-10 px-4 rounded-lg bg-[#269B91] hover:bg-[#006a63] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91]"
          >
            متابعة التحرير
          </button>
        </section>
      )}

      {/* Exam Mode Selection Modal */}
      {examModeModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="exam-mode-modal-title"
          onClick={closeExamModeModal}
          className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#00253d]/45 backdrop-blur-[2px]"
        >
          <div
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {examModalStep === 'ready_template' && (
                  <button
                    type="button"
                    onClick={() => setExamModalStep('choose')}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:border-[#269B91] text-xs font-bold text-[#173B56] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>رجوع</span>
                  </button>
                )}
                <div className="min-w-0">
                  <h2
                    id="exam-mode-modal-title"
                    className="font-display text-lg font-bold text-[#173B56] truncate"
                  >
                    {examModalStep === 'ready_template'
                      ? 'إضافة قالب جاهز (فحص واستيراد ملف)'
                      : 'اختر طريقة إعداد الاختبار'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {examModalStep === 'ready_template'
                      ? 'ارفع نموذج اختبار جاهزاً بصيغة PDF أو Word (.docx) أو صورة ليفحص التطبيق تصميمه وترويسته وأسئلته ويتيح لك تعديلها بالكامل.'
                      : 'حدد ما إذا كنت تفضل إنشاء الاختبار يدوياً، أو توليده آلياً، أو استيراد قالب جاهز قابل للتحرير.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeExamModeModal}
                aria-label="إغلاق نافذة اختيار طريقة إعداد الاختبار"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#173B56] hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {examModalStep === 'choose' ? (
              <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <button
                  type="button"
                  onClick={() => {
                    closeExamModeModal();
                    onStartManualExam();
                  }}
                  className="group text-right p-5 rounded-xl border border-slate-200 hover:border-[#173B56] bg-[#f7f9fb] hover:bg-white transition-all flex flex-col justify-between gap-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173B56]"
                >
                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-xl bg-[#173B56] text-white flex items-center justify-center">
                      <PenLine className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <div className="font-display text-base font-bold text-[#173B56]">
                        اختبار يدوي
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        إعداد الترويسة وإضافة الأسئلة وتنسيقها بنفسك مع معاينة مباشرة لورقة الاختبار.
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#173B56]">
                    <span>البدء يدوياً</span>
                    <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    closeExamModeModal();
                    onStartAutoExam();
                  }}
                  className="group text-right p-5 rounded-xl border border-[#269B91]/50 hover:border-[#269B91] bg-[#269B91]/5 hover:bg-white transition-all flex flex-col justify-between gap-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91]"
                >
                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-xl bg-[#269B91] text-white flex items-center justify-center">
                      <FileUp className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <div className="font-display text-base font-bold text-[#173B56]">
                        اختبار آلي
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        رفع ملف مرجعي (PDF أو Word أو صورة) لتوليد الأسئلة ونموذج الإجابة تلقائياً.
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#006a63]">
                    <span>البدء بالذكاء الاصطناعي</span>
                    <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                  </span>
                </button>

                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="text-right p-5 rounded-xl border border-slate-200 bg-slate-50/80 opacity-80 transition-all flex flex-col justify-between gap-4 cursor-not-allowed select-none"
                >
                  <div className="space-y-3 w-full">
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-11 h-11 rounded-xl bg-slate-200 text-slate-500 flex items-center justify-center shrink-0">
                        <ScanSearch className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <span className="text-xs font-bold text-slate-500">
                        قريباً
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="font-display text-base font-bold text-slate-700">
                        إضافة قالب جاهز
                      </div>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        ارفع نموذج اختبار (PDF أو Word أو صورة) لفحصه وإنتاج قالب قابل للتحرير بنفس التصميم.
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400">
                    <span>قريباً</span>
                  </span>
                </button>
              </div>
            ) : (
              <div className="p-6 overflow-y-auto">
                <ReadyTemplateImporter
                  embeddedInModal
                  existingQuestionCount={0}
                  onApplyTemplate={(options) => {
                    closeExamModeModal();
                    onStartReadyTemplateExam(options);
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
