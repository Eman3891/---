import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import mammoth from 'mammoth';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import type {
  ComparisonRow,
  DetectedTemplateHeader,
  DetectedTemplatePageSetup,
  ExamFontFamily,
  ExamLanguage,
  ExamPageBorderStyle,
  ExamPageLayoutMode,
  ExamPageOrientation,
  ExamQuestion,
  ExamTemplateDesign,
  MatchingPair,
  NumeralSystem,
  QuestionType,
  StudentGender,
  SubQuestionItem,
  TemplateDividerStyle,
  TemplateHeaderLayoutVariant,
  TemplateInspectionResult,
  TemplateLayoutStructure,
  TemplateLineHeightScale,
  TemplateMarginScale,
  TemplateMcqChoicesLayout,
  TemplateNormalizedCropBox,
  TemplatePromptHeaderStyle,
  TemplateQuestionContainerStyle,
  TemplateQuestionMediaJob,
  TemplateQuestionNumberStyle,
  TemplateStudentBarStyle,
  TemplateStudentField,
  TemplateSubItemNumberStyle,
} from '../src/types/exam.ts';
import {
  calculateTotalMarks,
  createId,
  getDefaultPromptTitle,
  isEnglishSubjectName,
} from '../src/utils/examLogic.ts';
import {
  createDefaultTemplateDesign,
  isDarkHexColor,
  normalizeHexColor,
} from '../src/utils/templateDesign.ts';
import { ExamGenerationError } from './examGenerator.ts';

interface UploadedTemplateFile {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

const VALID_TEMPLATE_QUESTION_TYPES: ReadonlySet<QuestionType> = new Set([
  'fill_blank',
  'mcq',
  'true_false',
  'matching',
  'comparison_table',
  'essay',
  'image_question',
]);

const VALID_FONT_FAMILIES: ReadonlySet<ExamFontFamily> = new Set([
  'noto_naskh',
  'tajawal',
  'amiri',
  'cairo',
  'ibm_plex',
  'noto_sans',
]);

const BINARY_MIME_BY_EXT: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

function resolveTemplateFileCategory(file: UploadedTemplateFile): {
  kind: 'pdf' | 'image' | 'docx';
  mimeType: string;
} {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (ext === '.pdf' || mime === 'application/pdf') {
    return { kind: 'pdf', mimeType: 'application/pdf' };
  }
  if (
    ext === '.png' ||
    ext === '.jpg' ||
    ext === '.jpeg' ||
    ext === '.webp' ||
    mime === 'image/png' ||
    mime === 'image/jpeg' ||
    mime === 'image/webp'
  ) {
    return {
      kind: 'image',
      mimeType: BINARY_MIME_BY_EXT[ext] ?? (mime || 'image/jpeg'),
    };
  }
  if (
    ext === '.docx' ||
    mime ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return {
      kind: 'docx',
      mimeType:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
  }
  if (ext === '.doc' || mime === 'application/msword') {
    throw new ExamGenerationError(
      'صيغة Word القديمة (.doc) غير مدعومة مباشرة؛ يرجى حفظ الملف بصيغة (.docx) أو (PDF) وإعادة المحاولة.',
      400
    );
  }

  throw new ExamGenerationError(
    'صيغة الملف غير مدعومة للقوالب الجاهزة. الصيغ المدعومة هي: PDF، Word (.docx)، أو صور (JPG, PNG, WEBP).',
    400
  );
}

function cleanOptionalText(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  if (/^(null|undefined|n\/a|none|—|-|غير محدد|غير موجود)$/i.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

function tryParseJson(rawText: string): Record<string, unknown> | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  const stripped = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(stripped) as Record<string, unknown>;
  } catch {
    const first = stripped.indexOf('{');
    const last = stripped.lastIndexOf('}');
    if (first >= 0 && last > first) {
      try {
        return JSON.parse(stripped.slice(first, last + 1)) as Record<
          string,
          unknown
        >;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function normalizeDetectedHeader(raw: unknown): DetectedTemplateHeader {
  const h = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;
  const out: DetectedTemplateHeader = {};
  const assign = (key: keyof DetectedTemplateHeader) => {
    const cleaned = cleanOptionalText(h[key]);
    if (cleaned !== undefined) {
      out[key] = cleaned;
    }
  };
  assign('country');
  assign('ministry');
  assign('directorate');
  assign('schoolName');
  assign('examTitle');
  assign('subject');
  assign('grade');
  assign('sectionLabel');
  assign('modelLabel');
  assign('academicYear');
  assign('instructionText');
  return out;
}

function normalizeDetectedPageSetup(
  raw: unknown,
  header: DetectedTemplateHeader,
  questionCount: number
): DetectedTemplatePageSetup {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;

  const rawLang =
    typeof s.language === 'string' ? s.language.trim().toLowerCase() : '';
  const language: ExamLanguage =
    rawLang === 'en' || rawLang === 'english'
      ? 'en'
      : rawLang === 'ar' || rawLang === 'arabic'
        ? 'ar'
        : header.subject && isEnglishSubjectName(header.subject)
          ? 'en'
          : 'ar';

  const rawNum =
    typeof s.numeralSystem === 'string'
      ? s.numeralSystem.trim().toLowerCase()
      : '';
  const numeralSystem: NumeralSystem =
    language === 'en'
      ? 'western'
      : rawNum === 'western'
        ? 'western'
        : 'arabic_indic';

  const rawGender =
    typeof s.studentGender === 'string'
      ? s.studentGender.trim().toLowerCase()
      : '';
  const studentGender: StudentGender =
    rawGender === 'male' ? 'male' : 'female';

  const rawOrient =
    typeof s.pageOrientation === 'string'
      ? s.pageOrientation.trim().toLowerCase()
      : '';
  const pageOrientation: ExamPageOrientation =
    rawOrient === 'landscape' ? 'landscape' : 'portrait';

  const rawBorder =
    typeof s.pageBorderStyle === 'string'
      ? s.pageBorderStyle.trim().toLowerCase()
      : '';
  const pageBorderStyle: ExamPageBorderStyle =
    rawBorder === 'double' ||
    rawBorder === 'single' ||
    rawBorder === 'thick' ||
    rawBorder === 'none'
      ? rawBorder
      : 'single';

  const rawLayout =
    typeof s.pageLayoutMode === 'string'
      ? s.pageLayoutMode.trim().toLowerCase()
      : '';
  const pageLayoutMode: ExamPageLayoutMode =
    rawLayout === 'single_page' || rawLayout === 'two_pages'
      ? rawLayout
      : questionCount > 4
        ? 'two_pages'
        : 'single_page';

  const rawFont =
    typeof s.pageFontFamily === 'string'
      ? (s.pageFontFamily.trim().toLowerCase() as ExamFontFamily)
      : 'noto_naskh';
  const pageFontFamily: ExamFontFamily = VALID_FONT_FAMILIES.has(rawFont)
    ? rawFont
    : 'noto_naskh';

  return {
    language,
    numeralSystem,
    studentGender,
    pageOrientation,
    pageBorderStyle,
    pageLayoutMode,
    pageFontFamily,
  };
}

const VALID_HEADER_VARIANTS: ReadonlySet<TemplateHeaderLayoutVariant> = new Set([
  'three_column_classic',
  'top_banner_student_bar',
  'two_column_split',
  'centered_emblem_compact',
]);

const VALID_CONTAINER_STYLES: ReadonlySet<TemplateQuestionContainerStyle> =
  new Set([
    'table_grid',
    'bordered_cards',
    'numbered_blocks',
    'minimal_clean',
  ]);

const VALID_PROMPT_HEADER_STYLES: ReadonlySet<TemplatePromptHeaderStyle> =
  new Set(['underline', 'shaded_bar', 'accent_pill', 'plain_bold']);

const VALID_DIVIDER_STYLES: ReadonlySet<TemplateDividerStyle> = new Set([
  'solid',
  'double',
  'dashed',
  'none',
]);

const VALID_MARGIN_SCALES: ReadonlySet<TemplateMarginScale> = new Set([
  'compact',
  'normal',
  'wide',
]);

const VALID_LINE_HEIGHT_SCALES: ReadonlySet<TemplateLineHeightScale> = new Set([
  'tight',
  'normal',
  'relaxed',
]);

const VALID_LAYOUT_STRUCTURES: ReadonlySet<TemplateLayoutStructure> = new Set([
  'fused_box',
  'separated_sections',
]);

const VALID_STUDENT_BAR_STYLES: ReadonlySet<TemplateStudentBarStyle> = new Set([
  'inline_bar',
  'bordered_cells',
  'clean_lines',
]);

const VALID_QUESTION_NUMBER_STYLES: ReadonlySet<TemplateQuestionNumberStyle> =
  new Set(['short_q', 'ordinal', 'numeric_dash', 'numeric_dot', 'none']);

const VALID_SUBITEM_NUMBER_STYLES: ReadonlySet<TemplateSubItemNumberStyle> =
  new Set(['paren', 'dash', 'dot', 'alpha']);

const VALID_MCQ_CHOICES_LAYOUTS: ReadonlySet<TemplateMcqChoicesLayout> =
  new Set(['inline_parens', 'lettered_inline', 'grid_2col', 'stacked']);

function normalizeCropBox(raw: unknown): TemplateNormalizedCropBox | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  const nums = raw.map((v) => Math.round(Number(v)));
  if (nums.some((n) => !Number.isFinite(n) || n < 0 || n > 1000)) {
    return null;
  }
  const [ymin, xmin, ymax, xmax] = nums;
  if (ymax - ymin < 12 || xmax - xmin < 12) {
    return null;
  }
  return [ymin, xmin, ymax, xmax];
}

function normalizeDetectedDesign(
  raw: unknown,
  header: DetectedTemplateHeader,
  pageSetup: DetectedTemplatePageSetup,
  hasEmblemCandidate: boolean
): ExamTemplateDesign {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;
  const rawPalette = (
    d.palette && typeof d.palette === 'object' ? d.palette : {}
  ) as Record<string, unknown>;
  const rawHeaderLayout = (
    d.headerLayout && typeof d.headerLayout === 'object' ? d.headerLayout : {}
  ) as Record<string, unknown>;
  const rawTypography = (
    d.typographyAndSpacing && typeof d.typographyAndSpacing === 'object'
      ? d.typographyAndSpacing
      : {}
  ) as Record<string, unknown>;
  const rawQuestionLayout = (
    d.questionLayout && typeof d.questionLayout === 'object'
      ? d.questionLayout
      : {}
  ) as Record<string, unknown>;
  const rawFooterLayout = (
    d.footerLayout && typeof d.footerLayout === 'object' ? d.footerLayout : {}
  ) as Record<string, unknown>;
  const rawBranding = (
    d.branding && typeof d.branding === 'object' ? d.branding : {}
  ) as Record<string, unknown>;

  const primaryColor = normalizeHexColor(rawPalette.primaryColor, '#173B56');
  const headerBgColor = normalizeHexColor(rawPalette.headerBgColor, '#FFFFFF');
  let headerTextColor = normalizeHexColor(
    rawPalette.headerTextColor,
    isDarkHexColor(headerBgColor) ? '#FFFFFF' : '#0F172A'
  );
  if (
    isDarkHexColor(headerBgColor) === isDarkHexColor(headerTextColor)
  ) {
    headerTextColor = isDarkHexColor(headerBgColor) ? '#FFFFFF' : '#0F172A';
  }
  const borderColor = normalizeHexColor(rawPalette.borderColor, '#000000');
  const questionHeaderBgColor = normalizeHexColor(
    rawQuestionLayout.promptHeaderStyle === 'plain_bold'
      ? '#FFFFFF'
      : rawPalette.questionHeaderBgColor,
    '#F8FAFC'
  );
  const tableHeaderBgColor = normalizeHexColor(
    rawPalette.tableHeaderBgColor,
    '#F1F5F9'
  );

  const rawLayoutStructure =
    typeof d.layoutStructure === 'string'
      ? (d.layoutStructure.trim() as TemplateLayoutStructure)
      : 'fused_box';
  const layoutStructure = VALID_LAYOUT_STRUCTURES.has(rawLayoutStructure)
    ? rawLayoutStructure
    : 'fused_box';

  const rawVariant =
    typeof rawHeaderLayout.variant === 'string'
      ? (rawHeaderLayout.variant.trim() as TemplateHeaderLayoutVariant)
      : 'three_column_classic';
  const variant = VALID_HEADER_VARIANTS.has(rawVariant)
    ? rawVariant
    : 'three_column_classic';

  const rawDivider =
    typeof rawHeaderLayout.dividerStyle === 'string'
      ? (rawHeaderLayout.dividerStyle.trim() as TemplateDividerStyle)
      : 'solid';
  const dividerStyle = VALID_DIVIDER_STYLES.has(rawDivider)
    ? rawDivider
    : 'solid';

  const rawEmblemPos =
    typeof rawHeaderLayout.emblemPlacement === 'string'
      ? rawHeaderLayout.emblemPlacement.trim()
      : '';
  const emblemPlacement: 'center' | 'start' | 'end' | 'none' =
    rawEmblemPos === 'center' ||
    rawEmblemPos === 'start' ||
    rawEmblemPos === 'end' ||
    rawEmblemPos === 'none'
      ? rawEmblemPos
      : hasEmblemCandidate
        ? 'center'
        : 'none';

  const rawInstAlign =
    typeof rawHeaderLayout.institutionalAlignment === 'string'
      ? rawHeaderLayout.institutionalAlignment.trim()
      : '';
  const institutionalAlignment: 'start' | 'center' | 'end' =
    rawInstAlign === 'start' || rawInstAlign === 'center' || rawInstAlign === 'end'
      ? rawInstAlign
      : variant === 'top_banner_student_bar' || variant === 'two_column_split'
        ? 'start'
        : 'center';

  const showColumnDividers =
    typeof rawHeaderLayout.showColumnDividers === 'boolean'
      ? rawHeaderLayout.showColumnDividers
      : variant === 'two_column_split';

  const showHeaderBoxBorder =
    typeof rawHeaderLayout.showHeaderBoxBorder === 'boolean'
      ? rawHeaderLayout.showHeaderBoxBorder
      : layoutStructure === 'separated_sections' && showColumnDividers;

  const rawStudentBarStyle =
    typeof rawHeaderLayout.studentBarStyle === 'string'
      ? (rawHeaderLayout.studentBarStyle.trim() as TemplateStudentBarStyle)
      : 'inline_bar';
  const studentBarStyle: TemplateStudentBarStyle = VALID_STUDENT_BAR_STYLES.has(
    rawStudentBarStyle
  )
    ? rawStudentBarStyle
    : variant === 'three_column_classic' || variant === 'two_column_split'
      ? 'clean_lines'
      : 'inline_bar';

  const isEn = pageSetup.language === 'en';
  const rawFields = Array.isArray(rawHeaderLayout.studentFields)
    ? rawHeaderLayout.studentFields
    : [];
  const studentFields: TemplateStudentField[] = rawFields
    .slice(0, 12)
    .map((fRaw): TemplateStudentField | null => {
      const f = (fRaw && typeof fRaw === 'object' ? fRaw : {}) as Record<
        string,
        unknown
      >;
      const label = cleanOptionalText(f.label);
      if (!label) return null;
      const value = cleanOptionalText(f.value) ?? '';
      return {
        id: createId('sf'),
        label,
        value,
        showDottedLine:
          typeof f.showDottedLine === 'boolean'
            ? f.showDottedLine
            : value.length === 0,
      };
    })
    .filter((f): f is TemplateStudentField => f !== null);

  if (studentFields.length === 0) {
    if (header.grade) {
      studentFields.push({
        id: createId('sf'),
        label: isEn ? 'Grade' : 'الصف',
        value: header.grade,
        showDottedLine: false,
      });
    }
    if (header.subject) {
      studentFields.push({
        id: createId('sf'),
        label: isEn ? 'Subject' : 'المادة',
        value: header.subject,
        showDottedLine: false,
      });
    }
    if (header.modelLabel) {
      studentFields.push({
        id: createId('sf'),
        label: isEn ? 'Model' : 'النموذج',
        value: header.modelLabel,
        showDottedLine: false,
      });
    }
  }

  const rawFontPx = Number(rawTypography.baseFontSizePx);
  const baseFontSizePx =
    Number.isFinite(rawFontPx) && rawFontPx >= 10 && rawFontPx <= 16
      ? Math.round(rawFontPx)
      : 13;

  const rawMargin =
    typeof rawTypography.pageMarginScale === 'string'
      ? (rawTypography.pageMarginScale.trim() as TemplateMarginScale)
      : 'normal';
  const pageMarginScale = VALID_MARGIN_SCALES.has(rawMargin)
    ? rawMargin
    : 'normal';

  const rawLineHeight =
    typeof rawTypography.lineHeightScale === 'string'
      ? (rawTypography.lineHeightScale.trim() as TemplateLineHeightScale)
      : 'normal';
  const lineHeightScale = VALID_LINE_HEIGHT_SCALES.has(rawLineHeight)
    ? rawLineHeight
    : 'normal';

  const frameCornerStyle: 'sharp' | 'rounded' =
    rawTypography.frameCornerStyle === 'rounded' ? 'rounded' : 'sharp';

  const rawContainer =
    typeof rawQuestionLayout.containerStyle === 'string'
      ? (rawQuestionLayout.containerStyle.trim() as TemplateQuestionContainerStyle)
      : 'table_grid';
  const containerStyle = VALID_CONTAINER_STYLES.has(rawContainer)
    ? rawContainer
    : 'table_grid';

  const rawPromptHeader =
    typeof rawQuestionLayout.promptHeaderStyle === 'string'
      ? (rawQuestionLayout.promptHeaderStyle.trim() as TemplatePromptHeaderStyle)
      : 'underline';
  const promptHeaderStyle = VALID_PROMPT_HEADER_STYLES.has(rawPromptHeader)
    ? rawPromptHeader
    : 'underline';

  const subItemsColumns: 1 | 2 =
    Number(rawQuestionLayout.subItemsColumns) === 2 ? 2 : 1;

  const showMarksColumn =
    typeof rawQuestionLayout.showMarksColumn === 'boolean'
      ? rawQuestionLayout.showMarksColumn
      : containerStyle === 'table_grid';

  const showNumbersColumn =
    typeof rawQuestionLayout.showNumbersColumn === 'boolean'
      ? rawQuestionLayout.showNumbersColumn
      : containerStyle === 'table_grid';

  const showInstructionHeaderRow =
    typeof rawQuestionLayout.showInstructionHeaderRow === 'boolean'
      ? rawQuestionLayout.showInstructionHeaderRow
      : Boolean(header.instructionText?.trim());

  const rawQNumStyle =
    typeof rawQuestionLayout.questionNumberStyle === 'string'
      ? (rawQuestionLayout.questionNumberStyle.trim() as TemplateQuestionNumberStyle)
      : 'short_q';
  const questionNumberStyle = VALID_QUESTION_NUMBER_STYLES.has(rawQNumStyle)
    ? rawQNumStyle
    : 'short_q';

  const rawSubNumStyle =
    typeof rawQuestionLayout.subItemNumberStyle === 'string'
      ? (rawQuestionLayout.subItemNumberStyle.trim() as TemplateSubItemNumberStyle)
      : 'paren';
  const subItemNumberStyle = VALID_SUBITEM_NUMBER_STYLES.has(rawSubNumStyle)
    ? rawSubNumStyle
    : 'paren';

  const rawMcqLayout =
    typeof rawQuestionLayout.mcqChoicesLayout === 'string'
      ? (rawQuestionLayout.mcqChoicesLayout.trim() as TemplateMcqChoicesLayout)
      : 'inline_parens';
  const mcqChoicesLayout = VALID_MCQ_CHOICES_LAYOUTS.has(rawMcqLayout)
    ? rawMcqLayout
    : 'inline_parens';

  const stripedRows = Boolean(rawQuestionLayout.stripedRows);

  const signatureFields = Array.isArray(rawFooterLayout.signatureFields)
    ? rawFooterLayout.signatureFields
        .map((s) => cleanOptionalText(s))
        .filter((s): s is string => Boolean(s))
        .slice(0, 4)
    : [];
  const closingText = cleanOptionalText(rawFooterLayout.closingText) ?? '';
  const showTotalMarksInFooter =
    typeof rawFooterLayout.showTotalMarks === 'boolean'
      ? rawFooterLayout.showTotalMarks
      : false;
  const showFooter =
    typeof rawFooterLayout.showFooter === 'boolean'
      ? rawFooterLayout.showFooter
      : Boolean(
          closingText || showTotalMarksInFooter || signatureFields.length > 0
        );
  const showDividerLine =
    typeof rawFooterLayout.showDividerLine === 'boolean'
      ? rawFooterLayout.showDividerLine
      : signatureFields.length > 0;

  const rawWatermarkType =
    typeof rawBranding.watermarkType === 'string'
      ? rawBranding.watermarkType.trim()
      : 'none';
  const watermarkText = cleanOptionalText(rawBranding.watermarkText) ?? '';
  let watermarkType: 'none' | 'text' | 'image' =
    rawWatermarkType === 'image' || rawWatermarkType === 'text'
      ? rawWatermarkType
      : 'none';
  if (watermarkType === 'text' && !watermarkText) {
    watermarkType = 'none';
  }
  const rawOpacity = Number(rawBranding.watermarkOpacity);
  const watermarkOpacity =
    Number.isFinite(rawOpacity) && rawOpacity >= 0.04 && rawOpacity <= 0.3
      ? Number(rawOpacity.toFixed(2))
      : 0.1;

  return createDefaultTemplateDesign({
    presetName: cleanOptionalText(d.presetName) ?? 'تصميم مستورد من القالب',
    useDefaultInstitutionalFallback: false,
    openingPhrase: cleanOptionalText(rawHeaderLayout.openingPhrase) ?? '',
    layoutStructure,
    palette: {
      primaryColor,
      headerBgColor,
      headerTextColor,
      borderColor,
      questionHeaderBgColor,
      tableHeaderBgColor,
    },
    headerLayout: {
      variant,
      dividerStyle,
      emblemPlacement,
      institutionalAlignment,
      showColumnDividers,
      showHeaderBoxBorder,
      studentBarStyle,
      studentFields,
    },
    typographyAndSpacing: {
      baseFontSizePx,
      pageMarginScale,
      lineHeightScale,
      frameCornerStyle,
    },
    questionLayout: {
      containerStyle,
      promptHeaderStyle,
      subItemsColumns,
      showMarksColumn,
      showNumbersColumn,
      showInstructionHeaderRow,
      questionNumberStyle,
      subItemNumberStyle,
      mcqChoicesLayout,
      stripedRows,
    },
    footerLayout: {
      showFooter,
      closingText,
      showTotalMarks: showTotalMarksInFooter,
      signatureFields,
      showDividerLine,
    },
    branding: {
      watermarkType,
      watermarkText,
      watermarkOpacity,
    },
  });
}

function stripRedundantQuestionPrefix(promptTitle: string): string {
  const cleaned = promptTitle
    .replace(
      /^(?:السؤال\s+(?:الأول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|الحادي\s+عشر|الثاني\s+عشر)|Question\s+\d+|[سsQ]\s*[0-9٠-٩]+)\s*[:：\-–.]*\s*/i,
      ''
    )
    .trim();
  return cleaned || promptTitle.trim();
}

function normalizeExtractedQuestions(
  rawQuestions: unknown,
  language: ExamLanguage,
  gender: StudentGender,
  options: {
    questionNumberStyle?: TemplateQuestionNumberStyle;
    docxExtractedImages?: Array<{
      index: number;
      mimeType: string;
      dataUrl: string;
    }>;
  } = {}
): {
  questions: ExamQuestion[];
  extraWarnings: string[];
  questionMediaJobs: TemplateQuestionMediaJob[];
} {
  const list = Array.isArray(rawQuestions) ? rawQuestions : [];
  const isEn = language === 'en';
  const extraWarnings: string[] = [];
  const questionMediaJobs: TemplateQuestionMediaJob[] = [];
  let hadEstimatedMarks = false;
  let hasUnmatchedImageQuestion = false;

  const normalized: ExamQuestion[] = [];
  const shouldStripPrefix = options.questionNumberStyle !== 'none';

  for (const entry of list.slice(0, 20)) {
    if (!entry || typeof entry !== 'object') continue;
    const raw = entry as Record<string, unknown>;
    const rawType =
      typeof raw.type === 'string'
        ? (raw.type.trim().toLowerCase() as QuestionType)
        : 'essay';
    const type: QuestionType = VALID_TEMPLATE_QUESTION_TYPES.has(rawType)
      ? rawType
      : 'essay';

    const rawPrompt =
      cleanOptionalText(raw.promptTitle) ??
      getDefaultPromptTitle(type, gender, language);
    const promptTitle = shouldStripPrefix
      ? stripRedundantQuestionPrefix(rawPrompt)
      : rawPrompt;

    const rawMarks = Number(raw.marks);
    const hasExplicitMarks = Number.isFinite(rawMarks) && rawMarks > 0;
    if (!hasExplicitMarks) {
      hadEstimatedMarks = true;
    }

    if (type === 'matching') {
      const rawPairs = Array.isArray(raw.matchingPairs) ? raw.matchingPairs : [];
      const matchingPairs: MatchingPair[] = rawPairs
        .map((pRaw) => {
          const p = (pRaw && typeof pRaw === 'object' ? pRaw : {}) as Record<
            string,
            unknown
          >;
          const columnA = cleanOptionalText(p.columnA) ?? '';
          const columnB = cleanOptionalText(p.columnB) ?? '';
          if (!columnA && !columnB) return null;
          return {
            id: createId('pair'),
            columnA,
            columnB,
          };
        })
        .filter((p): p is MatchingPair => p !== null);

      if (matchingPairs.length === 0) {
        matchingPairs.push({ id: createId('pair'), columnA: '', columnB: '' });
      }

      normalized.push({
        id: createId('q'),
        type: 'matching',
        promptTitle,
        marks: hasExplicitMarks
          ? rawMarks
          : Math.max(2, matchingPairs.length),
        columnATitle:
          cleanOptionalText(raw.columnATitle) ?? (isEn ? '( A )' : '( أ )'),
        columnBTitle:
          cleanOptionalText(raw.columnBTitle) ?? (isEn ? '( B )' : '( ب )'),
        items: [],
        matchingPairs,
      });
      continue;
    }

    if (type === 'comparison_table') {
      const rawCols = Array.isArray(raw.comparisonColumns)
        ? raw.comparisonColumns
            .map((c) => cleanOptionalText(c) ?? '')
            .filter(Boolean)
        : [];
      const comparisonColumns =
        rawCols.length >= 2
          ? rawCols.slice(0, 4)
          : isEn
            ? ['First Item', 'Second Item']
            : ['العنصر الأول', 'العنصر الثاني'];

      const rawRows = Array.isArray(raw.comparisonRows)
        ? raw.comparisonRows
        : [];
      const comparisonRows: ComparisonRow[] = rawRows
        .map((rRaw) => {
          const r = (rRaw && typeof rRaw === 'object' ? rRaw : {}) as Record<
            string,
            unknown
          >;
          const criterion = cleanOptionalText(r.criterion) ?? '';
          const rawVals = Array.isArray(r.values)
            ? r.values.map((v) => cleanOptionalText(v) ?? '')
            : [];
          if (!criterion && rawVals.every((v) => !v)) return null;
          return {
            id: createId('row'),
            criterion,
            values: comparisonColumns.map((_, idx) => rawVals[idx] ?? ''),
          };
        })
        .filter((r): r is ComparisonRow => r !== null);

      if (comparisonRows.length === 0) {
        comparisonRows.push({
          id: createId('row'),
          criterion: '',
          values: comparisonColumns.map(() => ''),
        });
      }

      normalized.push({
        id: createId('q'),
        type: 'comparison_table',
        promptTitle,
        marks: hasExplicitMarks
          ? rawMarks
          : Math.max(2, comparisonRows.length * 2),
        columnATitle:
          cleanOptionalText(raw.columnATitle) ??
          (isEn ? 'Criterion' : 'وجه المقارنة'),
        comparisonColumns,
        comparisonRows,
        items: [],
      });
      continue;
    }

    const rawItems = Array.isArray(raw.items) ? raw.items : [];
    const items: SubQuestionItem[] = rawItems
      .map((itRaw): SubQuestionItem | null => {
        const it = (itRaw && typeof itRaw === 'object' ? itRaw : {}) as Record<
          string,
          unknown
        >;
        const text = cleanOptionalText(it.text) ?? '';
        if (!text && type !== 'image_question') return null;

        if (type === 'mcq') {
          const rawChoices = Array.isArray(it.choices)
            ? it.choices.map((c) => cleanOptionalText(c) ?? '').filter(Boolean)
            : [];
          const choices =
            rawChoices.length >= 2
              ? rawChoices.slice(0, 5)
              : [...rawChoices, '', ''].slice(0, 3);
          const rawIdx = Number(it.correctChoiceIndex);
          const correctChoiceIndex =
            Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < choices.length
              ? rawIdx
              : 0;
          return {
            id: createId('item'),
            text,
            choices,
            correctChoiceIndex,
          };
        }

        if (type === 'true_false') {
          return {
            id: createId('item'),
            text,
            isTrue: typeof it.isTrue === 'boolean' ? it.isTrue : true,
          };
        }

        if (type === 'essay') {
          const rawLines = Number(it.answerLines);
          const answerLines =
            Number.isInteger(rawLines) && rawLines >= 1 && rawLines <= 4
              ? rawLines
              : 2;
          return {
            id: createId('item'),
            text,
            answerLines,
            answerText: cleanOptionalText(it.answerText) ?? '',
          };
        }

        if (type === 'image_question') {
          return {
            id: createId('item'),
            text,
            answerText: cleanOptionalText(it.answerText) ?? '',
          };
        }

        // fill_blank
        const ensuredText = /(?:\.{3,}|_{3,}|…)/.test(text)
          ? text
          : `${text} ....................`;
        return {
          id: createId('item'),
          text: ensuredText,
          answerText: cleanOptionalText(it.answerText) ?? '',
        };
      })
      .filter((item): item is SubQuestionItem => item !== null);

    if (items.length === 0) {
      if (type === 'image_question') {
        items.push({
          id: createId('item'),
          text: '',
          answerText: '',
        });
      } else {
        items.push({
          id: createId('item'),
          text: promptTitle,
          ...(type === 'mcq' ? { choices: ['', '', ''], correctChoiceIndex: 0 } : {}),
          ...(type === 'true_false' ? { isTrue: true } : {}),
          ...(type === 'essay' ? { answerLines: 2, answerText: '' } : {}),
          ...(type === 'fill_blank' ? { answerText: '' } : {}),
        });
      }
    }

    const qIndex = normalized.length;
    const docxImageIdx = Number(raw.docxImageIndex);
    const matchedDocxImg =
      type === 'image_question' &&
      Number.isInteger(docxImageIdx) &&
      docxImageIdx > 0
        ? options.docxExtractedImages?.find((img) => img.index === docxImageIdx)
        : undefined;

    const imageCropBox =
      type === 'image_question' ? normalizeCropBox(raw.imageCropBox) : null;
    const rawPageNum = Number(raw.imagePageNumber);
    const pageNumber =
      Number.isInteger(rawPageNum) && rawPageNum >= 1 && rawPageNum <= 6
        ? rawPageNum
        : 1;

    if (type === 'image_question') {
      if (!matchedDocxImg && imageCropBox) {
        questionMediaJobs.push({
          questionIndex: qIndex,
          pageNumber,
          cropBox: imageCropBox,
        });
      } else if (!matchedDocxImg && !imageCropBox) {
        hasUnmatchedImageQuestion = true;
      }
    }

    normalized.push({
      id: createId('q'),
      type,
      promptTitle,
      marks: hasExplicitMarks ? rawMarks : Math.max(2, items.length * 2),
      items,
      ...(type === 'image_question'
        ? {
            images: matchedDocxImg
              ? [
                  {
                    id: createId('img'),
                    dataUrl: matchedDocxImg.dataUrl,
                    sizePercent: 55,
                  },
                ]
              : [],
            imageSizePercent: 55,
            imageAlignment: 'center' as const,
            subQuestionPlacement: 'below' as const,
          }
        : {}),
    });
  }

  if (hadEstimatedMarks && normalized.length > 0) {
    extraWarnings.push(
      'بعض الأسئلة في القالب لم تتضمن درجات واضحة؛ تم تقدير درجات مبدئية لها ويمكنك تعديلها بحرية.'
    );
  }
  if (hasUnmatchedImageQuestion) {
    extraWarnings.push(
      'بعض الأسئلة المرتبطة بصور لم يمكن استخراج شكلها تلقائياً؛ يمكنك رفع الصورة داخل بطاقة السؤال بعد التطبيق.'
    );
  }

  return { questions: normalized, extraWarnings, questionMediaJobs };
}

export async function inspectUploadedTemplate({
  file,
  abortSignal,
}: {
  file: UploadedTemplateFile;
  abortSignal?: AbortSignal;
}): Promise<TemplateInspectionResult> {
  if (abortSignal?.aborted) {
    throw new ExamGenerationError('تم إلغاء عملية فحص القالب.', 499);
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new ExamGenerationError(
      'مفتاح الذكاء الاصطناعي GEMINI_API_KEY غير مضبوط على الخادم. يرجى التحقق منه في إعدادات الأسرار (Settings > Secrets).',
      500
    );
  }

  const category = resolveTemplateFileCategory(file);
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  let pdfTotalPages: number | null = null;
  let uploadedFileName: string | null = null;
  const localWarnings: string[] = [];
  const contentParts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
    | { fileData: { fileUri: string; mimeType: string } }
  > = [];

  const INLINE_LIMIT_BYTES = 4 * 1024 * 1024;
  const attachBinary = async (buffer: Buffer, mimeType: string) => {
    if (abortSignal?.aborted) {
      throw new ExamGenerationError('تم إلغاء عملية فحص القالب.', 499);
    }
    if (buffer.length > INLINE_LIMIT_BYTES) {
      try {
        const blob = new Blob([new Uint8Array(buffer)], { type: mimeType });
        let uploaded = await ai.files.upload({
          file: blob,
          config: { mimeType },
        });
        if (uploaded.name) {
          uploadedFileName = uploaded.name;
          let waitCount = 0;
          while (uploaded.state === 'PROCESSING' && waitCount < 30) {
            if (abortSignal?.aborted) {
              throw new ExamGenerationError('تم إلغاء عملية فحص القالب.', 499);
            }
            await new Promise((resolve) => setTimeout(resolve, 1000));
            uploaded = await ai.files.get({ name: uploadedFileName });
            waitCount += 1;
          }
        }
        if (uploaded.uri && uploaded.state !== 'FAILED') {
          contentParts.push({
            fileData: {
              fileUri: uploaded.uri,
              mimeType: uploaded.mimeType ?? mimeType,
            },
          });
          return;
        }
      } catch (err) {
        if (err instanceof ExamGenerationError && err.status === 499) {
          throw err;
        }
        console.warn(
          '[template-inspect] files.upload fallback to inlineData:',
          err instanceof Error ? err.message : String(err)
        );
      }
    }

    contentParts.push({
      inlineData: {
        mimeType,
        data: buffer.toString('base64'),
      },
    });
  };

  const docxExtractedImages: Array<{
    index: number;
    mimeType: string;
    dataUrl: string;
  }> = [];

  if (category.kind === 'pdf') {
    let bufferToSend = file.buffer;
    try {
      const pdfDoc = await PDFDocument.load(file.buffer, {
        ignoreEncryption: true,
      });
      pdfTotalPages = pdfDoc.getPageCount();
      if (pdfTotalPages <= 0) {
        throw new ExamGenerationError('ملف PDF المرفق لا يحتوي على صفحات.', 400);
      }
      if (pdfTotalPages > 6) {
        const subDoc = await PDFDocument.create();
        const copied = await subDoc.copyPages(pdfDoc, [0, 1, 2, 3, 4, 5]);
        copied.forEach((p) => subDoc.addPage(p));
        bufferToSend = Buffer.from(await subDoc.save());
        localWarnings.push(
          `الملف يحتوي على ${pdfTotalPages} صفحة؛ تم فحص أول ٦ صفحات من القالب لضمان سرعة الاستخراج.`
        );
      }
    } catch (err) {
      if (err instanceof ExamGenerationError) throw err;
      // Fallback: let Gemini inspect raw PDF buffer directly if pdf-lib fails on unusual PDF
    }
    await attachBinary(bufferToSend, category.mimeType);
  } else if (category.kind === 'image') {
    pdfTotalPages = 1;
    await attachBinary(file.buffer, category.mimeType);
  } else {
    // Word .docx: extract structured HTML, raw text, and candidate embedded images (emblem/watermark)
    let htmlText = '';
    let rawText = '';
    try {
      const htmlOptions = {
        convertImage: mammoth.images.imgElement(async (image) => {
          const mimeType = (image.contentType || 'image/png').toLowerCase();
          if (
            docxExtractedImages.length < 8 &&
            (mimeType === 'image/png' ||
              mimeType === 'image/jpeg' ||
              mimeType === 'image/jpg' ||
              mimeType === 'image/webp')
          ) {
            try {
              const base64 = await image.readAsBase64String();
              if (base64.length >= 600 && base64.length <= 750000) {
                const idx = docxExtractedImages.length + 1;
                const safeMime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType;
                docxExtractedImages.push({
                  index: idx,
                  mimeType: safeMime,
                  dataUrl: `data:${safeMime};base64,${base64}`,
                });
                return { src: `[EMBEDDED_IMAGE_${idx}]` };
              }
            } catch {
              // Ignore unreadable embedded media
            }
          }
          return { src: '[EMBEDDED_IMAGE]' };
        }),
      };

      const [htmlRes, textRes] = await Promise.all([
        mammoth.convertToHtml({ buffer: file.buffer }, htmlOptions),
        mammoth.extractRawText({ buffer: file.buffer }),
      ]);
      htmlText = (htmlRes.value ?? '')
        .replace(/data:image\/[^"']+/gi, '[EMBEDDED_IMAGE]')
        .trim();
      rawText = (textRes.value ?? '').trim();
    } catch {
      throw new ExamGenerationError(
        'تعذر قراءة ملف Word (.docx). تأكد من أن الملف سليم وغير محمي بكلمة مرور.',
        400
      );
    }

    if (!rawText && !htmlText) {
      throw new ExamGenerationError(
        'ملف Word المرفق فارغ أو لا يحتوي على نصوص مقروءة.',
        400
      );
    }

    contentParts.push({
      text: [
        `اسم الملف: ${file.originalname}`,
        `عدد الصور المضمنة المستخرجة من الملف: ${docxExtractedImages.length}`,
        'البنية المستخرجة من ملف Word (HTML مبسط يحفظ الجداول والعناوين ومواضع الصور المرقمة):',
        htmlText.slice(0, 75000),
        '',
        'النص الخام المساند:',
        rawText.slice(0, 45000),
      ].join('\n'),
    });

    // Attach up to 5 candidate embedded images so Gemini can identify emblems, watermark, and question figures
    docxExtractedImages.slice(0, 5).forEach((img) => {
      const commaIdx = img.dataUrl.indexOf(',');
      if (commaIdx > 0) {
        contentParts.push({
          text: `الصورة المضمنة رقم ${img.index} ([EMBEDDED_IMAGE_${img.index}]):`,
        });
        contentParts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.dataUrl.slice(commaIdx + 1),
          },
        });
      }
    });
  }

  const promptText = [
    'حلّل ملف قالب الاختبار المرفق بدقة بصرية وهندسية متطابقة تماماً مع الورقة الأصلية بحيث ينتج التطبيق ورقة مطابقة في الترويسة والألوان والحدود والأسئلة والتذييل.',
    '',
    '١. الترويسة (header):',
    '- استخرج بدقة ما تجده مكتوباً فقط في: الدولة (country)، الوزارة (ministry)، المديرية/المحافظة (directorate)، اسم المدرسة (schoolName)، عنوان الاختبار (examTitle)، المادة (subject)، الصف (grade)، الشعبة (sectionLabel)، النموذج (modelLabel)، العام الدراسي (academicYear)، وعبارة التوجيه العامة (instructionText).',
    '- إذا كان أي حقل غير موجود في القالب (مثل instructionText إن لم توجد عبارة توجيه أعلى الأسئلة) اتركه نصاً فارغاً "" ولا تخمنه.',
    '',
    '٢. إعدادات الصفحة الأساسية (pageSetup):',
    '- language: "ar" أو "en".',
    '- numeralSystem: "arabic_indic" أو "western".',
    '- studentGender: "female" أو "male".',
    '- pageOrientation: "landscape" أو "portrait".',
    '- pageBorderStyle: "double" | "single" | "thick" | "none" (اختر "none" إذا لم يكن للورقة إطار خارجي محيط بالصفحة).',
    '- pageLayoutMode: "single_page" أو "two_pages".',
    '- pageFontFamily: أقرب خط رسمي من بين: "noto_naskh", "amiri", "tajawal", "cairo", "ibm_plex", "noto_sans".',
    '',
    '٣. الهوية التصميمية والتنسيق الهندسي المطابق (design):',
    '- layoutStructure:',
    '  * "fused_box": الترويسة وجدول الأسئلة متصلان مباشرة داخل إطار واحد مشترك بدون فراغ بينهما.',
    '  * "separated_sections": الترويسة قسم مستقل في الأعلى يليه فراغ واضح ثم قسم الأسئلة (جدول أو بطاقات أو أسئلة حرة)، سواء بإطار صفحة خارجي أو بدونه.',
    '- palette (بصيغة #RRGGBB الفعلية المرصودة في القالب):',
    '  * primaryColor, headerBgColor, headerTextColor, borderColor, questionHeaderBgColor, tableHeaderBgColor.',
    '- headerLayout:',
    '  * variant: "three_column_classic" | "top_banner_student_bar" | "two_column_split" | "centered_emblem_compact".',
    '  * dividerStyle: "solid" | "double" | "dashed" | "none".',
    '  * emblemPlacement: "center" | "start" | "end" | "none" (اختر "none" إذا لم يوجد شعار).',
    '  * institutionalAlignment: محاذاة نصوص الجهة/المدرسة ("start" أو "center" أو "end").',
    '  * showColumnDividers: true إذا كانت أعمدة الترويسة مفصولة بخطوط عمودية ظاهرة.',
    '  * showHeaderBoxBorder: true إذا كانت الترويسة محاطة بإطار/صندوق مستقل.',
    '  * studentBarStyle: "bordered_cells" إذا كانت حقول الطالب/المادة/الزمن داخل خلايا جدول بحدود، "inline_bar" إذا كانت في شريط أفقي متصل، أو "clean_lines" إذا كانت أسطراً متراصة بدون حدود.',
    '  * openingPhrase: عبارة البسملة أو الافتتاحية إذا وجدت في القالب وإلا "".',
    '  * studentFields: مصفوفة بحقول بيانات الطالب/الاختبار المرصودة بالترتيب (الاسم، رقم الجلوس، الصف، الشعبة، المادة، الزمن، التاريخ، الدرجة الكلية...) مع label و value و showDottedLine.',
    '- typographyAndSpacing:',
    '  * baseFontSizePx (11 إلى 15), pageMarginScale ("compact" | "normal" | "wide"), lineHeightScale ("tight" | "normal" | "relaxed"), frameCornerStyle ("sharp" | "rounded").',
    '- questionLayout:',
    '  * containerStyle: "table_grid" | "bordered_cards" | "numbered_blocks" | "minimal_clean".',
    '  * promptHeaderStyle: "underline" | "shaded_bar" | "accent_pill" | "plain_bold".',
    '  * subItemsColumns: 2 إذا كانت الفقرات موزعة في عمودين، وإلا 1.',
    '  * showMarksColumn: true أو false.',
    '  * showNumbersColumn: true أو false (في table_grid هل يوجد عمود جانبي لأرقام الأسئلة).',
    '  * showInstructionHeaderRow: true إذا وُجد صف عنوان/توجيه أعلى جدول الأسئلة مثل (س | أجب عن... | د)، و false إذا بدأت الأسئلة مباشرة.',
    '  * questionNumberStyle: "short_q" (س١/Q1) | "ordinal" (السؤال الأول/Question 1) | "numeric_dash" (١-) | "numeric_dot" (١.) | "none".',
    '  * subItemNumberStyle: "paren" (١)) | "dash" (١-) | "dot" (١.) | "alpha" (أ) / a)).',
    '  * mcqChoicesLayout: "inline_parens" (داخل أقواس بجانب النص) | "lettered_inline" (أ) ... ب) ... ج) في سطر) | "grid_2col" (شبكة عمودين تحت السؤال) | "stacked" (خيار في كل سطر).',
    '  * stripedRows: true إذا كانت صفوف الأسئلة تتناوب في لون خلفية خفيف.',
    '- footerLayout (التذييل والتوقيعات أسفل الورقة):',
    '  * showFooter: true إذا وجدت عبارة ختامية أو إجمالي درجات أو حقول توقيع.',
    '  * closingText: النص الختامي الحقيقي إن وجد (مثلاً: انتهت الأسئلة مع تمنياتنا لكم بالتوفيق) وإلا "".',
    '  * showTotalMarks: true إذا ظهر في التذييل إجمالي الدرجات.',
    '  * signatureFields: مصفوفة بأسماء حقول التوقيع المرصودة أسفل الورقة (مثل: ["معلم المادة:", "مدير المدرسة:"]) أو [].',
    '  * showDividerLine: true إذا فصل خط أفقي التذييل عن الأسئلة.',
    '- branding: watermarkType ("none" | "text" | "image"), watermarkText, watermarkOpacity.',
    '',
    '٤. إحداثيات الوسائط والصور المضمنة (mediaBoxes):',
    '- للصور وPDF (في الصفحة الأولى):',
    '  * emblemCropBox: [ymin, xmin, ymax, xmax] بمقياس 0 إلى 1000 للشعار الرئيسي (أو null).',
    '  * secondaryEmblemCropBox: [ymin, xmin, ymax, xmax] إذا وجد شعار ثانٍ في الطرف الآخر من الترويسة (أو null).',
    '  * watermarkCropBox: [ymin, xmin, ymax, xmax] للعلامة المائية الرسومية المنفصلة (أو null).',
    '- لملفات Word (.docx): docxEmblemImageIndex, docxSecondaryEmblemImageIndex, docxWatermarkImageIndex (0 إذا لم توجد).',
    '',
    '٥. الأسئلة (questions):',
    '- استخرج جميع الأسئلة كما هي بالترتيب، وضع عنوان السؤال بدون تكرار بادئة مثل "س١:" أو "السؤال الأول:" داخل promptTitle إذا كانت مشمولة في questionNumberStyle.',
    '- إذا احتوى السؤال على رسم هندسي أو شكل توضيحي أو خريطة أو صورة، استخدم type: "image_question" وحدد imageCropBox [ymin, xmin, ymax, xmax] و imagePageNumber (رقم الصفحة 1..6) للصور/PDF أو docxImageIndex لملفات Word.',
    '',
    '٦. الملخص والتنبيهات (summary, warnings):',
    '- صف التصميم المستخلص والمحتوى بإيجاز ووضوح باللغة العربية.',
  ].join('\n');

  contentParts.push({ text: promptText });

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      summary: { type: Type.STRING },
      warnings: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      header: {
        type: Type.OBJECT,
        properties: {
          country: { type: Type.STRING },
          ministry: { type: Type.STRING },
          directorate: { type: Type.STRING },
          schoolName: { type: Type.STRING },
          examTitle: { type: Type.STRING },
          subject: { type: Type.STRING },
          grade: { type: Type.STRING },
          sectionLabel: { type: Type.STRING },
          modelLabel: { type: Type.STRING },
          academicYear: { type: Type.STRING },
          instructionText: { type: Type.STRING },
        },
      },
      pageSetup: {
        type: Type.OBJECT,
        properties: {
          language: { type: Type.STRING },
          numeralSystem: { type: Type.STRING },
          studentGender: { type: Type.STRING },
          pageOrientation: { type: Type.STRING },
          pageBorderStyle: { type: Type.STRING },
          pageLayoutMode: { type: Type.STRING },
          pageFontFamily: { type: Type.STRING },
        },
      },
      design: {
        type: Type.OBJECT,
        properties: {
          presetName: { type: Type.STRING },
          layoutStructure: { type: Type.STRING },
          palette: {
            type: Type.OBJECT,
            properties: {
              primaryColor: { type: Type.STRING },
              headerBgColor: { type: Type.STRING },
              headerTextColor: { type: Type.STRING },
              borderColor: { type: Type.STRING },
              questionHeaderBgColor: { type: Type.STRING },
              tableHeaderBgColor: { type: Type.STRING },
            },
          },
          headerLayout: {
            type: Type.OBJECT,
            properties: {
              variant: { type: Type.STRING },
              dividerStyle: { type: Type.STRING },
              emblemPlacement: { type: Type.STRING },
              institutionalAlignment: { type: Type.STRING },
              showColumnDividers: { type: Type.BOOLEAN },
              showHeaderBoxBorder: { type: Type.BOOLEAN },
              studentBarStyle: { type: Type.STRING },
              openingPhrase: { type: Type.STRING },
              studentFields: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    value: { type: Type.STRING },
                    showDottedLine: { type: Type.BOOLEAN },
                  },
                  required: ['label'],
                },
              },
            },
          },
          typographyAndSpacing: {
            type: Type.OBJECT,
            properties: {
              baseFontSizePx: { type: Type.INTEGER },
              pageMarginScale: { type: Type.STRING },
              lineHeightScale: { type: Type.STRING },
              frameCornerStyle: { type: Type.STRING },
            },
          },
          questionLayout: {
            type: Type.OBJECT,
            properties: {
              containerStyle: { type: Type.STRING },
              promptHeaderStyle: { type: Type.STRING },
              subItemsColumns: { type: Type.INTEGER },
              showMarksColumn: { type: Type.BOOLEAN },
              showNumbersColumn: { type: Type.BOOLEAN },
              showInstructionHeaderRow: { type: Type.BOOLEAN },
              questionNumberStyle: { type: Type.STRING },
              subItemNumberStyle: { type: Type.STRING },
              mcqChoicesLayout: { type: Type.STRING },
              stripedRows: { type: Type.BOOLEAN },
            },
          },
          footerLayout: {
            type: Type.OBJECT,
            properties: {
              showFooter: { type: Type.BOOLEAN },
              closingText: { type: Type.STRING },
              showTotalMarks: { type: Type.BOOLEAN },
              signatureFields: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              showDividerLine: { type: Type.BOOLEAN },
            },
          },
          branding: {
            type: Type.OBJECT,
            properties: {
              watermarkType: { type: Type.STRING },
              watermarkText: { type: Type.STRING },
              watermarkOpacity: { type: Type.NUMBER },
            },
          },
        },
      },
      mediaBoxes: {
        type: Type.OBJECT,
        properties: {
          emblemCropBox: {
            type: Type.ARRAY,
            items: { type: Type.INTEGER },
          },
          secondaryEmblemCropBox: {
            type: Type.ARRAY,
            items: { type: Type.INTEGER },
          },
          watermarkCropBox: {
            type: Type.ARRAY,
            items: { type: Type.INTEGER },
          },
          docxEmblemImageIndex: { type: Type.INTEGER },
          docxSecondaryEmblemImageIndex: { type: Type.INTEGER },
          docxWatermarkImageIndex: { type: Type.INTEGER },
        },
      },
      questions: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING },
            promptTitle: { type: Type.STRING },
            marks: { type: Type.NUMBER },
            columnATitle: { type: Type.STRING },
            columnBTitle: { type: Type.STRING },
            imageCropBox: {
              type: Type.ARRAY,
              items: { type: Type.INTEGER },
            },
            imagePageNumber: { type: Type.INTEGER },
            docxImageIndex: { type: Type.INTEGER },
            comparisonColumns: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            comparisonRows: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  criterion: { type: Type.STRING },
                  values: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['criterion', 'values'],
              },
            },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  text: { type: Type.STRING },
                  choices: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  correctChoiceIndex: { type: Type.INTEGER },
                  isTrue: { type: Type.BOOLEAN },
                  answerText: { type: Type.STRING },
                  answerLines: { type: Type.INTEGER },
                },
              },
            },
            matchingPairs: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  columnA: { type: Type.STRING },
                  columnB: { type: Type.STRING },
                },
                required: ['columnA', 'columnB'],
              },
            },
          },
          required: ['type', 'promptTitle'],
        },
      },
    },
    required: ['summary', 'header', 'pageSetup', 'design', 'questions'],
  };

  const systemInstruction =
    'أنت محلل ومهندس قوالب اختبارات مدرسية محترف. مهمتك قراءة نماذج الاختبارات المرفقة (PDF أو Word أو صور) واستخراج الترويسة وحقول بيانات الطالب والألوان والتنسيق البصري وتخطيط الأسئلة ومواضع الشعار والعلامة المائية بدقة وأمانة في كائن JSON مطابق للمخطط المطلوب دون أي نص إضافي خارج JSON ودون اختراع محتوى غير موجود في القالب.';

  const modelCandidates: Array<{
    model: string;
    thinkingLevel?: ThinkingLevel;
    attempts: number;
    timeoutMs: number;
  }> = [
    {
      model: 'gemini-4-hydrogen',
      thinkingLevel: ThinkingLevel.LOW,
      attempts: 2,
      timeoutMs: 90000,
    },
    {
      model: 'gemini-3.1-flash-lite',
      attempts: 2,
      timeoutMs: 55000,
    },
  ];

  try {
    let response;
    let lastError: unknown = null;

    outer: for (let cIdx = 0; cIdx < modelCandidates.length; cIdx += 1) {
      const candidate = modelCandidates[cIdx];
      const hasNextCandidate = cIdx < modelCandidates.length - 1;

      for (let attempt = 1; attempt <= candidate.attempts; attempt += 1) {
        if (abortSignal?.aborted) {
          throw new ExamGenerationError('تم إلغاء عملية فحص القالب.', 499);
        }

        const controller = new AbortController();
        const onExternalAbort = () => {
          controller.abort(new Error('USER_CANCELLED'));
        };
        abortSignal?.addEventListener('abort', onExternalAbort, { once: true });

        const timeoutHandle = setTimeout(() => {
          controller.abort(
            new Error(
              `DEADLINE_EXCEEDED: model ${candidate.model} timed out after ${candidate.timeoutMs}ms`
            )
          );
        }, candidate.timeoutMs);

        try {
          response = await ai.models.generateContent({
            model: candidate.model,
            contents: { parts: contentParts },
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema,
              abortSignal: controller.signal,
              ...(candidate.thinkingLevel
                ? { thinkingConfig: { thinkingLevel: candidate.thinkingLevel } }
                : {}),
            },
          });
          clearTimeout(timeoutHandle);
          abortSignal?.removeEventListener('abort', onExternalAbort);
          break outer;
        } catch (innerErr) {
          clearTimeout(timeoutHandle);
          abortSignal?.removeEventListener('abort', onExternalAbort);

          const innerMsg =
            innerErr instanceof Error ? innerErr.message : String(innerErr);
          if (abortSignal?.aborted || innerMsg.includes('USER_CANCELLED')) {
            throw new ExamGenerationError('تم إلغاء عملية فحص القالب.', 499);
          }

          lastError = innerErr;

          const isAuthError =
            innerMsg.includes('403') ||
            innerMsg.includes('PERMISSION_DENIED') ||
            (innerMsg.includes('400') && innerMsg.includes('API_KEY_INVALID'));
          if (isAuthError) {
            throw innerErr;
          }

          const isTimeout =
            controller.signal.aborted ||
            innerMsg.includes('AbortError') ||
            innerMsg.includes('DEADLINE_EXCEEDED') ||
            innerMsg.includes('504');

          const isTransient =
            isTimeout ||
            innerMsg.includes('503') ||
            innerMsg.includes('UNAVAILABLE') ||
            innerMsg.includes('429') ||
            innerMsg.includes('RESOURCE_EXHAUSTED') ||
            innerMsg.includes('500') ||
            innerMsg.includes('INTERNAL') ||
            innerMsg.includes('fetch failed') ||
            innerMsg.includes('ECONNRESET');

          if (isTimeout || !isTransient) {
            if (hasNextCandidate) {
              break;
            }
            throw innerErr;
          }

          if (attempt < candidate.attempts) {
            const delayMs = attempt * 700 + Math.floor(Math.random() * 300);
            await new Promise((resolve) => setTimeout(resolve, delayMs));
          }
        }
      }
    }

    if (!response) {
      if (lastError) throw lastError;
      throw new ExamGenerationError(
        'تعذر استلام نتيجة فحص القالب من الخادم. يرجى المحاولة مرة أخرى.',
        502
      );
    }

    const parsed = tryParseJson(response.text ?? '');
    if (!parsed) {
      throw new ExamGenerationError(
        'تعذر تفسير مخرجات فحص القالب؛ يرجى المحاولة مرة أخرى أو التأكد من وضوح الملف المرفق.',
        502
      );
    }

    const detectedHeader = normalizeDetectedHeader(parsed.header);
    const rawQCount = Array.isArray(parsed.questions)
      ? parsed.questions.length
      : 0;
    const detectedPageSetup = normalizeDetectedPageSetup(
      parsed.pageSetup,
      detectedHeader,
      rawQCount
    );

    const rawMediaBoxes = (
      parsed.mediaBoxes && typeof parsed.mediaBoxes === 'object'
        ? parsed.mediaBoxes
        : {}
    ) as Record<string, unknown>;

    const emblemCropBox = normalizeCropBox(rawMediaBoxes.emblemCropBox);
    const secondaryEmblemCropBox = normalizeCropBox(
      rawMediaBoxes.secondaryEmblemCropBox
    );
    const watermarkCropBox = normalizeCropBox(rawMediaBoxes.watermarkCropBox);

    const docxEmblemIdx = Number(rawMediaBoxes.docxEmblemImageIndex);
    const docxSecondaryEmblemIdx = Number(
      rawMediaBoxes.docxSecondaryEmblemImageIndex
    );
    const docxWatermarkIdx = Number(rawMediaBoxes.docxWatermarkImageIndex);

    const matchedDocxEmblem =
      category.kind === 'docx' && docxExtractedImages.length > 0
        ? (docxExtractedImages.find((img) => img.index === docxEmblemIdx) ??
          (docxEmblemIdx !== 0 ? docxExtractedImages[0] : undefined))
        : undefined;

    const matchedDocxSecondaryEmblem =
      category.kind === 'docx' &&
      docxExtractedImages.length > 0 &&
      docxSecondaryEmblemIdx > 0 &&
      docxSecondaryEmblemIdx !== docxEmblemIdx
        ? docxExtractedImages.find(
            (img) => img.index === docxSecondaryEmblemIdx
          )
        : undefined;

    const matchedDocxWatermark =
      category.kind === 'docx' && docxExtractedImages.length > 0
        ? docxExtractedImages.find((img) => img.index === docxWatermarkIdx)
        : undefined;

    const hasEmblemCandidate = Boolean(
      matchedDocxEmblem || emblemCropBox
    );

    const detectedDesign = normalizeDetectedDesign(
      parsed.design,
      detectedHeader,
      detectedPageSetup,
      hasEmblemCandidate
    );

    if (matchedDocxSecondaryEmblem) {
      detectedDesign.headerLayout.secondaryEmblemUrl =
        matchedDocxSecondaryEmblem.dataUrl;
    }

    if (matchedDocxWatermark) {
      detectedDesign.branding.watermarkType = 'image';
      detectedDesign.branding.watermarkUrl = matchedDocxWatermark.dataUrl;
    }

    const { questions, extraWarnings, questionMediaJobs } =
      normalizeExtractedQuestions(
        parsed.questions,
        detectedPageSetup.language ?? 'ar',
        detectedPageSetup.studentGender ?? 'female',
        {
          questionNumberStyle: detectedDesign.questionLayout.questionNumberStyle,
          docxExtractedImages,
        }
      );

    const modelWarnings = Array.isArray(parsed.warnings)
      ? parsed.warnings
          .map((w) => cleanOptionalText(w))
          .filter((w): w is string => Boolean(w))
      : [];

    const warnings = Array.from(
      new Set([...localWarnings, ...modelWarnings, ...extraWarnings])
    );

    const headerFieldsCount = Object.values(detectedHeader).filter(Boolean).length;
    const totalMarks = calculateTotalMarks(questions);
    const summary =
      cleanOptionalText(parsed.summary) ??
      `تم فحص القالب بنجاح: ${headerFieldsCount} حقول ترويسة و${questions.length} أسئلة بإجمالي ${totalMarks} درجة.`;

    return {
      fileName: file.originalname,
      fileSize: file.size,
      pdfTotalPages,
      summary,
      warnings,
      detectedHeader,
      detectedPageSetup,
      detectedDesign,
      questions,
      headerFieldsCount,
      totalMarks,
      ...(matchedDocxEmblem ? { extractedEmblemUrl: matchedDocxEmblem.dataUrl } : {}),
      ...(matchedDocxSecondaryEmblem
        ? { extractedSecondaryEmblemUrl: matchedDocxSecondaryEmblem.dataUrl }
        : {}),
      ...(matchedDocxWatermark
        ? { extractedWatermarkUrl: matchedDocxWatermark.dataUrl }
        : {}),
      emblemCropBox,
      secondaryEmblemCropBox,
      watermarkCropBox,
      ...(questionMediaJobs.length > 0 ? { questionMediaJobs } : {}),
    };
  } catch (err) {
    if (err instanceof ExamGenerationError) {
      throw err;
    }
    const message = err instanceof Error ? err.message : String(err);
    if (abortSignal?.aborted || message.includes('USER_CANCELLED')) {
      throw new ExamGenerationError('تم إلغاء عملية فحص القالب.', 499);
    }
    if (message.includes('403') || message.includes('PERMISSION_DENIED')) {
      throw new ExamGenerationError(
        'تم رفض صلاحية الوصول لمفتاح Gemini API. يرجى التحقق من المفتاح في إعدادات الأسرار (Settings > Secrets).',
        403
      );
    }
    if (message.includes('400') && message.includes('API_KEY_INVALID')) {
      throw new ExamGenerationError(
        'مفتاح Gemini API غير صالح. يرجى تحديثه في إعدادات الأسرار (Settings > Secrets).',
        400
      );
    }
    if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
      throw new ExamGenerationError(
        'تم تجاوز حد الطلبات مؤقتاً على خدمة الذكاء الاصطناعي؛ يرجى الانتظار قليلاً ثم إعادة المحاولة.',
        429
      );
    }
    if (
      message.includes('AbortError') ||
      message.includes('DEADLINE_EXCEEDED') ||
      message.includes('timed out') ||
      message.includes('504')
    ) {
      throw new ExamGenerationError(
        'استغرق فحص الملف وقتاً أطول من المعتاد؛ يرجى تجربة ملف أصغر أو صورة أوضح.',
        504
      );
    }

    throw new ExamGenerationError(
      'حدث خطأ أثناء فحص القالب المرفق. يرجى التأكد من وضوح الملف وإعادة المحاولة.',
      500
    );
  } finally {
    if (uploadedFileName) {
      try {
        await ai.files.delete({ name: uploadedFileName });
      } catch {
        // Ignore temp file cleanup errors
      }
    }
  }
}
