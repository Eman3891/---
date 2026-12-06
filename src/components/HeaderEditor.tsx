import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  ACADEMIC_YEAR_OPTIONS,
  ACADEMIC_YEAR_OPTIONS_EN,
  COUNTRY_OPTIONS,
  COUNTRY_OPTIONS_EN,
  DIRECTORATE_OPTIONS,
  DIRECTORATE_OPTIONS_EN,
  EXAM_TITLE_OPTIONS,
  EXAM_TITLE_OPTIONS_EN,
  GRADE_OPTIONS,
  GRADE_OPTIONS_EN,
  MINISTRY_OPTIONS,
  MINISTRY_OPTIONS_EN,
  MODEL_OPTIONS,
  MODEL_OPTIONS_EN,
  SCHOOL_NAME_SUGGESTIONS,
  SCHOOL_NAME_SUGGESTIONS_EN,
  SUBJECT_OPTIONS,
} from '../data/yemeniPresets';
import type { ExamHeaderConfig, ExamTemplateDesign } from '../types/exam';
import {
  HEADER_FONT_OPTIONS,
  getHeaderFontOption,
} from '../utils/examFonts';
import { createId, getExamLanguage } from '../utils/examLogic';
import { compressEmblemImageFile } from '../utils/imageCompression';
import { cloneTemplateDesign } from '../utils/templateDesign';
import { ComboField } from './ComboField';

interface HeaderEditorProps {
  header: ExamHeaderConfig;
  templateDesign?: ExamTemplateDesign;
  onUpdateHeader: (patch: Partial<ExamHeaderConfig>) => void;
  onUpdateTemplateDesign?: (design: ExamTemplateDesign) => void;
  onChangeSubject: (subject: string) => void;
  onSaveSchoolPreset: () => void;
  onRestoreSchoolPreset?: () => void;
  hasSavedPreset: boolean;
  isPresetSynced: boolean;
  onNextStep?: () => void;
  nextStepLabel?: string;
}

export function HeaderEditor({
  header,
  templateDesign,
  onUpdateHeader,
  onUpdateTemplateDesign,
  onChangeSubject,
  onSaveSchoolPreset,
  onRestoreSchoolPreset,
  hasSavedPreset,
  isPresetSynced,
  onNextStep,
  nextStepLabel,
}: HeaderEditorProps) {
  const [expanded, setExpanded] = useState(true);
  const [isCompressingEmblem, setIsCompressingEmblem] = useState(false);
  const [emblemError, setEmblemError] = useState<string | null>(null);
  const [isCompressingSecondaryEmblem, setIsCompressingSecondaryEmblem] =
    useState(false);
  const [secondaryEmblemError, setSecondaryEmblemError] = useState<
    string | null
  >(null);
  const emblemInputRef = useRef<HTMLInputElement | null>(null);
  const secondaryEmblemInputRef = useRef<HTMLInputElement | null>(null);
  const fontDropdownRef = useRef<HTMLDivElement | null>(null);
  const [isFontMenuOpen, setIsFontMenuOpen] = useState(false);
  const examLang = getExamLanguage(header);
  const isEnglish = examLang === 'en';
  const isStepMode = typeof onNextStep === 'function';
  const isOpen = isStepMode ? true : expanded;

  useEffect(() => {
    if (!isFontMenuOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        fontDropdownRef.current &&
        !fontDropdownRef.current.contains(event.target as Node)
      ) {
        setIsFontMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsFontMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFontMenuOpen]);

  const currentHeaderFontOption = getHeaderFontOption(header.fontFamily);

  async function handleEmblemFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setEmblemError(null);
    setIsCompressingEmblem(true);
    try {
      const compressed = await compressEmblemImageFile(file);
      onUpdateHeader({
        emblemUrl: compressed.dataUrl,
        emblemAspectRatio: compressed.aspectRatio,
        showEmblem: true,
      });
    } catch (err) {
      setEmblemError(
        err instanceof Error ? err.message : 'تعذر تحميل صورة الشعار.'
      );
    } finally {
      setIsCompressingEmblem(false);
    }
  }

  async function handleSecondaryEmblemFileChange(
    e: ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !templateDesign || !onUpdateTemplateDesign) return;

    setSecondaryEmblemError(null);
    setIsCompressingSecondaryEmblem(true);
    try {
      const compressed = await compressEmblemImageFile(file);
      const next = cloneTemplateDesign(templateDesign);
      next.headerLayout.secondaryEmblemUrl = compressed.dataUrl;
      next.headerLayout.secondaryEmblemAspectRatio = compressed.aspectRatio;
      onUpdateTemplateDesign(next);
    } catch (err) {
      setSecondaryEmblemError(
        err instanceof Error ? err.message : 'تعذر تحميل صورة الشعار الثانوي.'
      );
    } finally {
      setIsCompressingSecondaryEmblem(false);
    }
  }

  return (
    <section
      aria-labelledby="header-editor-heading"
      className="bg-white rounded-2xl border border-slate-200 shadow-[0_2px_8px_rgba(23,59,86,0.04)] overflow-visible"
    >
      <div className="px-5 py-4 flex items-center justify-between gap-4 border-b border-slate-100">
        <div>
          <h2
            id="header-editor-heading"
            className="font-display text-base font-bold text-[#173B56]"
          >
            ترويسة الاختبار وبيانات المدرسة
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {header.schoolName || 'لم تُحدد المدرسة'} · {header.subject || 'المادة'} ·{' '}
            {header.grade || '—'} · {isEnglish ? 'English (LTR)' : 'العربية (RTL)'}
          </p>
        </div>

        {!isStepMode && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#173B56] hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{expanded ? 'إخفاء البيانات' : 'تعديل الترويسة'}</span>
            {expanded ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {isOpen && (
        <div className="p-5 space-y-5">
          {/* Group 1 (يمين الترويسة): بيانات الدولة، الوزارة، المديرية، المدرسة */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
              <span className="w-2 h-2 rounded-full bg-[#269B91]" />
              <span className="text-xs font-bold text-[#173B56]">
                بيانات الجهة والمدرسة (الجانب الأيمن)
              </span>
            </div>
            {/* Row 1: Country & Ministry Dropdowns */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ComboField
                id="exam-country-input"
                label="الترويسة العليا (الدولة)"
                value={header.country}
                onChange={(val) => onUpdateHeader({ country: val })}
                options={isEnglish ? COUNTRY_OPTIONS_EN : COUNTRY_OPTIONS}
                placeholder={
                  isEnglish ? 'Republic of Yemen' : 'الجمهورية اليمنية'
                }
                dir={isEnglish ? 'ltr' : 'rtl'}
              />
              <ComboField
                id="exam-ministry-input"
                label="الجهة / الوزارة"
                value={header.ministry}
                onChange={(val) => onUpdateHeader({ ministry: val })}
                options={isEnglish ? MINISTRY_OPTIONS_EN : MINISTRY_OPTIONS}
                placeholder={
                  isEnglish ? 'Ministry of Education' : 'وزارة التربية والتعليم'
                }
                dir={isEnglish ? 'ltr' : 'rtl'}
              />
            </div>

            {/* Row 2: Directorate & School */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ComboField
                label="المحافظة / المديرية"
                value={header.directorate}
                onChange={(val) => onUpdateHeader({ directorate: val })}
                options={isEnglish ? DIRECTORATE_OPTIONS_EN : DIRECTORATE_OPTIONS}
                placeholder={
                  isEnglish
                    ? "Old Sana'a Directorate"
                    : 'مثال: مديرية صنعاء القديمة'
                }
              />
              <ComboField
                label="اسم المدرسة"
                value={header.schoolName}
                onChange={(val) => onUpdateHeader({ schoolName: val })}
                options={
                  isEnglish
                    ? SCHOOL_NAME_SUGGESTIONS_EN
                    : SCHOOL_NAME_SUGGESTIONS
                }
                placeholder={
                  isEnglish ? 'Al-Shaima School' : 'اكتب اسم المدرسة أو اختره'
                }
                required
              />
            </div>
          </div>

          {/* Group 2 (وسط الترويسة): نوع الاختبار، العام الدراسي، والشعار */}
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
              <span className="w-2 h-2 rounded-full bg-[#269B91]" />
              <span className="text-xs font-bold text-[#173B56]">
                بيانات الاختبار والشعار (منتصف الترويسة)
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ComboField
                label="نوع / عنوان الاختبار"
                value={header.examTitle}
                onChange={(val) => onUpdateHeader({ examTitle: val })}
                options={isEnglish ? EXAM_TITLE_OPTIONS_EN : EXAM_TITLE_OPTIONS}
                placeholder={
                  isEnglish
                    ? 'First Term Final Exam'
                    : 'مثال: اختبار نهاية الفصل الدراسي الأول'
                }
              />
              <ComboField
                label="العام الدراسي"
                value={header.academicYear}
                onChange={(val) => onUpdateHeader({ academicYear: val })}
                options={
                  isEnglish ? ACADEMIC_YEAR_OPTIONS_EN : ACADEMIC_YEAR_OPTIONS
                }
                placeholder={
                  isEnglish ? 'Academic Year 2026 - 2027' : '١٤٤٨هـ - ٢٠٢٧م'
                }
              />
            </div>

            {/* حقل تحديد نوع خط الترويسة (خطوط عربية مناسبة للترويسات) */}
            <div ref={fontDropdownRef} className="relative min-w-0">
              <label
                htmlFor="header-font-select-btn"
                className="block text-xs font-bold text-[#173B56] mb-1.5"
              >
                نوع خط الترويسة (خطوط عربية مناسبة للترويسات الرسمية)
              </label>
              <div className="relative">
                <button
                  id="header-font-select-btn"
                  type="button"
                  onClick={() => setIsFontMenuOpen((prev) => !prev)}
                  aria-haspopup="listbox"
                  aria-expanded={isFontMenuOpen}
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#269B91] flex items-center justify-between gap-2 text-xs font-bold text-[#173B56] transition-all cursor-pointer shadow-xs focus:outline-none focus:border-[#269B91] focus:ring-2 focus:ring-[#269B91]/15"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      style={{
                        fontFamily: currentHeaderFontOption.fontCss || undefined,
                      }}
                      className="w-7 h-7 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-center text-sm font-bold text-[#173B56] shrink-0"
                      aria-hidden="true"
                    >
                      {currentHeaderFontOption.id === 'ruqaa' ? 'خط' : 'أب'}
                    </span>
                    <div className="min-w-0 text-start">
                      <span
                        style={{
                          fontFamily: currentHeaderFontOption.fontCss || undefined,
                        }}
                        className="truncate block text-xs font-bold"
                      >
                        {currentHeaderFontOption.label}
                      </span>
                      <span className="text-[10px] text-slate-500 font-normal truncate block">
                        {currentHeaderFontOption.desc}
                      </span>
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 shrink-0 ${
                      isFontMenuOpen ? 'rotate-180 text-[#269B91]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isFontMenuOpen && (
                  <ul
                    role="listbox"
                    aria-label="خيارات نوع خط الترويسة"
                    className="absolute z-30 mt-1 w-full max-h-72 overflow-y-auto bg-white rounded-xl border border-slate-200 shadow-xl py-1 focus:outline-none"
                  >
                    {HEADER_FONT_OPTIONS.map((fontOpt) => {
                      const isSelected =
                        (header.fontFamily ?? 'default') === fontOpt.id;
                      const previewStyle = fontOpt.fontCss
                        ? { fontFamily: fontOpt.fontCss }
                        : undefined;
                      return (
                        <li
                          key={fontOpt.id}
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            onUpdateHeader({ fontFamily: fontOpt.id });
                            setIsFontMenuOpen(false);
                          }}
                          className={`px-3 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer transition-colors border-b border-slate-100 last:border-b-0 ${
                            isSelected
                              ? 'bg-[#269B91]/10 text-[#006a63]'
                              : 'hover:bg-slate-50 text-[#173B56]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              style={previewStyle}
                              className={`w-8 h-8 rounded-lg border flex items-center justify-center text-sm font-bold shrink-0 ${
                                isSelected
                                  ? 'bg-white border-[#269B91]/40 text-[#006a63]'
                                  : 'bg-slate-50 border-slate-200 text-[#173B56]'
                              }`}
                              aria-hidden="true"
                            >
                              {fontOpt.id === 'ruqaa' ? 'خط' : 'أب'}
                            </span>
                            <div className="min-w-0">
                              <div
                                style={previewStyle}
                                className={`text-xs font-bold leading-snug truncate ${
                                  isSelected ? 'text-[#006a63]' : 'text-[#173B56]'
                                }`}
                              >
                                {fontOpt.label}
                              </div>
                              <div className="text-[10px] text-slate-500 leading-tight mt-0.5 truncate">
                                {fontOpt.desc}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              style={previewStyle}
                              className="text-[11px] text-slate-600 hidden sm:inline"
                              aria-hidden="true"
                            >
                              {fontOpt.sampleText}
                            </span>
                            {isSelected && (
                              <Check
                                className="w-3.5 h-3.5 text-[#006a63] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            {/* خيارات الشعار الرسمي في منتصف الترويسة */}
            <div className="p-3 rounded-xl bg-[#f7f9fb] border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={header.showEmblem}
                  onChange={(e) =>
                    onUpdateHeader({ showEmblem: e.target.checked })
                  }
                  className="w-4 h-4 rounded accent-[#269B91] cursor-pointer"
                />
                <span className="font-bold text-[#173B56]">
                  إظهار الشعار الرسمي في منتصف الترويسة
                </span>
              </label>

              <div className="inline-flex flex-wrap items-center gap-2">
                <input
                  ref={emblemInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleEmblemFileChange}
                  className="hidden"
                  aria-label="اختيار صورة شعار جديدة"
                />
                <img
                  src={header.emblemUrl || '/assets/aistudio/____3_3550f6a3.jpg'}
                  alt="معاينة الشعار الحالي"
                  className={`w-7 h-7 object-contain rounded-md border border-slate-200 bg-white p-0.5 shrink-0 transition-opacity ${
                    header.showEmblem ? 'opacity-100' : 'opacity-45'
                  }`}
                />
                <button
                  type="button"
                  disabled={isCompressingEmblem}
                  onClick={() => emblemInputRef.current?.click()}
                  title="اختيار صورة شعار بديلة مع تصغيرها تلقائياً لتناسب مساحة الترويسة"
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#269B91] hover:text-[#006a63] text-xs font-bold text-[#173B56] transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                >
                  {isCompressingEmblem ? (
                    <Loader2
                      className="w-3.5 h-3.5 animate-spin text-[#269B91]"
                      aria-hidden="true"
                    />
                  ) : (
                    <ImagePlus
                      className="w-3.5 h-3.5 text-[#269B91]"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {isCompressingEmblem ? 'جاري التصغير...' : 'تغيير الشعار'}
                  </span>
                </button>
                {header.emblemUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setEmblemError(null);
                      onUpdateHeader({
                        emblemUrl: undefined,
                        emblemAspectRatio: undefined,
                      });
                    }}
                    title="إعادة الشعار الرسمي الافتراضي"
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-slate-300 text-[11px] font-bold text-slate-600 hover:text-[#173B56] transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>الافتراضي</span>
                  </button>
                )}
                {emblemError && (
                  <span className="text-[11px] font-medium text-red-600">
                    {emblemError}
                  </span>
                )}
              </div>
            </div>

            {templateDesign && onUpdateTemplateDesign && (
              <div className="p-3 rounded-xl bg-[#f7f9fb] border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="block text-xs font-bold text-[#173B56]">
                    الشعار الثانوي (الجانب المقابل في الترويسة — اختياري)
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    يظهر في الجهة المقابلة للشعار الرئيسي في القوالب ذات الشعارين
                  </span>
                </div>

                <div className="inline-flex flex-wrap items-center gap-2">
                  <input
                    ref={secondaryEmblemInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleSecondaryEmblemFileChange}
                    className="hidden"
                    aria-label="اختيار صورة الشعار الثانوي"
                  />
                  {templateDesign.headerLayout.secondaryEmblemUrl && (
                    <img
                      src={templateDesign.headerLayout.secondaryEmblemUrl}
                      alt="معاينة الشعار الثانوي"
                      className="w-7 h-7 object-contain rounded-md border border-slate-200 bg-white p-0.5 shrink-0"
                    />
                  )}
                  <button
                    type="button"
                    disabled={isCompressingSecondaryEmblem}
                    onClick={() => secondaryEmblemInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#269B91] hover:text-[#006a63] text-xs font-bold text-[#173B56] transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                  >
                    {isCompressingSecondaryEmblem ? (
                      <Loader2
                        className="w-3.5 h-3.5 animate-spin text-[#269B91]"
                        aria-hidden="true"
                      />
                    ) : (
                      <ImagePlus
                        className="w-3.5 h-3.5 text-[#269B91]"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {isCompressingSecondaryEmblem
                        ? 'جاري التصغير...'
                        : templateDesign.headerLayout.secondaryEmblemUrl
                          ? 'تغيير الشعار الثانوي'
                          : 'إضافة شعار ثانوي'}
                    </span>
                  </button>
                  {templateDesign.headerLayout.secondaryEmblemUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setSecondaryEmblemError(null);
                        const next = cloneTemplateDesign(templateDesign);
                        next.headerLayout.secondaryEmblemUrl = undefined;
                        next.headerLayout.secondaryEmblemAspectRatio =
                          undefined;
                        onUpdateTemplateDesign(next);
                      }}
                      title="إزالة الشعار الثانوي"
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-rose-300 text-[11px] font-bold text-slate-600 hover:text-rose-600 transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      <span>إزالة</span>
                    </button>
                  )}
                  {secondaryEmblemError && (
                    <span className="text-[11px] font-medium text-red-600">
                      {secondaryEmblemError}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Group 3 (يسار الترويسة): المادة، الصف، النموذج */}
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-1.5">
              <span className="w-2 h-2 rounded-full bg-[#269B91]" />
              <span className="text-xs font-bold text-[#173B56]">
                بيانات المادة والصف (الجانب الأيسر)
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <ComboField
                label="المادة الدراسية"
                value={header.subject}
                onChange={onChangeSubject}
                options={SUBJECT_OPTIONS}
                placeholder="مثال: الرياضيات أو العلوم"
                required
              />
              <ComboField
                label="الصف الدراسي"
                value={header.grade}
                onChange={(val) => onUpdateHeader({ grade: val })}
                options={isEnglish ? GRADE_OPTIONS_EN : GRADE_OPTIONS}
                placeholder={isEnglish ? 'Grade 9' : 'مثال: التاسع'}
                required
              />
              <ComboField
                label="النموذج"
                value={header.modelLabel}
                onChange={(val) => onUpdateHeader({ modelLabel: val })}
                options={isEnglish ? MODEL_OPTIONS_EN : MODEL_OPTIONS}
                placeholder={isEnglish ? '( A )' : '( ١ )'}
              />
            </div>
          </div>

          {templateDesign && onUpdateTemplateDesign && (
            <div className="space-y-3.5 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#269B91]" />
                  <span className="text-xs font-bold text-[#173B56]">
                    حقول بيانات الطالب وعبارة الترويسة المستوردة
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = cloneTemplateDesign(templateDesign);
                    next.headerLayout.studentFields.push({
                      id: createId('sf'),
                      label: isEnglish ? 'Field' : 'حقل جديد',
                      value: '',
                      showDottedLine: true,
                    });
                    onUpdateTemplateDesign(next);
                  }}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:border-[#269B91] text-[11px] font-bold text-[#173B56] cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-[#269B91]" aria-hidden="true" />
                  <span>إضافة حقل</span>
                </button>
              </div>

              <div>
                <label
                  htmlFor="template-opening-phrase-input"
                  className="block text-xs font-bold text-[#173B56] mb-1"
                >
                  العبارة الافتتاحية في أعلى الترويسة (اختياري)
                </label>
                <input
                  id="template-opening-phrase-input"
                  type="text"
                  dir={isEnglish ? 'ltr' : 'rtl'}
                  value={templateDesign.openingPhrase ?? ''}
                  onChange={(e) => {
                    const next = cloneTemplateDesign(templateDesign);
                    next.openingPhrase = e.target.value;
                    onUpdateTemplateDesign(next);
                  }}
                  placeholder={
                    isEnglish
                      ? 'Optional opening phrase'
                      : 'اتركه فارغاً إذا لم يوجد في القالب (مثل: بسم الله الرحمن الرحيم)'
                  }
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-[#191c1e] focus:outline-none focus:border-[#269B91]"
                />
              </div>

              {templateDesign.headerLayout.studentFields.length > 0 && (
                <div className="space-y-2">
                  {templateDesign.headerLayout.studentFields.map(
                    (field, fIdx) => (
                      <div
                        key={field.id}
                        className="grid grid-cols-12 gap-2 items-center p-2 rounded-lg bg-[#f7f9fb] border border-slate-200"
                      >
                        <input
                          type="text"
                          value={field.label}
                          onChange={(e) => {
                            const next = cloneTemplateDesign(templateDesign);
                            next.headerLayout.studentFields[fIdx].label =
                              e.target.value;
                            onUpdateTemplateDesign(next);
                          }}
                          placeholder="اسم الحقل"
                          className="col-span-4 h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-bold text-[#173B56] focus:outline-none focus:border-[#269B91]"
                        />
                        <input
                          type="text"
                          value={field.value}
                          onChange={(e) => {
                            const next = cloneTemplateDesign(templateDesign);
                            next.headerLayout.studentFields[fIdx].value =
                              e.target.value;
                            onUpdateTemplateDesign(next);
                          }}
                          placeholder="القيمة أو اتركه فارغاً للطالب"
                          className="col-span-5 h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-[#191c1e] focus:outline-none focus:border-[#269B91]"
                        />
                        <label
                          title="إظهار نقاط فارغة لكتابة الطالب"
                          className="col-span-2 inline-flex items-center justify-center gap-1 text-[11px] font-medium text-slate-600 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(field.showDottedLine)}
                            onChange={(e) => {
                              const next = cloneTemplateDesign(templateDesign);
                              next.headerLayout.studentFields[
                                fIdx
                              ].showDottedLine = e.target.checked;
                              onUpdateTemplateDesign(next);
                            }}
                            className="w-3.5 h-3.5 rounded accent-[#269B91]"
                          />
                          <span className="truncate">نقاط</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const next = cloneTemplateDesign(templateDesign);
                            next.headerLayout.studentFields =
                              next.headerLayout.studentFields.filter(
                                (_, idx) => idx !== fIdx
                              );
                            onUpdateTemplateDesign(next);
                          }}
                          aria-label="حذف الحقل"
                          className="col-span-1 inline-flex items-center justify-center h-8 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          )}

          {/* Group 4 (أسفل الترويسة): عبارة توجيه الورقة */}
          <div className="pt-2 border-t border-slate-100">
            <label
              htmlFor="exam-instruction-input"
              className="block text-xs font-bold text-[#173B56] mb-1.5"
            >
              عبارة توجيه الورقة (رأس جدول الأسئلة)
            </label>
            <input
              id="exam-instruction-input"
              type="text"
              dir={isEnglish ? 'ltr' : 'rtl'}
              value={header.instructionText}
              onChange={(e) =>
                onUpdateHeader({ instructionText: e.target.value })
              }
              placeholder={
                isEnglish
                  ? 'Answer all the following questions:'
                  : 'أجب عن جميع الأسئلة الآتية:'
              }
              className="w-full h-11 px-3.5 rounded-lg border border-slate-200 bg-white text-sm text-[#191c1e] focus:outline-none focus:border-[#269B91] focus:ring-2 focus:ring-[#269B91]/15 transition-colors"
            />
          </div>

          {/* حفظ واستعادة بيانات الترويسة الافتراضية */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
            <span className="text-xs text-slate-500">
              حفظ بيانات الترويسة الحالية كإعداد افتراضي للاختبارات الجديدة
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSaveSchoolPreset}
                aria-pressed={isPresetSynced}
                title={
                  isPresetSynced
                    ? 'جميع بيانات الترويسة الحالية محفوظة ومطابقة للإعداد الافتراضي'
                    : 'حفظ جميع بيانات الترويسة الحالية لتُطبّق تلقائياً في كل اختبار جديد'
                }
                className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border text-xs font-bold transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer ${
                  isPresetSynced
                    ? 'border-[#269B91]/50 bg-[#269B91]/10 text-[#006a63]'
                    : hasSavedPreset
                      ? 'border-[#269B91] bg-white hover:bg-[#269B91] text-[#173B56] hover:text-white'
                      : 'border-slate-200 bg-white hover:border-[#269B91] text-[#173B56] hover:text-[#006a63]'
                }`}
              >
                {isPresetSynced ? (
                  <>
                    <Check
                      className="w-3.5 h-3.5 text-[#006a63]"
                      aria-hidden="true"
                    />
                    <span>الترويسة محفوظة ومطابقة</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {hasSavedPreset
                        ? 'تحديث الترويسة المحفوظة'
                        : 'حفظ بيانات الترويسة افتراضياً'}
                    </span>
                  </>
                )}
              </button>

              {hasSavedPreset && !isPresetSynced && onRestoreSchoolPreset && (
                <button
                  type="button"
                  onClick={onRestoreSchoolPreset}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:border-[#173B56] hover:bg-white text-xs font-bold text-[#173B56] transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw
                    className="w-3.5 h-3.5 text-[#269B91]"
                    aria-hidden="true"
                  />
                  <span>استعادة المحفوظة</span>
                </button>
              )}
            </div>
          </div>

          {onNextStep && (
            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={onNextStep}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#173B56] hover:bg-[#00253d] text-white text-xs sm:text-sm font-bold transition-all duration-150 active:scale-[0.98] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91]"
              >
                <span>{nextStepLabel ?? 'التالي: الانتقال إلى الأسئلة'}</span>
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
