import { ArrowLeft, Check, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  ExamDocument,
  ExamFontFamily,
  ExamHeaderConfig,
  ExamLanguage,
  ExamPageBorderStyle,
  ExamPageOrientation,
  ExamTemplateDesign,
  NumeralSystem,
  StudentGender,
} from '../types/exam';
import {
  DEFAULT_EXAM_FONT_FAMILY,
  FORMAL_EXAM_FONT_OPTIONS,
  getExamFontOption,
} from '../utils/examFonts';
import { formatNumber, getExamLanguage } from '../utils/examLogic';
import { TemplateDesignCustomizer } from './TemplateDesignCustomizer';

const BORDER_OPTIONS = [
  {
    id: 'double',
    label: 'مزدوج رسمي',
    desc: 'إطار ثنائي رسمي معتمد',
    borderBox: 'border-2 border-double border-black',
  },
  {
    id: 'single',
    label: 'بسيط متصل',
    desc: 'إطار كلاسيكي أحادي',
    borderBox: 'border border-black',
  },
  {
    id: 'thick',
    label: 'عريض بارز',
    desc: 'خط أسود بارز ومتين',
    borderBox: 'border-2 border-black',
  },
  {
    id: 'none',
    label: 'بدون إطار',
    desc: 'صفحة حرة بدون برواز',
    borderBox: 'border border-dashed border-slate-300',
  },
] as const;

interface PageSetupEditorProps {
  exam: ExamDocument;
  includeAnswerKey: boolean;
  onUpdateHeader: (patch: Partial<ExamHeaderConfig>) => void;
  onChangeLanguage: (language: ExamLanguage) => void;
  onChangeGender: (gender: StudentGender) => void;
  onToggleAnswerKey: (val: boolean) => void;
  onChangePageOrientation?: (orientation: ExamPageOrientation) => void;
  onChangePageBorderStyle?: (borderStyle: ExamPageBorderStyle) => void;
  onChangePageFontFamily?: (fontFamily: ExamFontFamily) => void;
  onChangePageFontSize?: (size: number) => void;
  showFontSize?: boolean;
  onChangeTemplateDesign?: (design: ExamTemplateDesign | undefined) => void;
  onNextStep?: () => void;
  nextStepLabel?: string;
}

export function PageSetupEditor({
  exam,
  includeAnswerKey,
  onUpdateHeader,
  onChangeLanguage,
  onChangeGender,
  onToggleAnswerKey,
  onChangePageOrientation,
  onChangePageBorderStyle,
  onChangePageFontFamily,
  onChangePageFontSize,
  showFontSize = true,
  onChangeTemplateDesign,
  onNextStep,
  nextStepLabel,
}: PageSetupEditorProps) {
  const { header } = exam;
  const examLang = getExamLanguage(header);
  const isEnglish = examLang === 'en';
  const sys = isEnglish ? 'western' : header.numeralSystem;
  const currentFontSize =
    exam.pageFontSize ??
    exam.templateDesign?.typographyAndSpacing.baseFontSizePx ??
    13.5;
  const orientation = exam.pageOrientation ?? 'portrait';
  const borderStyle = exam.pageBorderStyle ?? 'single';
  const fontFamily = exam.pageFontFamily ?? DEFAULT_EXAM_FONT_FAMILY;
  const [isBorderMenuOpen, setIsBorderMenuOpen] = useState(false);
  const [isFontMenuOpen, setIsFontMenuOpen] = useState(false);
  const borderDropdownRef = useRef<HTMLDivElement>(null);
  const fontDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isBorderMenuOpen && !isFontMenuOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        isBorderMenuOpen &&
        borderDropdownRef.current &&
        !borderDropdownRef.current.contains(event.target as Node)
      ) {
        setIsBorderMenuOpen(false);
      }
      if (
        isFontMenuOpen &&
        fontDropdownRef.current &&
        !fontDropdownRef.current.contains(event.target as Node)
      ) {
        setIsFontMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsBorderMenuOpen(false);
        setIsFontMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isBorderMenuOpen, isFontMenuOpen]);

  const currentBorderOption =
    BORDER_OPTIONS.find((b) => b.id === borderStyle) ?? BORDER_OPTIONS[0];
  const currentFontOption = getExamFontOption(fontFamily);

  return (
    <section
      aria-labelledby="page-setup-heading"
      className="bg-white rounded-2xl border border-slate-200 shadow-[0_2px_8px_rgba(23,59,86,0.04)] overflow-visible"
    >
      <div className="px-5 py-4 border-b border-slate-100">
        <h2
          id="page-setup-heading"
          className="font-display text-base font-bold text-[#173B56]"
        >
          إعداد الصفحة وخيارات الورقة
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          {isEnglish ? 'English (LTR)' : 'العربية (RTL)'} ·{' '}
          {!isEnglish && header.numeralSystem === 'arabic_indic'
            ? 'أرقام عربية (١، ٢)'
            : 'أرقام إنجليزية (1, 2)'}{' '}
          · {orientation === 'landscape' ? 'أفقي (عرضي)' : 'عمودي'} ·{' '}
          {borderStyle === 'double'
            ? 'إطار مزدوج'
            : borderStyle === 'thick'
              ? 'إطار عريض'
              : borderStyle === 'none'
                ? 'بدون إطار'
                : 'إطار متصل'}{' '}
          · خط: {currentFontOption.shortLabel}
          {showFontSize ? ` · حجم: ${formatNumber(currentFontSize, sys)}pt` : ''}
          {includeAnswerKey ? ' · مع نموذج إجابة' : ''}
        </p>
      </div>

      <div className="p-5 space-y-5">
        {/* Row 1: Paper Dimensions & Border (اتجاه الورقة وحدود الصفحة) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="min-w-0">
            <span className="block text-xs font-bold text-[#173B56] mb-1.5">
              اتجاه الورقة (A4)
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onChangePageOrientation?.('portrait')}
                aria-pressed={orientation === 'portrait'}
                className={`inline-flex items-center justify-center gap-1.5 h-9 px-2 rounded-md text-xs font-bold transition-all duration-150 active:scale-[0.98] truncate cursor-pointer ${
                  orientation === 'portrait'
                    ? 'bg-white text-[#173B56] shadow-sm'
                    : 'text-slate-600 hover:text-[#173B56]'
                }`}
              >
                <svg
                  className="w-3.5 h-3.5 shrink-0"
                  viewBox="0 0 16 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  aria-hidden="true"
                >
                  <rect x="2" y="1.5" width="12" height="17" rx="1.5" />
                </svg>
                <span>عمودي (طولي)</span>
              </button>
              <button
                type="button"
                onClick={() => onChangePageOrientation?.('landscape')}
                aria-pressed={orientation === 'landscape'}
                className={`inline-flex items-center justify-center gap-1.5 h-9 px-2 rounded-md text-xs font-bold transition-all duration-150 active:scale-[0.98] truncate cursor-pointer ${
                  orientation === 'landscape'
                    ? 'bg-white text-[#173B56] shadow-sm'
                    : 'text-slate-600 hover:text-[#173B56]'
                }`}
              >
                <svg
                  className="w-3.5 h-3.5 shrink-0"
                  viewBox="0 0 20 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  aria-hidden="true"
                >
                  <rect x="1.5" y="2" width="17" height="12" rx="1.5" />
                </svg>
                <span>أفقي (عرضي)</span>
              </button>
            </div>
          </div>

          {/* حدود وإطار الصفحة (قائمة منسدلة) */}
          <div ref={borderDropdownRef} className="relative min-w-0">
            <label
              htmlFor="page-border-select-btn"
              className="block text-xs font-bold text-[#173B56] mb-1.5"
            >
              حدود وإطار الصفحة
            </label>
            <div className="relative">
              <button
                id="page-border-select-btn"
                type="button"
                onClick={() => {
                  setIsFontMenuOpen(false);
                  setIsBorderMenuOpen((prev) => !prev);
                }}
                aria-haspopup="listbox"
                aria-expanded={isBorderMenuOpen}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#269B91] flex items-center justify-between text-xs font-bold text-[#173B56] transition-all cursor-pointer shadow-xs focus:outline-none focus:border-[#269B91] focus:ring-2 focus:ring-[#269B91]/15"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-5 h-4 rounded bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
                    <div
                      className={`w-4 h-3 rounded-xs ${currentBorderOption.borderBox}`}
                    />
                  </div>
                  <span className="truncate">{currentBorderOption.label}</span>
                  <span className="text-[11px] font-normal text-slate-400 hidden xs:inline truncate">
                    ({currentBorderOption.desc})
                  </span>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 shrink-0 ${
                    isBorderMenuOpen ? 'rotate-180 text-[#269B91]' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isBorderMenuOpen && (
                <ul
                  role="listbox"
                  aria-label="خيارات حدود وإطار الصفحة"
                  className="absolute z-30 mt-1 w-full bg-white rounded-xl border border-slate-200 shadow-xl py-1 focus:outline-none overflow-hidden animate-in fade-in-50 duration-150"
                >
                  {BORDER_OPTIONS.map((b) => {
                    const isSelected = borderStyle === b.id;
                    return (
                      <li
                        key={b.id}
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onChangePageBorderStyle?.(
                            b.id as ExamPageBorderStyle
                          );
                          setIsBorderMenuOpen(false);
                        }}
                        className={`px-3 py-2 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#269B91]/10 text-[#006a63]'
                            : 'hover:bg-slate-50 text-[#173B56]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-5 h-4 rounded bg-white border border-slate-200 flex items-center justify-center shrink-0">
                            <div className={`w-4 h-3 rounded-xs ${b.borderBox}`} />
                          </div>
                          <div className="min-w-0">
                            <div
                              className={`text-xs font-bold leading-tight ${
                                isSelected ? 'text-[#006a63]' : 'text-[#173B56]'
                              }`}
                            >
                              {b.label}
                            </div>
                            <div className="text-[10px] text-slate-500 leading-tight mt-0.5">
                              {b.desc}
                            </div>
                          </div>
                        </div>
                        {isSelected && (
                          <Check
                            className="w-3.5 h-3.5 text-[#006a63] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Paper Language & Numeral System */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="min-w-0">
            <span className="block text-xs font-bold text-[#173B56] mb-1.5">
              لغة الورقة والترويسة
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeLanguage('ar')}
                aria-pressed={!isEnglish}
                className={`h-9 px-2 rounded-md text-xs font-bold transition-all duration-150 active:scale-[0.98] truncate cursor-pointer ${
                  !isEnglish
                    ? 'bg-white text-[#173B56] shadow-sm'
                    : 'text-slate-600 hover:text-[#173B56]'
                }`}
              >
                العربية (يمين لليسار)
              </button>
              <button
                type="button"
                onClick={() => onChangeLanguage('en')}
                aria-pressed={isEnglish}
                className={`h-9 px-2 rounded-md text-xs font-bold transition-all duration-150 active:scale-[0.98] truncate cursor-pointer ${
                  isEnglish
                    ? 'bg-white text-[#173B56] shadow-sm'
                    : 'text-slate-600 hover:text-[#173B56]'
                }`}
              >
                English (يسار لليمين)
              </button>
            </div>
          </div>

          <div className="min-w-0">
            <span className="block text-xs font-bold text-[#173B56] mb-1.5">
              نظام الأرقام في الورقة
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                disabled={isEnglish}
                aria-pressed={
                  !isEnglish && header.numeralSystem === 'arabic_indic'
                }
                onClick={() =>
                  onUpdateHeader({
                    numeralSystem: 'arabic_indic' as NumeralSystem,
                  })
                }
                className={`h-9 px-2 rounded-md text-xs font-bold transition-all duration-150 active:scale-[0.98] truncate cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:active:scale-100 ${
                  !isEnglish && header.numeralSystem === 'arabic_indic'
                    ? 'bg-white text-[#173B56] shadow-sm'
                    : 'text-slate-600 hover:text-[#173B56]'
                }`}
              >
                عربية (١، ٢، ٣)
              </button>
              <button
                type="button"
                aria-pressed={isEnglish || header.numeralSystem === 'western'}
                onClick={() =>
                  onUpdateHeader({ numeralSystem: 'western' as NumeralSystem })
                }
                className={`h-9 px-2 rounded-md text-xs font-bold transition-all duration-150 active:scale-[0.98] truncate cursor-pointer ${
                  isEnglish || header.numeralSystem === 'western'
                    ? 'bg-white text-[#173B56] shadow-sm'
                    : 'text-slate-600 hover:text-[#173B56]'
                }`}
              >
                إنجليزية (1, 2, 3)
              </button>
            </div>
          </div>
        </div>

        {/* Row 3: Gender Phrasing & Formal Exam Font */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="min-w-0">
            <span className="block text-xs font-bold text-[#173B56] mb-1.5">
              صيغة خطاب الأسئلة {isEnglish ? '(مُحايدة بالإنجليزية)' : ''}
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                aria-pressed={header.studentGender === 'female'}
                onClick={() => onChangeGender('female')}
                className={`h-9 px-2 rounded-md text-xs font-bold transition-all duration-150 active:scale-[0.98] truncate cursor-pointer ${
                  header.studentGender === 'female'
                    ? 'bg-white text-[#173B56] shadow-sm'
                    : 'text-slate-600 hover:text-[#173B56]'
                }`}
              >
                للبنات (أجيبي)
              </button>
              <button
                type="button"
                aria-pressed={header.studentGender === 'male'}
                onClick={() => onChangeGender('male')}
                className={`h-9 px-2 rounded-md text-xs font-bold transition-all duration-150 active:scale-[0.98] truncate cursor-pointer ${
                  header.studentGender === 'male'
                    ? 'bg-white text-[#173B56] shadow-sm'
                    : 'text-slate-600 hover:text-[#173B56]'
                }`}
              >
                للبنين (أجب)
              </button>
            </div>
          </div>

          {/* نوع الخط الرسمي للورقة (قائمة منسدلة) */}
          <div ref={fontDropdownRef} className="relative min-w-0">
            <label
              htmlFor="page-font-select-btn"
              className="block text-xs font-bold text-[#173B56] mb-1.5"
            >
              نوع الخط في الورقة (خطوط رسمية)
            </label>
            <div className="relative">
              <button
                id="page-font-select-btn"
                type="button"
                onClick={() => {
                  setIsBorderMenuOpen(false);
                  setIsFontMenuOpen((prev) => !prev);
                }}
                aria-haspopup="listbox"
                aria-expanded={isFontMenuOpen}
                className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#269B91] flex items-center justify-between gap-2 text-xs font-bold text-[#173B56] transition-all cursor-pointer shadow-xs focus:outline-none focus:border-[#269B91] focus:ring-2 focus:ring-[#269B91]/15"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    style={{
                      fontFamily: isEnglish
                        ? currentFontOption.ltrBodyCss
                        : currentFontOption.bodyCss,
                    }}
                    className="w-7 h-7 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-center text-sm font-bold text-[#173B56] shrink-0"
                    aria-hidden="true"
                  >
                    {isEnglish ? 'Aa' : 'أب'}
                  </span>
                  <span
                    style={{
                      fontFamily: isEnglish
                        ? currentFontOption.ltrBodyCss
                        : currentFontOption.bodyCss,
                    }}
                    className="truncate"
                  >
                    {currentFontOption.label}
                  </span>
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
                  aria-label="خيارات نوع الخط الرسمي للورقة"
                  className="absolute z-30 mt-1 w-full max-h-72 overflow-y-auto bg-white rounded-xl border border-slate-200 shadow-xl py-1 focus:outline-none"
                >
                  {FORMAL_EXAM_FONT_OPTIONS.map((fontOpt) => {
                    const isSelected = fontFamily === fontOpt.id;
                    const previewFamily = isEnglish
                      ? fontOpt.ltrBodyCss
                      : fontOpt.bodyCss;
                    return (
                      <li
                        key={fontOpt.id}
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onChangePageFontFamily?.(fontOpt.id);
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
                            style={{ fontFamily: previewFamily }}
                            className={`w-8 h-8 rounded-lg border flex items-center justify-center text-sm font-bold shrink-0 ${
                              isSelected
                                ? 'bg-white border-[#269B91]/40 text-[#006a63]'
                                : 'bg-slate-50 border-slate-200 text-[#173B56]'
                            }`}
                            aria-hidden="true"
                          >
                            {isEnglish ? 'Aa' : 'أب'}
                          </span>
                          <div className="min-w-0">
                            <div
                              style={{ fontFamily: previewFamily }}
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
                            style={{ fontFamily: previewFamily }}
                            className="text-[11px] text-slate-600 hidden xs:inline"
                            aria-hidden="true"
                          >
                            {isEnglish ? 'Exam Q1' : fontOpt.sampleText}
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
        </div>

        {/* Row 4: Font Size in Exam Paper (حجم الخط في الورقة) */}
        {showFontSize && (
          <div className="p-4 rounded-xl bg-[#f7f9fb] border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="block text-xs font-bold text-[#173B56]">
                  حجم الخط في الورقة
                </span>
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  التحكم بحجم خط نصوص الأسئلة والفقرات بما يناسب كثافة محتوى الاختبار
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-[#173B56] shadow-xs tabular-nums">
                <span className="text-[#269B91]">
                  {formatNumber(currentFontSize, sys)}
                </span>
                <span className="text-slate-500 font-normal">نقطة (pt)</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* أزرار التكبير والتصغير المتدرج */}
              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs shrink-0">
                <button
                  type="button"
                  disabled={currentFontSize <= 11}
                  onClick={() =>
                    onChangePageFontSize?.(
                      Math.max(11, Number((currentFontSize - 0.5).toFixed(1)))
                    )
                  }
                  title="تصغير حجم الخط (0.5 نقطة)"
                  className="w-8 h-8 rounded-md flex items-center justify-center font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer text-base"
                >
                  -
                </button>
                <span className="px-2.5 text-xs font-bold text-[#173B56] min-w-[3.5rem] text-center tabular-nums">
                  {formatNumber(currentFontSize, sys)} pt
                </span>
                <button
                  type="button"
                  disabled={currentFontSize >= 15.5}
                  onClick={() =>
                    onChangePageFontSize?.(
                      Math.min(15.5, Number((currentFontSize + 0.5).toFixed(1)))
                    )
                  }
                  title="تكبير حجم الخط (0.5 نقطة)"
                  className="w-8 h-8 rounded-md flex items-center justify-center font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer text-base"
                >
                  +
                </button>
              </div>

              {/* أزرار الأحجام الجاهزة */}
              <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-[240px]">
                {[
                  { size: 12, label: 'صغير', hint: '١٢' },
                  { size: 13, label: 'متوازن', hint: '١٣' },
                  { size: 13.5, label: 'معتمد', hint: '١٣.٥' },
                  { size: 14, label: 'متوسط', hint: '١٤' },
                  { size: 15, label: 'كبير', hint: '١٥' },
                ].map((preset) => {
                  const isActive = Math.abs(currentFontSize - preset.size) < 0.2;
                  return (
                    <button
                      key={preset.size}
                      type="button"
                      onClick={() => onChangePageFontSize?.(preset.size)}
                      aria-pressed={isActive}
                      className={`h-8 px-2.5 rounded-lg text-xs font-bold transition-all duration-150 active:scale-[0.98] cursor-pointer inline-flex items-center gap-1 border ${
                        isActive
                          ? 'border-[#269B91] bg-white text-[#006a63] shadow-xs ring-1 ring-[#269B91]/30'
                          : 'border-slate-200 bg-white text-slate-600 hover:text-[#173B56] hover:border-slate-300'
                      }`}
                    >
                      <span>{preset.label}</span>
                      <span className="text-[10px] opacity-70 tabular-nums">
                        ({formatNumber(preset.size, sys)})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Row 5: Standalone Answer Key */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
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
        </div>

        {exam.templateDesign && onChangeTemplateDesign && (
          <TemplateDesignCustomizer
            design={exam.templateDesign}
            onChangeDesign={(nextDesign) => onChangeTemplateDesign(nextDesign)}
            onResetToOfficialTemplate={() => onChangeTemplateDesign(undefined)}
          />
        )}

        {onNextStep && (
          <div className="pt-4 border-t border-slate-100 flex justify-end">
            <button
              type="button"
              onClick={onNextStep}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#173B56] hover:bg-[#00253d] text-white text-xs sm:text-sm font-bold transition-all duration-150 active:scale-[0.98] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91]"
            >
              <span>{nextStepLabel ?? 'التالي: إعداد الترويسة'}</span>
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
