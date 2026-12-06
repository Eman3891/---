export type StudentGender = 'female' | 'male';

export type NumeralSystem = 'arabic_indic' | 'western';

export type QuestionType =
  | 'fill_blank'
  | 'mcq'
  | 'true_false'
  | 'matching'
  | 'text_image_matching'
  | 'comparison_table'
  | 'essay'
  | 'image_question';

export type ExamLanguage = 'ar' | 'en';

export type ExamDifficulty = 'easy' | 'medium' | 'hard' | 'progressive';

export type ExamHeaderFontFamily =
  | 'default'
  | 'ruqaa'
  | 'cairo'
  | 'amiri'
  | 'noto_naskh'
  | 'tajawal'
  | 'ibm_plex'
  | 'noto_kufi';

export interface ExamHeaderConfig {
  country: string;
  ministry: string;
  directorate: string;
  schoolName: string;
  examTitle: string;
  subject: string;
  grade: string;
  sectionLabel: string;
  modelLabel: string;
  academicYear: string;
  studentGender: StudentGender;
  numeralSystem: NumeralSystem;
  language?: ExamLanguage;
  instructionText: string;
  showEmblem: boolean;
  emblemUrl?: string;
  emblemAspectRatio?: number;
  fontFamily?: ExamHeaderFontFamily;
}

export interface SubQuestionItem {
  id: string;
  text: string;
  choices?: string[];
  correctChoiceIndex?: number;
  isTrue?: boolean;
  answerText?: string;
  answerLines?: number;
  sourcePage?: number;
}

export interface MatchingPair {
  id: string;
  columnA: string;
  columnB: string;
  sourcePage?: number;
}

export interface ComparisonRow {
  id: string;
  criterion: string; // وجه المقارنة
  values: string[]; // قيم أعمدة المقارنة
  sourcePage?: number;
}

export type ImageAlignment = 'right' | 'center' | 'left';

export type SubQuestionPlacement = 'below' | 'beside';

export interface QuestionImageItem {
  id: string;
  dataUrl: string;
  caption?: string;
  sizePercent: number;
  aspectRatio?: number;
  answerText?: string;
}

export interface ExamQuestion {
  id: string;
  type: QuestionType;
  promptTitle: string;
  marks: number;
  items: SubQuestionItem[];
  matchingPairs?: MatchingPair[];
  columnATitle?: string;
  columnBTitle?: string;
  comparisonColumns?: string[];
  comparisonRows?: ComparisonRow[];
  images?: QuestionImageItem[];
  imageSizePercent?: number;
  imageAlignment?: ImageAlignment;
  subQuestionPlacement?: SubQuestionPlacement;
}

export type ExamPageLayoutMode = 'single_page' | 'two_pages';
export type ExamPageOrientation = 'portrait' | 'landscape';
export type ExamPageBorderStyle = 'double' | 'single' | 'thick' | 'none';
export type ExamFontFamily =
  | 'tajawal'
  | 'amiri'
  | 'noto_naskh'
  | 'cairo'
  | 'ibm_plex'
  | 'noto_sans';

export type ExamPrintColorMode = 'color' | 'normal';

export type TemplateHeaderLayoutVariant =
  | 'three_column_classic'
  | 'top_banner_student_bar'
  | 'two_column_split'
  | 'centered_emblem_compact';

export type TemplateQuestionContainerStyle =
  | 'table_grid'
  | 'bordered_cards'
  | 'numbered_blocks'
  | 'minimal_clean';

export type TemplatePromptHeaderStyle =
  | 'underline'
  | 'shaded_bar'
  | 'accent_pill'
  | 'plain_bold';

export type TemplateDividerStyle = 'solid' | 'double' | 'dashed' | 'none';
export type TemplateMarginScale = 'compact' | 'normal' | 'wide';
export type TemplateLineHeightScale = 'tight' | 'normal' | 'relaxed';
export type TemplateNormalizedCropBox = [number, number, number, number];
export type TemplateLayoutStructure = 'fused_box' | 'separated_sections';
export type TemplateStudentBarStyle =
  | 'inline_bar'
  | 'bordered_cells'
  | 'clean_lines';
export type TemplateQuestionNumberStyle =
  | 'short_q'
  | 'ordinal'
  | 'numeric_dash'
  | 'numeric_dot'
  | 'none';
export type TemplateSubItemNumberStyle = 'paren' | 'dash' | 'dot' | 'alpha';
export type TemplateMcqChoicesLayout =
  | 'inline_parens'
  | 'lettered_inline'
  | 'grid_2col'
  | 'stacked';

export interface TemplateStudentField {
  id: string;
  label: string;
  value: string;
  showDottedLine?: boolean;
}

export interface TemplateQuestionMediaJob {
  questionIndex: number;
  pageNumber: number;
  cropBox: TemplateNormalizedCropBox;
}

export interface ExamTemplateDesign {
  presetName?: string;
  useDefaultInstitutionalFallback?: boolean;
  openingPhrase?: string;
  layoutStructure?: TemplateLayoutStructure;
  palette: {
    primaryColor: string;
    headerBgColor: string;
    headerTextColor: string;
    borderColor: string;
    questionHeaderBgColor: string;
    tableHeaderBgColor: string;
  };
  headerLayout: {
    variant: TemplateHeaderLayoutVariant;
    dividerStyle: TemplateDividerStyle;
    emblemPlacement: 'center' | 'start' | 'end' | 'none';
    institutionalAlignment?: 'start' | 'center' | 'end';
    showColumnDividers?: boolean;
    showHeaderBoxBorder?: boolean;
    studentBarStyle?: TemplateStudentBarStyle;
    secondaryEmblemUrl?: string;
    secondaryEmblemAspectRatio?: number;
    studentFields: TemplateStudentField[];
  };
  typographyAndSpacing: {
    baseFontSizePx: number;
    pageMarginScale: TemplateMarginScale;
    lineHeightScale: TemplateLineHeightScale;
    frameCornerStyle: 'sharp' | 'rounded';
  };
  questionLayout: {
    containerStyle: TemplateQuestionContainerStyle;
    promptHeaderStyle: TemplatePromptHeaderStyle;
    subItemsColumns: 1 | 2;
    showMarksColumn: boolean;
    showNumbersColumn: boolean;
    showInstructionHeaderRow?: boolean;
    questionNumberStyle?: TemplateQuestionNumberStyle;
    subItemNumberStyle?: TemplateSubItemNumberStyle;
    mcqChoicesLayout?: TemplateMcqChoicesLayout;
    stripedRows?: boolean;
  };
  footerLayout?: {
    showFooter: boolean;
    closingText: string;
    showTotalMarks: boolean;
    signatureFields: string[];
    showDividerLine?: boolean;
  };
  branding: {
    watermarkType: 'none' | 'text' | 'image';
    watermarkText?: string;
    watermarkUrl?: string;
    watermarkOpacity: number;
  };
}

export interface ExamDocument {
  id: string;
  title: string;
  updatedAt: string;
  pageLayoutMode?: ExamPageLayoutMode;
  pageOrientation?: ExamPageOrientation;
  pageBorderStyle?: ExamPageBorderStyle;
  pageFontFamily?: ExamFontFamily;
  pageFontSize?: number;
  templateDesign?: ExamTemplateDesign;
  header: ExamHeaderConfig;
  questions: ExamQuestion[];
  autoExamMeta?: AutoExamMetadata;
}

export type SchoolHeaderPreset = ExamHeaderConfig;

export interface CurriculumLesson {
  id: string;
  title: string;
  pageNumber: number;
  keyTopics: string[];
}

export interface CurriculumUnit {
  id: string;
  title: string;
  semester: string;
  lessons: CurriculumLesson[];
}

export type PageSelectionMode = 'all' | 'range' | 'custom';

export interface AutoQuestionSpec {
  id: string;
  type: QuestionType;
  itemCount: number;
  marks: number;
  comparisonColumnCount?: number;
}

export type AutoExamStatus = 'success' | 'needs_clarification';

export interface AutoAnswerKeyEntry {
  questionNumber: number;
  subNumber: number;
  questionType: QuestionType;
  promptExcerpt: string;
  answerText: string;
  marks: number;
  sourcePage?: number;
  isBlankSlot?: boolean;
}

export interface AutoExamMetadata {
  referenceFileName: string;
  referenceFileSize: number;
  pdfTotalPages?: number | null;
  pageMode: PageSelectionMode;
  pageFrom?: string;
  pageTo?: string;
  customPages?: string;
  selectedPages?: number[] | null;
  difficulty: ExamDifficulty;
  instructions?: string;
  specs: AutoQuestionSpec[];
  sourceSummary?: string;
  warningMessage?: string;
  status?: AutoExamStatus;
  blankSlotsCount?: number;
  answerKey?: AutoAnswerKeyEntry[];
  generatedAt: string;
}

export interface AutoGenerateExamResult {
  status: AutoExamStatus;
  questions: ExamQuestion[];
  sourceSummary?: string;
  warningMessage?: string;
  totalQuestions?: number;
  totalMarks?: number;
  answerKey?: AutoAnswerKeyEntry[];
  blankSlotsCount?: number;
}

export interface DetectedTemplateHeader {
  country?: string;
  ministry?: string;
  directorate?: string;
  schoolName?: string;
  examTitle?: string;
  subject?: string;
  grade?: string;
  sectionLabel?: string;
  modelLabel?: string;
  academicYear?: string;
  instructionText?: string;
}

export interface DetectedTemplatePageSetup {
  language?: ExamLanguage;
  numeralSystem?: NumeralSystem;
  studentGender?: StudentGender;
  pageOrientation?: ExamPageOrientation;
  pageBorderStyle?: ExamPageBorderStyle;
  pageLayoutMode?: ExamPageLayoutMode;
  pageFontFamily?: ExamFontFamily;
  pageFontSize?: number;
}

export interface TemplateInspectionResult {
  fileName: string;
  fileSize: number;
  pdfTotalPages?: number | null;
  summary: string;
  warnings: string[];
  detectedHeader: DetectedTemplateHeader;
  detectedPageSetup: DetectedTemplatePageSetup;
  detectedDesign: ExamTemplateDesign;
  questions: ExamQuestion[];
  headerFieldsCount: number;
  totalMarks: number;
  extractedEmblemUrl?: string;
  extractedEmblemAspectRatio?: number;
  extractedSecondaryEmblemUrl?: string;
  extractedSecondaryEmblemAspectRatio?: number;
  extractedWatermarkUrl?: string;
  emblemCropBox?: TemplateNormalizedCropBox | null;
  secondaryEmblemCropBox?: TemplateNormalizedCropBox | null;
  watermarkCropBox?: TemplateNormalizedCropBox | null;
  questionMediaJobs?: TemplateQuestionMediaJob[];
}

export interface ApplyReadyTemplateOptions {
  inspection: TemplateInspectionResult;
  applyHeader: boolean;
  applyPageSetup: boolean;
  applyDesign: boolean;
  applyEmblemAndWatermark: boolean;
  applyQuestions: boolean;
  questionsMode: 'replace' | 'append';
}



