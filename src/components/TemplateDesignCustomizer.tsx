import {
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Palette,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { type ChangeEvent, useRef, useState } from 'react';
import type {
  ExamTemplateDesign,
  TemplateDividerStyle,
  TemplateHeaderLayoutVariant,
  TemplateLayoutStructure,
  TemplateLineHeightScale,
  TemplateMarginScale,
  TemplateMcqChoicesLayout,
  TemplatePromptHeaderStyle,
  TemplateQuestionContainerStyle,
  TemplateQuestionNumberStyle,
  TemplateStudentBarStyle,
  TemplateSubItemNumberStyle,
} from '../types/exam';
import { formatNumber } from '../utils/examLogic';
import { compressEmblemImageFile } from '../utils/imageCompression';
import {
  cloneTemplateDesign,
  DIVIDER_STYLE_LABELS,
  HEADER_LAYOUT_VARIANT_LABELS,
  isDarkHexColor,
  LAYOUT_STRUCTURE_LABELS,
  LINE_HEIGHT_SCALE_LABELS,
  MARGIN_SCALE_LABELS,
  MCQ_CHOICES_LAYOUT_LABELS,
  PROMPT_HEADER_STYLE_LABELS,
  QUESTION_CONTAINER_STYLE_LABELS,
  QUESTION_NUMBER_STYLE_LABELS,
  STUDENT_BAR_STYLE_LABELS,
  SUBITEM_NUMBER_STYLE_LABELS,
} from '../utils/templateDesign';

interface TemplateDesignCustomizerProps {
  design: ExamTemplateDesign;
  onChangeDesign: (nextDesign: ExamTemplateDesign) => void;
  onResetToOfficialTemplate: () => void;
}

export function TemplateDesignCustomizer({
  design,
  onChangeDesign,
  onResetToOfficialTemplate,
}: TemplateDesignCustomizerProps) {
  const [expanded, setExpanded] = useState(false);
  const [watermarkBusy, setWatermarkBusy] = useState(false);
  const watermarkInputRef = useRef<HTMLInputElement | null>(null);

  const footerLayout = design.footerLayout ?? {
    showFooter: true,
    closingText: '',
    showTotalMarks: true,
    signatureFields: [],
    showDividerLine: false,
  };

  const updateRootField = <K extends 'layoutStructure'>(
    key: K,
    value: ExamTemplateDesign[K]
  ) => {
    const next = cloneTemplateDesign(design);
    next[key] = value;
    onChangeDesign(next);
  };

  const updatePalette = (
    key: keyof ExamTemplateDesign['palette'],
    value: string
  ) => {
    const next = cloneTemplateDesign(design);
    next.palette[key] = value.toUpperCase();
    if (key === 'headerBgColor') {
      const darkBg = isDarkHexColor(value);
      const darkTxt = isDarkHexColor(next.palette.headerTextColor);
      if (darkBg === darkTxt) {
        next.palette.headerTextColor = darkBg ? '#FFFFFF' : '#0F172A';
      }
    }
    onChangeDesign(next);
  };

  const updateHeaderLayout = <
    K extends keyof ExamTemplateDesign['headerLayout'],
  >(
    key: K,
    value: ExamTemplateDesign['headerLayout'][K]
  ) => {
    const next = cloneTemplateDesign(design);
    next.headerLayout[key] = value;
    onChangeDesign(next);
  };

  const updateTypography = <
    K extends keyof ExamTemplateDesign['typographyAndSpacing'],
  >(
    key: K,
    value: ExamTemplateDesign['typographyAndSpacing'][K]
  ) => {
    const next = cloneTemplateDesign(design);
    next.typographyAndSpacing[key] = value;
    onChangeDesign(next);
  };

  const updateQuestionLayout = <
    K extends keyof ExamTemplateDesign['questionLayout'],
  >(
    key: K,
    value: ExamTemplateDesign['questionLayout'][K]
  ) => {
    const next = cloneTemplateDesign(design);
    next.questionLayout[key] = value;
    onChangeDesign(next);
  };

  const updateFooterLayout = <
    K extends keyof NonNullable<ExamTemplateDesign['footerLayout']>,
  >(
    key: K,
    value: NonNullable<ExamTemplateDesign['footerLayout']>[K]
  ) => {
    const next = cloneTemplateDesign(design);
    if (!next.footerLayout) {
      next.footerLayout = {
        showFooter: true,
        closingText: '',
        showTotalMarks: true,
        signatureFields: [],
        showDividerLine: false,
      };
    }
    next.footerLayout[key] = value;
    onChangeDesign(next);
  };

  const updateBranding = <K extends keyof ExamTemplateDesign['branding']>(
    key: K,
    value: ExamTemplateDesign['branding'][K]
  ) => {
    const next = cloneTemplateDesign(design);
    next.branding[key] = value;
    onChangeDesign(next);
  };

  async function handleWatermarkImageChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setWatermarkBusy(true);
    try {
      const compressed = await compressEmblemImageFile(file);
      const next = cloneTemplateDesign(design);
      next.branding.watermarkType = 'image';
      next.branding.watermarkUrl = compressed.dataUrl;
      onChangeDesign(next);
    } finally {
      setWatermarkBusy(false);
    }
  }

  return (
    <div className="pt-4 border-t border-slate-100">
      <div className="rounded-xl border border-[#269B91]/35 bg-[#f7f9fb] overflow-hidden">
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-white border-b border-slate-100">
          <div className="flex items-center gap-2 min-w-0">
            <Palette
              className="w-4 h-4 text-[#269B91] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h3 className="font-display text-xs sm:text-sm font-bold text-[#173B56] truncate">
                تخصيص التصميم البصري للقالب المستورد
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                {LAYOUT_STRUCTURE_LABELS[design.layoutStructure ?? 'fused_box']}{' '}
                ·{' '}
                {
                  HEADER_LAYOUT_VARIANT_LABELS[design.headerLayout.variant]
                    ?.label
                }{' '}
                ·{' '}
                {
                  QUESTION_CONTAINER_STYLE_LABELS[
                    design.questionLayout.containerStyle
                  ]?.label
                }
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onResetToOfficialTemplate}
              title="العودة للتصميم الرسمي الافتراضي مع الإبقاء على النصوص والأسئلة"
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:border-rose-300 hover:text-rose-700 text-[11px] font-bold text-slate-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>التصميم القياسي</span>
            </button>
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#269B91] text-[11px] font-bold text-[#173B56] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{expanded ? 'إخفاء التخصيص' : 'تعديل الألوان والتنسيق'}</span>
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {expanded && (
          <div className="p-4 space-y-4">
            {/* 1. Colors */}
            <div className="space-y-2">
              <span className="block text-xs font-bold text-[#173B56]">
                الألوان والتظليل
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(
                  [
                    { key: 'primaryColor', label: 'اللون الأساسي' },
                    { key: 'headerBgColor', label: 'خلفية الترويسة' },
                    { key: 'headerTextColor', label: 'نص الترويسة' },
                    { key: 'borderColor', label: 'لون الإطار والحدود' },
                    { key: 'questionHeaderBgColor', label: 'تظليل عناوين الأسئلة' },
                    { key: 'tableHeaderBgColor', label: 'تظليل رأس الجداول' },
                  ] as const
                ).map(({ key, label }) => (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-white border border-slate-200 text-[11px] cursor-pointer hover:border-[#269B91]"
                  >
                    <span className="font-medium text-slate-700 truncate">
                      {label}
                    </span>
                    <input
                      type="color"
                      value={design.palette[key]}
                      onChange={(e) => updatePalette(key, e.target.value)}
                      className="w-6 h-6 rounded border border-slate-200 bg-transparent cursor-pointer shrink-0 p-0"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* 2. Sheet Structure & Header Layout */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="design-layout-structure"
                    className="block text-xs font-bold text-[#173B56] mb-1"
                  >
                    البنية العامة للورقة
                  </label>
                  <select
                    id="design-layout-structure"
                    value={design.layoutStructure ?? 'fused_box'}
                    onChange={(e) =>
                      updateRootField(
                        'layoutStructure',
                        e.target.value as TemplateLayoutStructure
                      )
                    }
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#173B56] focus:outline-none focus:border-[#269B91]"
                  >
                    {(
                      Object.keys(
                        LAYOUT_STRUCTURE_LABELS
                      ) as TemplateLayoutStructure[]
                    ).map((sKey) => (
                      <option key={sKey} value={sKey}>
                        {LAYOUT_STRUCTURE_LABELS[sKey]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="design-header-variant"
                    className="block text-xs font-bold text-[#173B56] mb-1"
                  >
                    تخطيط الترويسة
                  </label>
                  <select
                    id="design-header-variant"
                    value={design.headerLayout.variant}
                    onChange={(e) =>
                      updateHeaderLayout(
                        'variant',
                        e.target.value as TemplateHeaderLayoutVariant
                      )
                    }
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#173B56] focus:outline-none focus:border-[#269B91]"
                  >
                    {(
                      Object.keys(
                        HEADER_LAYOUT_VARIANT_LABELS
                      ) as TemplateHeaderLayoutVariant[]
                    ).map((variantKey) => (
                      <option key={variantKey} value={variantKey}>
                        {HEADER_LAYOUT_VARIANT_LABELS[variantKey].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="design-divider-style"
                    className="block text-xs font-bold text-[#173B56] mb-1"
                  >
                    الفاصل أسفل الترويسة
                  </label>
                  <select
                    id="design-divider-style"
                    value={design.headerLayout.dividerStyle}
                    onChange={(e) =>
                      updateHeaderLayout(
                        'dividerStyle',
                        e.target.value as TemplateDividerStyle
                      )
                    }
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#173B56] focus:outline-none focus:border-[#269B91]"
                  >
                    {(
                      Object.keys(DIVIDER_STYLE_LABELS) as TemplateDividerStyle[]
                    ).map((divKey) => (
                      <option key={divKey} value={divKey}>
                        {DIVIDER_STYLE_LABELS[divKey]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="design-student-bar-style"
                    className="block text-xs font-bold text-[#173B56] mb-1"
                  >
                    تنسيق شريط بيانات الطالب
                  </label>
                  <select
                    id="design-student-bar-style"
                    value={design.headerLayout.studentBarStyle ?? 'inline_bar'}
                    onChange={(e) =>
                      updateHeaderLayout(
                        'studentBarStyle',
                        e.target.value as TemplateStudentBarStyle
                      )
                    }
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#173B56] focus:outline-none focus:border-[#269B91]"
                  >
                    {(
                      Object.keys(
                        STUDENT_BAR_STYLE_LABELS
                      ) as TemplateStudentBarStyle[]
                    ).map((sbKey) => (
                      <option key={sbKey} value={sbKey}>
                        {STUDENT_BAR_STYLE_LABELS[sbKey]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="design-institutional-align"
                    className="block text-xs font-bold text-[#173B56] mb-1"
                  >
                    محاذاة نصوص الترويسة
                  </label>
                  <select
                    id="design-institutional-align"
                    value={design.headerLayout.institutionalAlignment ?? 'center'}
                    onChange={(e) =>
                      updateHeaderLayout(
                        'institutionalAlignment',
                        e.target.value as 'start' | 'center' | 'end'
                      )
                    }
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#173B56] focus:outline-none focus:border-[#269B91]"
                  >
                    <option value="center">توسيط</option>
                    <option value="start">محاذاة البداية</option>
                    <option value="end">محاذاة النهاية</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#173B56]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(design.headerLayout.showColumnDividers)}
                    onChange={(e) =>
                      updateHeaderLayout('showColumnDividers', e.target.checked)
                    }
                    className="w-4 h-4 rounded accent-[#269B91] cursor-pointer"
                  />
                  <span className="font-bold">فواصل عمودية بين أعمدة الترويسة</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(design.headerLayout.showHeaderBoxBorder)}
                    onChange={(e) =>
                      updateHeaderLayout('showHeaderBoxBorder', e.target.checked)
                    }
                    className="w-4 h-4 rounded accent-[#269B91] cursor-pointer"
                  />
                  <span className="font-bold">إطار خارجي لصندوق الترويسة</span>
                </label>
              </div>
            </div>

            {/* 3. Question Container Style, Prompt Header & Numbering */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="design-question-container"
                    className="block text-xs font-bold text-[#173B56] mb-1"
                  >
                    أسلوب عرض الأسئلة
                  </label>
                  <select
                    id="design-question-container"
                    value={design.questionLayout.containerStyle}
                    onChange={(e) =>
                      updateQuestionLayout(
                        'containerStyle',
                        e.target.value as TemplateQuestionContainerStyle
                      )
                    }
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#173B56] focus:outline-none focus:border-[#269B91]"
                  >
                    {(
                      Object.keys(
                        QUESTION_CONTAINER_STYLE_LABELS
                      ) as TemplateQuestionContainerStyle[]
                    ).map((styleKey) => (
                      <option key={styleKey} value={styleKey}>
                        {QUESTION_CONTAINER_STYLE_LABELS[styleKey].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="design-prompt-style"
                    className="block text-xs font-bold text-[#173B56] mb-1"
                  >
                    تنسيق عنوان كل سؤال
                  </label>
                  <select
                    id="design-prompt-style"
                    value={design.questionLayout.promptHeaderStyle}
                    onChange={(e) =>
                      updateQuestionLayout(
                        'promptHeaderStyle',
                        e.target.value as TemplatePromptHeaderStyle
                      )
                    }
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#173B56] focus:outline-none focus:border-[#269B91]"
                  >
                    {(
                      Object.keys(
                        PROMPT_HEADER_STYLE_LABELS
                      ) as TemplatePromptHeaderStyle[]
                    ).map((pKey) => (
                      <option key={pKey} value={pKey}>
                        {PROMPT_HEADER_STYLE_LABELS[pKey]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label
                    htmlFor="design-question-num-style"
                    className="block text-[11px] font-bold text-[#173B56] mb-1"
                  >
                    ترقيم الأسئلة
                  </label>
                  <select
                    id="design-question-num-style"
                    value={design.questionLayout.questionNumberStyle ?? 'short_q'}
                    onChange={(e) =>
                      updateQuestionLayout(
                        'questionNumberStyle',
                        e.target.value as TemplateQuestionNumberStyle
                      )
                    }
                    className="w-full h-9 px-2 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-[#173B56]"
                  >
                    {(
                      Object.keys(
                        QUESTION_NUMBER_STYLE_LABELS
                      ) as TemplateQuestionNumberStyle[]
                    ).map((qnKey) => (
                      <option key={qnKey} value={qnKey}>
                        {QUESTION_NUMBER_STYLE_LABELS[qnKey]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="design-subitem-num-style"
                    className="block text-[11px] font-bold text-[#173B56] mb-1"
                  >
                    ترقيم الفقرات
                  </label>
                  <select
                    id="design-subitem-num-style"
                    value={design.questionLayout.subItemNumberStyle ?? 'paren'}
                    onChange={(e) =>
                      updateQuestionLayout(
                        'subItemNumberStyle',
                        e.target.value as TemplateSubItemNumberStyle
                      )
                    }
                    className="w-full h-9 px-2 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-[#173B56]"
                  >
                    {(
                      Object.keys(
                        SUBITEM_NUMBER_STYLE_LABELS
                      ) as TemplateSubItemNumberStyle[]
                    ).map((siKey) => (
                      <option key={siKey} value={siKey}>
                        {SUBITEM_NUMBER_STYLE_LABELS[siKey]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="design-mcq-layout"
                    className="block text-[11px] font-bold text-[#173B56] mb-1"
                  >
                    تنسيق خيارات الاختيار
                  </label>
                  <select
                    id="design-mcq-layout"
                    value={design.questionLayout.mcqChoicesLayout ?? 'inline_parens'}
                    onChange={(e) =>
                      updateQuestionLayout(
                        'mcqChoicesLayout',
                        e.target.value as TemplateMcqChoicesLayout
                      )
                    }
                    className="w-full h-9 px-2 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-[#173B56]"
                  >
                    {(
                      Object.keys(
                        MCQ_CHOICES_LAYOUT_LABELS
                      ) as TemplateMcqChoicesLayout[]
                    ).map((mcKey) => (
                      <option key={mcKey} value={mcKey}>
                        {MCQ_CHOICES_LAYOUT_LABELS[mcKey]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* 4. Typography, Margins & Sub-items columns */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label
                  htmlFor="design-font-size"
                  className="block text-[11px] font-bold text-[#173B56] mb-1 tabular-nums"
                >
                  حجم الخط ({formatNumber(design.typographyAndSpacing.baseFontSizePx, 'arabic_indic')})
                </label>
                <input
                  id="design-font-size"
                  type="range"
                  min={11}
                  max={15}
                  step={1}
                  value={design.typographyAndSpacing.baseFontSizePx}
                  onChange={(e) =>
                    updateTypography('baseFontSizePx', Number(e.target.value))
                  }
                  className="w-full accent-[#269B91] cursor-pointer"
                />
              </div>

              <div>
                <label
                  htmlFor="design-margin-scale"
                  className="block text-[11px] font-bold text-[#173B56] mb-1"
                >
                  الهوامش
                </label>
                <select
                  id="design-margin-scale"
                  value={design.typographyAndSpacing.pageMarginScale}
                  onChange={(e) =>
                    updateTypography(
                      'pageMarginScale',
                      e.target.value as TemplateMarginScale
                    )
                  }
                  className="w-full h-9 px-2 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-[#173B56]"
                >
                  {(Object.keys(MARGIN_SCALE_LABELS) as TemplateMarginScale[]).map(
                    (mKey) => (
                      <option key={mKey} value={mKey}>
                        {MARGIN_SCALE_LABELS[mKey]}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="design-line-height"
                  className="block text-[11px] font-bold text-[#173B56] mb-1"
                >
                  تباعد الأسطر
                </label>
                <select
                  id="design-line-height"
                  value={design.typographyAndSpacing.lineHeightScale}
                  onChange={(e) =>
                    updateTypography(
                      'lineHeightScale',
                      e.target.value as TemplateLineHeightScale
                    )
                  }
                  className="w-full h-9 px-2 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-[#173B56]"
                >
                  {(
                    Object.keys(
                      LINE_HEIGHT_SCALE_LABELS
                    ) as TemplateLineHeightScale[]
                  ).map((lKey) => (
                    <option key={lKey} value={lKey}>
                      {LINE_HEIGHT_SCALE_LABELS[lKey]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="design-sub-cols"
                  className="block text-[11px] font-bold text-[#173B56] mb-1"
                >
                  توزيع الفقرات
                </label>
                <select
                  id="design-sub-cols"
                  value={design.questionLayout.subItemsColumns}
                  onChange={(e) =>
                    updateQuestionLayout(
                      'subItemsColumns',
                      Number(e.target.value) === 2 ? 2 : 1
                    )
                  }
                  className="w-full h-9 px-2 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-[#173B56]"
                >
                  <option value={1}>عمود واحد</option>
                  <option value={2}>عمودان</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#173B56]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={design.typographyAndSpacing.frameCornerStyle === 'rounded'}
                  onChange={(e) =>
                    updateTypography(
                      'frameCornerStyle',
                      e.target.checked ? 'rounded' : 'sharp'
                    )
                  }
                  className="w-4 h-4 rounded accent-[#269B91] cursor-pointer"
                />
                <span className="font-bold">زوايا دائرية للإطارات والبطاقات</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={design.questionLayout.showInstructionHeaderRow !== false}
                  onChange={(e) =>
                    updateQuestionLayout('showInstructionHeaderRow', e.target.checked)
                  }
                  className="w-4 h-4 rounded accent-[#269B91] cursor-pointer"
                />
                <span className="font-bold">صف توجيه الورقة أعلى الأسئلة</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(design.questionLayout.stripedRows)}
                  onChange={(e) =>
                    updateQuestionLayout('stripedRows', e.target.checked)
                  }
                  className="w-4 h-4 rounded accent-[#269B91] cursor-pointer"
                />
                <span className="font-bold">تظليل متناوب للأسئلة والصفوف</span>
              </label>

              {design.questionLayout.containerStyle === 'table_grid' && (
                <>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={design.questionLayout.showMarksColumn}
                      onChange={(e) =>
                        updateQuestionLayout('showMarksColumn', e.target.checked)
                      }
                      className="w-4 h-4 rounded accent-[#269B91] cursor-pointer"
                    />
                    <span className="font-bold">عمود الدرجات</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={design.questionLayout.showNumbersColumn}
                      onChange={(e) =>
                        updateQuestionLayout(
                          'showNumbersColumn',
                          e.target.checked
                        )
                      }
                      className="w-4 h-4 rounded accent-[#269B91] cursor-pointer"
                    />
                    <span className="font-bold">عمود أرقام الأسئلة</span>
                  </label>
                </>
              )}
            </div>

            {/* 5. Watermark */}
            <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#173B56]">
                  العلامة المائية في خلفية الورقة
                </span>
                <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg text-[11px]">
                  {(
                    [
                      { id: 'none', label: 'بدون' },
                      { id: 'text', label: 'نص باهت' },
                      { id: 'image', label: 'صورة' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateBranding('watermarkType', opt.id)}
                      className={`px-2.5 py-1 rounded-md font-bold cursor-pointer transition-colors whitespace-nowrap ${
                        design.branding.watermarkType === opt.id
                          ? 'bg-white text-[#173B56] shadow-xs'
                          : 'text-slate-600 hover:text-[#173B56]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {design.branding.watermarkType === 'text' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                  <input
                    type="text"
                    value={design.branding.watermarkText ?? ''}
                    onChange={(e) =>
                      updateBranding('watermarkText', e.target.value)
                    }
                    placeholder="مثال: اسم المدرسة أو نموذج استرشادي"
                    className="sm:col-span-2 h-9 px-2.5 rounded-lg border border-slate-200 text-xs text-[#191c1e] focus:outline-none focus:border-[#269B91]"
                  />
                  <div className="flex items-center gap-2 text-[11px] text-slate-600">
                    <span>الشفافية</span>
                    <input
                      type="range"
                      min={0.04}
                      max={0.25}
                      step={0.02}
                      value={design.branding.watermarkOpacity}
                      onChange={(e) =>
                        updateBranding(
                          'watermarkOpacity',
                          Number(e.target.value)
                        )
                      }
                      className="flex-1 accent-[#269B91] cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {design.branding.watermarkType === 'image' && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    ref={watermarkInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleWatermarkImageChange}
                    className="hidden"
                  />
                  <div className="flex items-center gap-2">
                    {design.branding.watermarkUrl && (
                      <img
                        src={design.branding.watermarkUrl}
                        alt="العلامة المائية"
                        className="w-8 h-8 object-contain rounded border border-slate-200 bg-white p-0.5"
                      />
                    )}
                    <button
                      type="button"
                      disabled={watermarkBusy}
                      onClick={() => watermarkInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:border-[#269B91] text-xs font-bold text-[#173B56] cursor-pointer whitespace-nowrap"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-[#269B91]" />
                      <span>
                        {design.branding.watermarkUrl
                          ? 'تغيير صورة العلامة'
                          : 'رفع صورة العلامة المائية'}
                      </span>
                    </button>
                    {design.branding.watermarkUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = cloneTemplateDesign(design);
                          next.branding.watermarkUrl = undefined;
                          next.branding.watermarkType = 'none';
                          onChangeDesign(next);
                        }}
                        aria-label="حذف العلامة المائية"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 text-slate-500 hover:border-rose-300 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-600 min-w-[140px]">
                    <span>الشفافية</span>
                    <input
                      type="range"
                      min={0.04}
                      max={0.25}
                      step={0.02}
                      value={design.branding.watermarkOpacity}
                      onChange={(e) =>
                        updateBranding(
                          'watermarkOpacity',
                          Number(e.target.value)
                        )
                      }
                      className="flex-1 accent-[#269B91] cursor-pointer"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 6. Footer & Signatures */}
            <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-bold text-[#173B56]">
                  تذييل الورقة وحقول التوقيع
                </span>
                <div className="flex flex-wrap items-center gap-4 text-xs text-[#173B56]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={footerLayout.showFooter}
                      onChange={(e) =>
                        updateFooterLayout('showFooter', e.target.checked)
                      }
                      className="w-4 h-4 rounded accent-[#269B91] cursor-pointer"
                    />
                    <span className="font-bold">إظهار التذييل</span>
                  </label>
                  {footerLayout.showFooter && (
                    <>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={footerLayout.showTotalMarks}
                          onChange={(e) =>
                            updateFooterLayout(
                              'showTotalMarks',
                              e.target.checked
                            )
                          }
                          className="w-4 h-4 rounded accent-[#269B91] cursor-pointer"
                        />
                        <span className="font-bold">عرض المجموع الكلي</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(footerLayout.showDividerLine)}
                          onChange={(e) =>
                            updateFooterLayout(
                              'showDividerLine',
                              e.target.checked
                            )
                          }
                          className="w-4 h-4 rounded accent-[#269B91] cursor-pointer"
                        />
                        <span className="font-bold">خط فاصل أعلى التذييل</span>
                      </label>
                    </>
                  )}
                </div>
              </div>

              {footerLayout.showFooter && (
                <div className="space-y-2.5">
                  <div>
                    <label
                      htmlFor="design-footer-closing-text"
                      className="block text-[11px] font-bold text-slate-600 mb-1"
                    >
                      عبارة ختام الورقة (اختياري)
                    </label>
                    <input
                      id="design-footer-closing-text"
                      type="text"
                      value={footerLayout.closingText}
                      onChange={(e) =>
                        updateFooterLayout('closingText', e.target.value)
                      }
                      placeholder="مثال: انتهت الأسئلة، مع تمنياتنا لكم بالتوفيق"
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs text-[#191c1e] focus:outline-none focus:border-[#269B91]"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-600">
                        توقيعات أسفل الورقة (بحد أقصى ٤)
                      </span>
                      <button
                        type="button"
                        disabled={footerLayout.signatureFields.length >= 4}
                        onClick={() =>
                          updateFooterLayout('signatureFields', [
                            ...footerLayout.signatureFields,
                            'معلم المادة',
                          ])
                        }
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-slate-200 bg-[#f7f9fb] hover:border-[#269B91] text-[11px] font-bold text-[#173B56] cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-3 h-3 text-[#269B91]" aria-hidden="true" />
                        <span>إضافة توقيع</span>
                      </button>
                    </div>

                    {footerLayout.signatureFields.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {footerLayout.signatureFields.map((sig, sigIdx) => (
                          <div
                            key={`sig-${sigIdx}`}
                            className="flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              value={sig}
                              onChange={(e) => {
                                const nextFields = [
                                  ...footerLayout.signatureFields,
                                ];
                                nextFields[sigIdx] = e.target.value;
                                updateFooterLayout('signatureFields', nextFields);
                              }}
                              placeholder="اسم خانة التوقيع"
                              className="flex-1 h-8 px-2.5 rounded-md border border-slate-200 text-xs text-[#191c1e] focus:outline-none focus:border-[#269B91]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateFooterLayout(
                                  'signatureFields',
                                  footerLayout.signatureFields.filter(
                                    (_, idx) => idx !== sigIdx
                                  )
                                )
                              }
                              aria-label="حذف خانة التوقيع"
                              className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-slate-200 text-slate-400 hover:border-rose-300 hover:text-rose-600 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
