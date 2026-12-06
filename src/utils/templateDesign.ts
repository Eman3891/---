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
} from '../types/exam.ts';

export function normalizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  const shortMatch = /^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/.exec(cleaned);
  if (shortMatch) {
    return `#${shortMatch[1]}${shortMatch[1]}${shortMatch[2]}${shortMatch[2]}${shortMatch[3]}${shortMatch[3]}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned}`.toUpperCase();
  }
  return fallback;
}

export function hexToDocxColor(hex: unknown, fallback = '000000'): string {
  const normalized = normalizeHexColor(hex, `#${fallback}`);
  return normalized.slice(1);
}

export function isDarkHexColor(hex: string): boolean {
  const normalized = normalizeHexColor(hex, '#FFFFFF');
  const r = Number.parseInt(normalized.slice(1, 3), 16);
  const g = Number.parseInt(normalized.slice(3, 5), 16);
  const b = Number.parseInt(normalized.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.52;
}

export function createDefaultTemplateDesign(
  overrides?: Partial<ExamTemplateDesign>
): ExamTemplateDesign {
  const base: ExamTemplateDesign = {
    presetName: 'قالب مخصص مستورد',
    useDefaultInstitutionalFallback: false,
    openingPhrase: '',
    layoutStructure: 'fused_box',
    palette: {
      primaryColor: '#173B56',
      headerBgColor: '#FFFFFF',
      headerTextColor: '#0F172A',
      borderColor: '#000000',
      questionHeaderBgColor: '#F8FAFC',
      tableHeaderBgColor: '#F1F5F9',
    },
    headerLayout: {
      variant: 'three_column_classic',
      dividerStyle: 'solid',
      emblemPlacement: 'center',
      institutionalAlignment: 'center',
      showColumnDividers: false,
      showHeaderBoxBorder: false,
      studentBarStyle: 'inline_bar',
      secondaryEmblemUrl: undefined,
      secondaryEmblemAspectRatio: undefined,
      studentFields: [],
    },
    typographyAndSpacing: {
      baseFontSizePx: 13,
      pageMarginScale: 'normal',
      lineHeightScale: 'normal',
      frameCornerStyle: 'sharp',
    },
    questionLayout: {
      containerStyle: 'table_grid',
      promptHeaderStyle: 'underline',
      subItemsColumns: 1,
      showMarksColumn: true,
      showNumbersColumn: true,
      showInstructionHeaderRow: true,
      questionNumberStyle: 'short_q',
      subItemNumberStyle: 'paren',
      mcqChoicesLayout: 'inline_parens',
      stripedRows: false,
    },
    footerLayout: {
      showFooter: true,
      closingText: '',
      showTotalMarks: true,
      signatureFields: [],
      showDividerLine: false,
    },
    branding: {
      watermarkType: 'none',
      watermarkText: '',
      watermarkUrl: undefined,
      watermarkOpacity: 0.1,
    },
  };

  if (!overrides) return base;
  return {
    ...base,
    ...overrides,
    palette: {
      ...base.palette,
      ...(overrides.palette ?? {}),
    },
    headerLayout: {
      ...base.headerLayout,
      ...(overrides.headerLayout ?? {}),
      studentFields: overrides.headerLayout?.studentFields
        ? overrides.headerLayout.studentFields.map((f) => ({ ...f }))
        : base.headerLayout.studentFields,
    },
    typographyAndSpacing: {
      ...base.typographyAndSpacing,
      ...(overrides.typographyAndSpacing ?? {}),
    },
    questionLayout: {
      ...base.questionLayout,
      ...(overrides.questionLayout ?? {}),
    },
    footerLayout: {
      showFooter: overrides.footerLayout?.showFooter ?? base.footerLayout!.showFooter,
      closingText: overrides.footerLayout?.closingText ?? base.footerLayout!.closingText,
      showTotalMarks:
        overrides.footerLayout?.showTotalMarks ?? base.footerLayout!.showTotalMarks,
      signatureFields: overrides.footerLayout?.signatureFields
        ? [...overrides.footerLayout.signatureFields]
        : [...base.footerLayout!.signatureFields],
      showDividerLine:
        overrides.footerLayout?.showDividerLine ?? base.footerLayout!.showDividerLine,
    },
    branding: {
      ...base.branding,
      ...(overrides.branding ?? {}),
    },
  };
}

export function cloneTemplateDesign(
  design: ExamTemplateDesign
): ExamTemplateDesign {
  return createDefaultTemplateDesign(design);
}

export const LAYOUT_STRUCTURE_LABELS: Record<TemplateLayoutStructure, string> = {
  fused_box: 'هيكل متصل داخل إطار واحد',
  separated_sections: 'أقسام منفصلة (ترويسة ثم أسئلة)',
};

export const HEADER_LAYOUT_VARIANT_LABELS: Record<
  TemplateHeaderLayoutVariant,
  { label: string; desc: string }
> = {
  three_column_classic: {
    label: 'ثلاثي الأعمدة الرسمي',
    desc: 'الجهة يميناً · الشعار والعنوان وسطاً · بيانات الطالب يساراً',
  },
  top_banner_student_bar: {
    label: 'شريط علوي + شريط بيانات',
    desc: 'ترويسة علوية كاملة يتبعها شريط أفقي منظم لبيانات الطالب',
  },
  two_column_split: {
    label: 'ثنائي الأعمدة المتقابل',
    desc: 'كتلة الجهة والشعار بجانب كتلة المادة وبيانات الطالب',
  },
  centered_emblem_compact: {
    label: 'ترويسة متمركزة حديثة',
    desc: 'شعار وعنوان الاختبار في المنتصف وأسفلهما شبكة البيانات',
  },
};

export const STUDENT_BAR_STYLE_LABELS: Record<TemplateStudentBarStyle, string> = {
  inline_bar: 'شريط أفقي منظم',
  bordered_cells: 'خلايا جدول مؤطرة',
  clean_lines: 'أسطر متراصة نظيفة',
};

export const QUESTION_CONTAINER_STYLE_LABELS: Record<
  TemplateQuestionContainerStyle,
  { label: string; desc: string }
> = {
  table_grid: {
    label: 'جدول شبكي رسمي (س | نص | د)',
    desc: 'جدول اختبار تقليدي مقسم بعمودي الرقم والدرجة',
  },
  bordered_cards: {
    label: 'بطاقات مؤطرة لكل سؤال',
    desc: 'كل سؤال داخل إطار مستقل مع شريط عنوان ودرجة مخصصة',
  },
  numbered_blocks: {
    label: 'كتل مرقمة بفواصل',
    desc: 'أسئلة مفتوحة مفصولة بخطوط واضحة وعناوين بارزة',
  },
  minimal_clean: {
    label: 'تخطيط تحريري حر',
    desc: 'تصميم أنيق بدون جداول ثقيلة، مناسب للمطبوعات الحديثة',
  },
};

export const PROMPT_HEADER_STYLE_LABELS: Record<
  TemplatePromptHeaderStyle,
  string
> = {
  underline: 'خط أسفل عنوان السؤال',
  shaded_bar: 'شريط خلفية ملون بالكامل',
  accent_pill: 'شارة عنوان مميزة',
  plain_bold: 'نص عريض مباشر',
};

export const QUESTION_NUMBER_STYLE_LABELS: Record<
  TemplateQuestionNumberStyle,
  string
> = {
  short_q: 'س١ / Q1',
  ordinal: 'السؤال الأول / Question 1',
  numeric_dash: '١- / 1-',
  numeric_dot: '١. / 1.',
  none: 'بدون ترقيم تلقائي',
};

export const SUBITEM_NUMBER_STYLE_LABELS: Record<
  TemplateSubItemNumberStyle,
  string
> = {
  paren: '١) / 1)',
  dash: '١- / 1-',
  dot: '١. / 1.',
  alpha: 'أ) / a)',
};

export const MCQ_CHOICES_LAYOUT_LABELS: Record<
  TemplateMcqChoicesLayout,
  string
> = {
  inline_parens: 'داخل أقواس بجانب النص',
  lettered_inline: 'مرقمة بالحروف في سطر (أ) ب) ج))',
  grid_2col: 'شبكة عمودين أسفل الفقرة',
  stacked: 'عمودية (خيار في كل سطر)',
};

export const DIVIDER_STYLE_LABELS: Record<TemplateDividerStyle, string> = {
  solid: 'خط متصل',
  double: 'خط مزدوج',
  dashed: 'خط متقطع',
  none: 'بدون فاصل',
};

export const MARGIN_SCALE_LABELS: Record<TemplateMarginScale, string> = {
  compact: 'ضيق (مساحة أكبر للأسئلة)',
  normal: 'متوازن (قياسي)',
  wide: 'واسع (هوامش رسمية)',
};

export const LINE_HEIGHT_SCALE_LABELS: Record<TemplateLineHeightScale, string> = {
  tight: 'متقارب',
  normal: 'قياسي',
  relaxed: 'مريح',
};

const ARABIC_ORDINALS = [
  'الأول',
  'الثاني',
  'الثالث',
  'الرابع',
  'الخامس',
  'السادس',
  'السابع',
  'الثامن',
  'التاسع',
  'العاشر',
  'الحادي عشر',
  'الثاني عشر',
  'الثالث عشر',
  'الرابع عشر',
  'الخامس عشر',
];

const ARABIC_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح', 'ط', 'ي'];
const ENGLISH_LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];

export function formatQuestionNumberLabel(
  index: number,
  style: TemplateQuestionNumberStyle | undefined,
  isEnglish: boolean,
  formatNumFn: (val: number | string) => string
): string {
  const s = style ?? 'short_q';
  if (s === 'none') return '';
  const numStr = formatNumFn(index + 1);
  if (s === 'ordinal') {
    if (isEnglish) return `Question ${numStr}`;
    return `السؤال ${ARABIC_ORDINALS[index] ?? numStr}`;
  }
  if (s === 'numeric_dash') return `${numStr}-`;
  if (s === 'numeric_dot') return `${numStr}.`;
  return `${isEnglish ? 'Q' : 'س'}${numStr}`;
}

export function formatSubItemPrefix(
  index: number,
  style: TemplateSubItemNumberStyle | undefined,
  isEnglish: boolean,
  formatNumFn: (val: number | string) => string
): string {
  const s = style ?? 'paren';
  if (s === 'alpha') {
    const letter = isEnglish
      ? (ENGLISH_LETTERS[index] ?? formatNumFn(index + 1))
      : (ARABIC_LETTERS[index] ?? formatNumFn(index + 1));
    return `${letter})`;
  }
  const numStr = formatNumFn(index + 1);
  if (s === 'dash') return `${numStr}-`;
  if (s === 'dot') return `${numStr}.`;
  return `${numStr})`;
}

export function formatChoiceLetterPrefix(
  choiceIndex: number,
  isEnglish: boolean
): string {
  const letter = isEnglish
    ? (ENGLISH_LETTERS[choiceIndex] ?? String(choiceIndex + 1))
    : (ARABIC_LETTERS[choiceIndex] ?? String(choiceIndex + 1));
  return `${letter})`;
}
