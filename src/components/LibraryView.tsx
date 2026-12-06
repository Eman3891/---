import { BookOpen, CopyPlus, FileText, Search } from 'lucide-react';
import { useState } from 'react';
import { LIBRARY_EXAM_TEMPLATES } from '../data/libraryTemplates';
import { CIVIC_ED_CURRICULUM } from '../data/yemeniPresets';
import type { CurriculumUnit, ExamDocument } from '../types/exam';
import { calculateTotalMarks, formatNumber } from '../utils/examLogic';

type LibraryFilter = 'all' | 'templates' | 'curriculum';

interface LibraryViewProps {
  onUseTemplate: (templateExam: ExamDocument) => void;
  onCreateExamFromUnit: (unit: CurriculumUnit) => void;
}

export function LibraryView({
  onUseTemplate,
  onCreateExamFromUnit,
}: LibraryViewProps) {
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const query = searchQuery.trim().toLowerCase();

  const filteredTemplates =
    filter === 'curriculum'
      ? []
      : LIBRARY_EXAM_TEMPLATES.filter((tpl) => {
          if (!query) return true;
          return (
            tpl.exam.title.toLowerCase().includes(query) ||
            tpl.exam.header.subject.toLowerCase().includes(query) ||
            tpl.exam.header.grade.toLowerCase().includes(query) ||
            tpl.categoryLabel.toLowerCase().includes(query) ||
            tpl.summary.toLowerCase().includes(query)
          );
        });

  const filteredUnits =
    filter === 'templates'
      ? []
      : CIVIC_ED_CURRICULUM.filter((unit) => {
          if (!query) return true;
          return (
            unit.title.toLowerCase().includes(query) ||
            unit.semester.toLowerCase().includes(query) ||
            unit.lessons.some(
              (lesson) =>
                lesson.title.toLowerCase().includes(query) ||
                lesson.keyTopics.some((t) => t.toLowerCase().includes(query))
            )
          );
        });

  const hasResults = filteredTemplates.length > 0 || filteredUnits.length > 0;

  return (
    <main className="flex-1 max-w-[1160px] w-full mx-auto px-4 sm:px-6 py-8 space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold text-[#173B56]">
            المكتبة التعليمية
          </h1>
          <p className="text-sm text-slate-600">
            نماذج اختبارات مرجعية جاهزة ومحتوى منهجي منظم يمكنك استنساخه كبداية
            جديدة دون تعديل مسوداتك المحفوظة.
          </p>
        </div>

        {/* Segmented Category Filter */}
        <div
          role="group"
          aria-label="تصفية محتوى المكتبة"
          className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-xl gap-1"
        >
          <button
            type="button"
            onClick={() => setFilter('all')}
            aria-pressed={filter === 'all'}
            className={`h-9 px-3.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'all'
                ? 'bg-[#173B56] text-white'
                : 'text-slate-600 hover:text-[#173B56]'
            }`}
          >
            الكل
          </button>
          <button
            type="button"
            onClick={() => setFilter('templates')}
            aria-pressed={filter === 'templates'}
            className={`h-9 px-3.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'templates'
                ? 'bg-[#173B56] text-white'
                : 'text-slate-600 hover:text-[#173B56]'
            }`}
          >
            نماذج اختبارات جاهزة
          </button>
          <button
            type="button"
            onClick={() => setFilter('curriculum')}
            aria-pressed={filter === 'curriculum'}
            className={`h-9 px-3.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'curriculum'
                ? 'bg-[#173B56] text-white'
                : 'text-slate-600 hover:text-[#173B56]'
            }`}
          >
            المناهج والوحدات
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search
          className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ابحث باسم المادة أو النموذج أو الدرس..."
          aria-label="البحث في المكتبة التعليمية"
          className="w-full h-11 pr-10 pl-4 rounded-xl border border-slate-200 bg-white text-sm text-[#191c1e] placeholder:text-slate-400 focus:outline-none focus:border-[#269B91] focus:ring-2 focus:ring-[#269B91]/15"
        />
      </div>

      {!hasResults && (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <BookOpen
            className="w-10 h-10 text-slate-300 mx-auto"
            aria-hidden="true"
          />
          <h2 className="font-display text-lg font-bold text-[#173B56]">
            لا توجد نتائج مطابقة في المكتبة
          </h2>
          <p className="text-sm text-slate-500">
            جرّب البحث بكلمة أخرى أو أعد اختيار عرض الكل.
          </p>
        </div>
      )}

      {/* Section 1: Ready Exam Templates */}
      {filteredTemplates.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#173B56]">
              نماذج اختبارات جاهزة
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {filteredTemplates.length} نماذج مرجعية
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredTemplates.map((tpl) => {
              const marks = calculateTotalMarks(tpl.exam.questions);
              const sys = tpl.exam.header.numeralSystem;

              return (
                <article
                  key={tpl.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onUseTemplate(tpl.exam)}
                  onKeyDown={(e) => {
                    if (
                      e.target === e.currentTarget &&
                      (e.key === 'Enter' || e.key === ' ')
                    ) {
                      e.preventDefault();
                      onUseTemplate(tpl.exam);
                    }
                  }}
                  className="bg-white rounded-2xl border border-slate-200 hover:border-[#269B91] hover:shadow-[0_6px_18px_rgba(23,59,86,0.08)] p-5 flex flex-col justify-between gap-4 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91]"
                >
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-[#006a63]">
                      {tpl.categoryLabel}
                    </div>
                    <h3 className="font-display text-base font-bold text-[#173B56]">
                      {tpl.exam.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {tpl.summary}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums pt-1">
                      <span>{tpl.exam.header.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span>{tpl.exam.header.grade}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {formatNumber(tpl.exam.questions.length, sys)} أسئلة
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatNumber(marks, sys)} درجة</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUseTemplate(tpl.exam);
                      }}
                      className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#173B56] hover:bg-[#00253d] text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91]"
                    >
                      <CopyPlus className="w-4 h-4 text-[#269B91]" aria-hidden="true" />
                      <span>استخدام كنموذج اختبار</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Section 2: Curriculum Units & Lessons */}
      {filteredUnits.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#173B56]">
              وحدات المنهج المرجعية (التربية الوطنية — الصف التاسع)
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {filteredUnits.length} وحدات دراسية
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredUnits.map((unit) => (
              <article
                key={unit.id}
                role="button"
                tabIndex={0}
                onClick={() => onCreateExamFromUnit(unit)}
                onKeyDown={(e) => {
                  if (
                    e.target === e.currentTarget &&
                    (e.key === 'Enter' || e.key === ' ')
                  ) {
                    e.preventDefault();
                    onCreateExamFromUnit(unit);
                  }
                }}
                className="bg-white rounded-2xl border border-slate-200 hover:border-[#269B91] hover:shadow-[0_6px_18px_rgba(23,59,86,0.08)] p-5 flex flex-col justify-between gap-4 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91]"
              >
                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="text-xs text-slate-500">
                      {unit.semester} · {unit.lessons.length} دروس
                    </div>
                    <h3 className="font-display text-base font-bold text-[#173B56]">
                      {unit.title}
                    </h3>
                  </div>

                  <ul className="space-y-2 text-xs text-slate-600">
                    {unit.lessons.map((lesson) => (
                      <li
                        key={lesson.id}
                        className="flex items-start justify-between gap-3 py-1.5 border-b border-slate-100 last:border-b-0"
                      >
                        <span className="font-medium text-[#191c1e]">
                          {lesson.title}
                        </span>
                        <span className="text-slate-400 shrink-0 tabular-nums">
                          ص {lesson.pageNumber}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCreateExamFromUnit(unit);
                    }}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:bg-[#269B91] hover:border-[#269B91] hover:text-white text-[#173B56] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91]"
                  >
                    <FileText className="w-4 h-4" aria-hidden="true" />
                    <span>إعداد اختبار لهذه الوحدة</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
