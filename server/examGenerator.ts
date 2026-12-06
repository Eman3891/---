import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import mammoth from 'mammoth';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import type {
  AutoAnswerKeyEntry,
  AutoExamStatus,
  AutoGenerateExamResult,
  AutoQuestionSpec,
  ComparisonRow,
  ExamDifficulty,
  ExamLanguage,
  ExamQuestion,
  MatchingPair,
  NumeralSystem,
  PageSelectionMode,
  QuestionType,
  StudentGender,
  SubQuestionItem,
} from '../src/types/exam.ts';
import {
  calculateTotalMarks,
  convertQuestionsNumerals,
  createId,
  getDefaultPromptTitle,
  getQuestionTypeLabel,
  isEnglishSubjectName,
} from '../src/utils/examLogic.ts';
import {
  formatSelectedPagesPreview,
  resolveSelectedPages,
} from '../src/utils/pageSelection.ts';

export class ExamGenerationError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = 'ExamGenerationError';
    this.status = status;
  }
}

interface UploadedReferenceFile {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

export interface PageSelectionOptions {
  mode: PageSelectionMode;
  pageFrom?: string;
  pageTo?: string;
  customPages?: string;
}

export interface ExamHeaderMetadata {
  country?: string;
  ministry?: string;
  directorate?: string;
  schoolName?: string;
  examTitle?: string;
  sectionLabel?: string;
  academicYear?: string;
  modelLabel?: string;
  instructionText?: string;
}

interface GenerateExamFromReferenceInput {
  file: UploadedReferenceFile;
  specs: AutoQuestionSpec[];
  studentGender: StudentGender;
  examLanguage?: ExamLanguage;
  numeralSystem?: NumeralSystem;
  difficulty?: ExamDifficulty;
  subject?: string;
  grade?: string;
  instructions?: string;
  headerMetadata?: ExamHeaderMetadata;
  pageSelection?: PageSelectionOptions;
  abortSignal?: AbortSignal;
}

const VALID_QUESTION_TYPES: ReadonlySet<QuestionType> = new Set([
  'fill_blank',
  'mcq',
  'true_false',
  'matching',
  'comparison_table',
  'essay',
]);

const BINARY_GEMINI_MIME_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

const TEXT_EXTENSIONS = new Set(['.txt', '.md', '.csv']);

function resolveFileCategory(file: UploadedReferenceFile): {
  kind: 'binary' | 'docx' | 'text';
  mimeType: string;
} {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (ext in BINARY_GEMINI_MIME_TYPES) {
    return { kind: 'binary', mimeType: BINARY_GEMINI_MIME_TYPES[ext] };
  }
  if (mime === 'application/pdf') {
    return { kind: 'binary', mimeType: 'application/pdf' };
  }
  if (mime === 'image/png' || mime === 'image/jpeg' || mime === 'image/webp') {
    return { kind: 'binary', mimeType: mime };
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
  if (TEXT_EXTENSIONS.has(ext) || mime.startsWith('text/')) {
    return { kind: 'text', mimeType: 'text/plain' };
  }

  throw new ExamGenerationError(
    'صيغة الملف غير مدعومة. الصيغ المدعومة هي: PDF، Word (.docx)، نص (.txt)، أو صور (PNG, JPG, WEBP).',
    400
  );
}

export function parseQuestionSpecs(rawSpecs: unknown): AutoQuestionSpec[] {
  let parsed: unknown = rawSpecs;
  if (typeof rawSpecs === 'string') {
    try {
      parsed = JSON.parse(rawSpecs);
    } catch {
      throw new ExamGenerationError('تعذر قراءة مواصفات الأسئلة المرسلة.', 400);
    }
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new ExamGenerationError(
      'يجب تحديد سؤال واحد على الأقل لتوليد الاختبار.',
      400
    );
  }
  if (parsed.length > 12) {
    throw new ExamGenerationError(
      'الحد الأقصى في المرة الواحدة هو ١٢ سؤالاً رئيسياً.',
      400
    );
  }

  return parsed.map((entry, idx) => {
    const item = entry as Record<string, unknown>;
    const type = item?.type as QuestionType;
    if (!VALID_QUESTION_TYPES.has(type)) {
      throw new ExamGenerationError(
        `نوع السؤال غير صالح في الصف رقم ${idx + 1}.`,
        400
      );
    }
    const itemCount = Math.floor(Number(item?.itemCount));
    if (!Number.isFinite(itemCount) || itemCount < 1 || itemCount > 20) {
      throw new ExamGenerationError(
        `عدد الفقرات في السؤال رقم ${idx + 1} يجب أن يكون بين ١ و ٢٠.`,
        400
      );
    }
    const marks = Number(item?.marks);
    if (!Number.isFinite(marks) || marks <= 0 || marks > 100) {
      throw new ExamGenerationError(
        `درجة السؤال رقم ${idx + 1} يجب أن تكون أكبر من صفر.`,
        400
      );
    }
    const rawCols = Math.floor(Number(item?.comparisonColumnCount));
    const comparisonColumnCount =
      type === 'comparison_table' && Number.isFinite(rawCols)
        ? Math.max(2, Math.min(4, rawCols))
        : undefined;
    return {
      id: typeof item?.id === 'string' && item.id ? item.id : createId('spec'),
      type,
      itemCount,
      marks,
      ...(comparisonColumnCount !== undefined ? { comparisonColumnCount } : {}),
    };
  });
}

export function parseDifficulty(raw: unknown): ExamDifficulty {
  if (typeof raw !== 'string') return 'progressive';
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'easy' || normalized === 'سهل') return 'easy';
  if (normalized === 'medium' || normalized === 'متوسط') return 'medium';
  if (normalized === 'hard' || normalized === 'صعب') return 'hard';
  if (normalized === 'progressive' || normalized === 'متدرج') {
    return 'progressive';
  }
  return 'progressive';
}

function getDifficultyDescription(
  difficulty: ExamDifficulty,
  isEn: boolean
): string {
  if (isEn) {
    switch (difficulty) {
      case 'easy':
        return 'Easy (direct recall and fundamental understanding suitable for all learners)';
      case 'medium':
        return 'Medium (balanced comprehension and application questions)';
      case 'hard':
        return 'Hard (analytical, higher-order reasoning, and discriminating items grounded in the source)';
      case 'progressive':
        return 'Progressive (gradually moves from easy foundational recall to medium and challenging items)';
    }
  }
  switch (difficulty) {
    case 'easy':
      return 'سهل (يركز على التذكر المباشر والفهم الأساسي الواضح)';
    case 'medium':
      return 'متوسط (يوازن بين الفهم والتطبيق المتوسط المناسب لمعظم الطلاب)';
    case 'hard':
      return 'صعب (أسئلة تحليلية واستنتاجية دقيقة لقياس الفروق الفردية استناداً إلى المرجع)';
    case 'progressive':
      return 'متدرج (يبدأ بالسهل ثم المتوسط ثم الأكثر عمقاً بما يراعي الفروق الفردية)';
  }
}

function parseOptionalSourcePage(
  raw: unknown,
  selectedPages?: number[] | null,
  maxTotalPages?: number | null
): number | undefined {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return undefined;
  if (selectedPages && selectedPages.length > 0) {
    if (selectedPages.includes(n)) return n;
    if (n <= selectedPages.length) {
      return selectedPages[n - 1];
    }
    return undefined;
  }
  if (
    typeof maxTotalPages === 'number' &&
    Number.isInteger(maxTotalPages) &&
    maxTotalPages >= 1 &&
    n > maxTotalPages
  ) {
    return undefined;
  }
  return n;
}

function createBlankSubItem(type: QuestionType): SubQuestionItem {
  if (type === 'mcq') {
    return {
      id: createId('item'),
      text: '',
      choices: ['', '', '', ''],
      correctChoiceIndex: 0,
    };
  }
  if (type === 'true_false') {
    return {
      id: createId('item'),
      text: '',
      isTrue: true,
    };
  }
  if (type === 'essay') {
    return {
      id: createId('item'),
      text: '',
      answerLines: 2,
      answerText: '',
    };
  }
  return {
    id: createId('item'),
    text: '',
    answerText: '',
  };
}

function createBlankMatchingPair(): MatchingPair {
  return {
    id: createId('pair'),
    columnA: '',
    columnB: '',
  };
}

function createBlankComparisonRow(colCount: number): ComparisonRow {
  return {
    id: createId('row'),
    criterion: '',
    values: Array.from({ length: Math.max(2, colCount) }, () => ''),
  };
}

function isBlankSubItem(type: QuestionType, item: SubQuestionItem): boolean {
  if (!item.text.trim()) return true;
  if (type === 'mcq') {
    const validChoices = (item.choices ?? []).filter((c) => c.trim().length > 0);
    return validChoices.length < 2;
  }
  return false;
}

export function buildAnswerKeyEntries(
  questions: ExamQuestion[],
  examLanguage: ExamLanguage = 'ar'
): AutoAnswerKeyEntry[] {
  const isEn = examLanguage === 'en';
  const entries: AutoAnswerKeyEntry[] = [];

  questions.forEach((q, qIdx) => {
    const questionNumber = qIdx + 1;
    const subCount =
      q.type === 'matching' || q.type === 'text_image_matching'
        ? Math.max(1, q.matchingPairs?.length ?? 0)
        : q.type === 'comparison_table'
          ? Math.max(1, q.comparisonRows?.length ?? 0)
          : Math.max(1, q.items.length);
    const perItemMark = Math.round((q.marks / subCount) * 100) / 100;

    if (q.type === 'matching' || q.type === 'text_image_matching') {
      (q.matchingPairs ?? []).forEach((pair, pIdx) => {
        const isBlank = !pair.columnA.trim() && !pair.columnB.trim();
        entries.push({
          questionNumber,
          subNumber: pIdx + 1,
          questionType: q.type,
          promptExcerpt: pair.columnA.trim() || (isEn ? '(Blank item)' : '(فقرة فارغة)'),
          answerText: isBlank
            ? isEn
              ? 'Empty slot — fill manually'
              : 'فارغ — للتعبئة اليدوية'
            : pair.columnB.trim() || '—',
          marks: perItemMark,
          sourcePage: pair.sourcePage,
          isBlankSlot: isBlank,
        });
      });
      return;
    }

    if (q.type === 'comparison_table') {
      const cols = q.comparisonColumns ?? [];
      (q.comparisonRows ?? []).forEach((row, rIdx) => {
        const isBlank =
          !row.criterion.trim() && row.values.every((v) => !v.trim());
        const summaryValues = cols
          .map((col, cIdx) => `${col}: ${row.values[cIdx]?.trim() || '—'}`)
          .join(' | ');
        entries.push({
          questionNumber,
          subNumber: rIdx + 1,
          questionType: q.type,
          promptExcerpt:
            row.criterion.trim() || (isEn ? '(Blank criterion)' : '(وجه مقارنة فارغ)'),
          answerText: isBlank
            ? isEn
              ? 'Empty slot — fill manually'
              : 'فارغ — للتعبئة اليدوية'
            : summaryValues || '—',
          marks: perItemMark,
          sourcePage: row.sourcePage,
          isBlankSlot: isBlank,
        });
      });
      return;
    }

    q.items.forEach((item, iIdx) => {
      const isBlank = isBlankSubItem(q.type, item);
      let answerText = '';
      if (isBlank) {
        answerText = isEn ? 'Empty slot — fill manually' : 'فارغ — للتعبئة اليدوية';
      } else if (q.type === 'mcq') {
        const idx = item.correctChoiceIndex ?? 0;
        answerText = item.choices?.[idx]?.trim() || item.choices?.[0]?.trim() || '—';
      } else if (q.type === 'true_false') {
        answerText =
          item.isTrue === false
            ? isEn
              ? 'False ( × )'
              : 'خطأ ( × )'
            : isEn
              ? 'True ( ✓ )'
              : 'صح ( ✓ )';
      } else {
        answerText = item.answerText?.trim() || '—';
      }

      entries.push({
        questionNumber,
        subNumber: iIdx + 1,
        questionType: q.type,
        promptExcerpt: item.text.trim() || (isEn ? '(Blank item)' : '(فقرة فارغة)'),
        answerText,
        marks: perItemMark,
        sourcePage: item.sourcePage,
        isBlankSlot: isBlank,
      });
    });
  });

  return entries;
}

export function buildFallbackSkeletonExam(
  specs: AutoQuestionSpec[],
  studentGender: StudentGender,
  examLanguage: ExamLanguage = 'ar',
  warningMessage?: string,
  sourceSummary = ''
): AutoGenerateExamResult {
  const isEn = examLanguage === 'en';
  const questions: ExamQuestion[] = specs.map((spec) => {
    const promptTitle = getDefaultPromptTitle(
      spec.type,
      studentGender,
      examLanguage
    );

    if (spec.type === 'matching') {
      return {
        id: createId('q'),
        type: 'matching',
        promptTitle,
        marks: spec.marks,
        columnATitle: isEn ? '( A )' : '( أ )',
        columnBTitle: isEn ? '( B )' : '( ب )',
        items: [],
        matchingPairs: Array.from({ length: spec.itemCount }, () =>
          createBlankMatchingPair()
        ),
      };
    }

    if (spec.type === 'comparison_table') {
      const targetColCount = Math.max(
        2,
        Math.min(4, spec.comparisonColumnCount ?? 2)
      );
      const defaultColNames = isEn
        ? ['First Item', 'Second Item', 'Third Item', 'Fourth Item']
        : ['العنصر الأول', 'العنصر الثاني', 'العنصر الثالث', 'العنصر الرابع'];
      const comparisonColumns = defaultColNames.slice(0, targetColCount);
      return {
        id: createId('q'),
        type: 'comparison_table',
        promptTitle,
        marks: spec.marks,
        columnATitle: isEn ? 'Criterion' : 'وجه المقارنة',
        comparisonColumns,
        comparisonRows: Array.from({ length: spec.itemCount }, () =>
          createBlankComparisonRow(comparisonColumns.length)
        ),
        items: [],
      };
    }

    return {
      id: createId('q'),
      type: spec.type,
      promptTitle,
      marks: spec.marks,
      items: Array.from({ length: spec.itemCount }, () =>
        createBlankSubItem(spec.type)
      ),
    };
  });

  const totalItems = specs.reduce((s, q) => s + q.itemCount, 0);
  const totalMarks = calculateTotalMarks(questions);

  return {
    status: 'needs_clarification',
    questions,
    sourceSummary,
    warningMessage:
      warningMessage ||
      (isEn
        ? `Could not extract enough content from the selected reference pages; all ${totalItems} item slots have been created blank so you can fill them manually.`
        : `تعذّر استخلاص محتوى كافٍ من المرجع أو الصفحات المحددة؛ تم إنشاء هيكل الاختبار كاملاً مع ترك ${totalItems} فقرة فارغة لتعبئتها وتعديلها يدوياً.`),
    totalQuestions: questions.length,
    totalMarks,
    answerKey: buildAnswerKeyEntries(questions, examLanguage),
    blankSlotsCount: totalItems,
  };
}

function tryParseStructuredJson(rawText: string): unknown | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const stripped = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(stripped);
  } catch {
    const firstBrace = stripped.indexOf('{');
    const lastBrace = stripped.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      const candidate = stripped.slice(firstBrace, lastBrace + 1);
      try {
        return JSON.parse(candidate);
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function normalizeGeneratedExamPayload(
  rawPayload: unknown,
  specs: AutoQuestionSpec[],
  studentGender: StudentGender,
  examLanguage: ExamLanguage = 'ar',
  selectedPages?: number[] | null,
  maxTotalPages?: number | null,
  numeralSystem?: NumeralSystem
): AutoGenerateExamResult {
  const obj = (rawPayload ?? {}) as Record<string, unknown>;
  const rawStatus =
    typeof obj.status === 'string' ? obj.status.trim().toLowerCase() : 'success';
  const rawWarning =
    typeof obj.warningMessage === 'string'
      ? obj.warningMessage.trim()
      : typeof obj.message === 'string'
        ? obj.message.trim()
        : '';
  const sourceSummary =
    typeof obj.sourceSummary === 'string' ? obj.sourceSummary.trim() : '';

  const list = Array.isArray(obj.questions) ? obj.questions : [];
  const isEn = examLanguage === 'en';
  const modelReportedInsufficient =
    rawStatus === 'insufficient_content' || rawStatus === 'needs_clarification';

  if (list.length === 0) {
    return buildFallbackSkeletonExam(
      specs,
      studentGender,
      examLanguage,
      rawWarning ||
        (isEn
          ? 'The selected reference pages did not contain enough readable content; blank question slots were created so you can complete them manually.'
          : 'المحتوى الموجود في الملف أو الصفحات المحددة غير كافٍ لاستخلاص الأسئلة؛ تم إنشاء هيكل الاختبار وترك الفقرات فارغة لتتمكن من تعبئتها يدوياً.'),
      sourceSummary
    );
  }

  let blankSlotsCount = 0;
  let filledItemsCount = 0;
  const usedListIndices = new Set<number>();
  const normalizedQuestions: ExamQuestion[] = [];

  for (let idx = 0; idx < specs.length; idx += 1) {
    const spec = specs[idx];
    let raw: Record<string, unknown> | null = null;
    const directCandidate = (list[idx] ?? null) as Record<string, unknown> | null;
    if (
      directCandidate &&
      !usedListIndices.has(idx) &&
      (directCandidate.type === spec.type || !directCandidate.type)
    ) {
      raw = directCandidate;
      usedListIndices.add(idx);
    } else {
      const matchedIdx = list.findIndex(
        (entry, eIdx) =>
          !usedListIndices.has(eIdx) &&
          entry &&
          typeof entry === 'object' &&
          (entry as Record<string, unknown>).type === spec.type
      );
      if (matchedIdx >= 0) {
        raw = list[matchedIdx] as Record<string, unknown>;
        usedListIndices.add(matchedIdx);
      } else if (directCandidate && !usedListIndices.has(idx)) {
        raw = directCandidate;
        usedListIndices.add(idx);
      }
    }

    const promptTitle =
      raw && typeof raw.promptTitle === 'string' && raw.promptTitle.trim().length > 0
        ? raw.promptTitle.trim()
        : getDefaultPromptTitle(spec.type, studentGender, examLanguage);

    if (spec.type === 'matching') {
      const rawPairs =
        raw && Array.isArray(raw.matchingPairs) ? raw.matchingPairs : [];
      const matchingPairs: MatchingPair[] = rawPairs
        .slice(0, spec.itemCount)
        .map((pairRaw) => {
          const p = (pairRaw ?? {}) as Record<string, unknown>;
          const columnA =
            typeof p.columnA === 'string' ? p.columnA.trim() : '';
          const columnB =
            typeof p.columnB === 'string' ? p.columnB.trim() : '';
          if (!columnA || !columnB) return null;
          const pair: MatchingPair = {
            id: createId('pair'),
            columnA,
            columnB,
          };
          const sourcePage = parseOptionalSourcePage(
            p.sourcePage,
            selectedPages,
            maxTotalPages
          );
          if (sourcePage !== undefined) {
            pair.sourcePage = sourcePage;
          }
          return pair;
        })
        .filter((pair): pair is MatchingPair => pair !== null);

      filledItemsCount += matchingPairs.length;
      while (matchingPairs.length < spec.itemCount) {
        matchingPairs.push(createBlankMatchingPair());
        blankSlotsCount += 1;
      }

      normalizedQuestions.push({
        id: createId('q'),
        type: 'matching',
        promptTitle,
        marks: spec.marks,
        columnATitle:
          raw && typeof raw.columnATitle === 'string' && raw.columnATitle.trim()
            ? raw.columnATitle.trim()
            : isEn
              ? '( A )'
              : '( أ )',
        columnBTitle:
          raw && typeof raw.columnBTitle === 'string' && raw.columnBTitle.trim()
            ? raw.columnBTitle.trim()
            : isEn
              ? '( B )'
              : '( ب )',
        items: [],
        matchingPairs,
      });
      continue;
    }

    if (spec.type === 'comparison_table') {
      const rawCols =
        raw && Array.isArray(raw.comparisonColumns)
          ? raw.comparisonColumns
              .map((c) => (typeof c === 'string' ? c.trim() : ''))
              .filter(Boolean)
          : [];
      const targetColCount = Math.max(
        2,
        Math.min(4, spec.comparisonColumnCount ?? 0)
      );
      const defaultColNames = isEn
        ? ['First Item', 'Second Item', 'Third Item', 'Fourth Item']
        : ['العنصر الأول', 'العنصر الثاني', 'العنصر الثالث', 'العنصر الرابع'];
      const comparisonColumns = spec.comparisonColumnCount
        ? Array.from({ length: targetColCount }, (_, cIdx) =>
            rawCols[cIdx] || defaultColNames[cIdx]
          )
        : rawCols.length >= 2
          ? rawCols.slice(0, 4)
          : defaultColNames.slice(0, 2);

      const rawRows =
        raw && Array.isArray(raw.comparisonRows) ? raw.comparisonRows : [];
      const comparisonRows: ComparisonRow[] = rawRows
        .slice(0, spec.itemCount)
        .map((rowRaw) => {
          const r = (rowRaw ?? {}) as Record<string, unknown>;
          const criterion =
            typeof r.criterion === 'string' ? r.criterion.trim() : '';
          if (!criterion) return null;
          const rawVals = Array.isArray(r.values)
            ? r.values.map((v) => (typeof v === 'string' ? v.trim() : ''))
            : [];
          const values = comparisonColumns.map((_, cIdx) => rawVals[cIdx] ?? '');
          const row: ComparisonRow = {
            id: createId('row'),
            criterion,
            values,
          };
          const sourcePage = parseOptionalSourcePage(
            r.sourcePage,
            selectedPages,
            maxTotalPages
          );
          if (sourcePage !== undefined) {
            row.sourcePage = sourcePage;
          }
          return row;
        })
        .filter((row): row is ComparisonRow => row !== null);

      filledItemsCount += comparisonRows.length;
      while (comparisonRows.length < spec.itemCount) {
        comparisonRows.push(createBlankComparisonRow(comparisonColumns.length));
        blankSlotsCount += 1;
      }

      normalizedQuestions.push({
        id: createId('q'),
        type: 'comparison_table',
        promptTitle,
        marks: spec.marks,
        columnATitle:
          raw && typeof raw.columnATitle === 'string' && raw.columnATitle.trim()
            ? raw.columnATitle.trim()
            : isEn
              ? 'Criterion'
              : 'وجه المقارنة',
        comparisonColumns,
        comparisonRows,
        items: [],
      });
      continue;
    }

    const rawItems = raw && Array.isArray(raw.items) ? raw.items : [];
    const items: SubQuestionItem[] = rawItems
      .slice(0, spec.itemCount)
      .map((itemRaw): SubQuestionItem | null => {
        const it = (itemRaw ?? {}) as Record<string, unknown>;
        const text = typeof it.text === 'string' ? it.text.trim() : '';
        if (!text) return null;
        const sourcePage = parseOptionalSourcePage(
          it.sourcePage,
          selectedPages,
          maxTotalPages
        );

        if (spec.type === 'mcq') {
          const rawChoices = Array.isArray(it.choices)
            ? it.choices
                .map((c) => (typeof c === 'string' ? c.trim() : ''))
                .filter(Boolean)
            : [];
          if (rawChoices.length < 2) return null;
          const choices = rawChoices.slice(0, 5);
          const rawIdx = Number(it.correctChoiceIndex);
          const correctChoiceIndex =
            Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < choices.length
              ? rawIdx
              : 0;
          const out: SubQuestionItem = {
            id: createId('item'),
            text,
            choices,
            correctChoiceIndex,
          };
          if (sourcePage !== undefined) out.sourcePage = sourcePage;
          return out;
        }

        if (spec.type === 'true_false') {
          const out: SubQuestionItem = {
            id: createId('item'),
            text,
            isTrue: typeof it.isTrue === 'boolean' ? it.isTrue : true,
          };
          if (sourcePage !== undefined) out.sourcePage = sourcePage;
          return out;
        }

        if (spec.type === 'essay') {
          const rawLines = Number(it.answerLines);
          const answerLines =
            Number.isInteger(rawLines) && rawLines >= 1 && rawLines <= 4
              ? rawLines
              : 2;
          const out: SubQuestionItem = {
            id: createId('item'),
            text,
            answerLines,
            answerText:
              typeof it.answerText === 'string' ? it.answerText.trim() : '',
          };
          if (sourcePage !== undefined) out.sourcePage = sourcePage;
          return out;
        }

        // fill_blank
        const ensuredText = /(?:\.{3,}|_{3,}|…)/.test(text)
          ? text
          : `${text} ....................`;
        const out: SubQuestionItem = {
          id: createId('item'),
          text: ensuredText,
          answerText:
            typeof it.answerText === 'string' ? it.answerText.trim() : '',
        };
        if (sourcePage !== undefined) out.sourcePage = sourcePage;
        return out;
      })
      .filter((item): item is SubQuestionItem => item !== null);

    filledItemsCount += items.length;
    while (items.length < spec.itemCount) {
      items.push(createBlankSubItem(spec.type));
      blankSlotsCount += 1;
    }

    normalizedQuestions.push({
      id: createId('q'),
      type: spec.type,
      promptTitle,
      marks: spec.marks,
      items,
    });
  }

  const totalMarks = calculateTotalMarks(normalizedQuestions);
  const hasShortfall = blankSlotsCount > 0 || modelReportedInsufficient;
  const status: AutoExamStatus = hasShortfall
    ? 'needs_clarification'
    : 'success';

  const requestedTotalItems = specs.reduce((s, q) => s + q.itemCount, 0);

  const fallbackShortfallWarning =
    filledItemsCount === 0
      ? isEn
        ? `Could not extract supported items from the selected reference pages; all ${requestedTotalItems} slots were created blank for manual entry.`
        : `تعذّر استخلاص فقرات كافية من الصفحات المحددة دون اختلاق معلومات؛ تم تجهيز الاختبار بترك ${requestedTotalItems} فقرة فارغة لتعبئتها يدوياً.`
      : isEn
        ? `Extracted ${filledItemsCount} of ${requestedTotalItems} items from the reference; ${blankSlotsCount} remaining item(s) were left blank for manual completion.`
        : `محتوى المرجع في الصفحات المحددة غطّى ${filledItemsCount} فقرة فقط من أصل ${requestedTotalItems} مطلوبة؛ تم ترك ${blankSlotsCount} فقرة فارغة لتتمكن من إكمالها أو تعديلها يدوياً دون اختلاق معلومات.`;

  const warningMessage =
    status === 'needs_clarification'
      ? rawWarning
        ? `${rawWarning}${blankSlotsCount > 0 ? (isEn ? ` (${blankSlotsCount} slot(s) left blank.)` : ` (تم ترك ${blankSlotsCount} فقرة فارغة لإكمالها يدوياً.)`) : ''}`
        : fallbackShortfallWarning
      : undefined;

  const finalQuestions =
    examLanguage === 'ar' && numeralSystem === 'arabic_indic'
      ? convertQuestionsNumerals(normalizedQuestions, 'arabic_indic')
      : normalizedQuestions;

  return {
    status,
    questions: finalQuestions,
    sourceSummary,
    warningMessage,
    totalQuestions: finalQuestions.length,
    totalMarks,
    answerKey: buildAnswerKeyEntries(finalQuestions, examLanguage),
    blankSlotsCount,
  };
}

export async function extractPdfPagesBuffer(
  buffer: Buffer,
  pageSelection?: PageSelectionOptions
): Promise<{
  pdfBuffer: Buffer;
  selectedPages: number[] | null;
  totalPages: number | null;
}> {
  const mode: PageSelectionMode = pageSelection?.mode ?? 'all';
  let pdfDoc: PDFDocument;
  try {
    pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  } catch {
    if (mode === 'all' && buffer.length > 0) {
      return {
        pdfBuffer: buffer,
        selectedPages: null,
        totalPages: null,
      };
    }
    throw new ExamGenerationError(
      'تعذر قراءة ملف PDF المرفق؛ تأكد من سلامة الملف أو أنه غير محمي بكلمة مرور.',
      400
    );
  }

  const totalPages = pdfDoc.getPageCount();
  if (totalPages <= 0) {
    throw new ExamGenerationError('ملف PDF المرفق لا يحتوي على أي صفحات.', 400);
  }
  const resolution = resolveSelectedPages({
    mode,
    fromPage: pageSelection?.pageFrom,
    toPage: pageSelection?.pageTo,
    customPages: pageSelection?.customPages,
    maxPages: totalPages,
  });

  if (resolution.error) {
    throw new ExamGenerationError(resolution.error, 400);
  }

  if (!resolution.pages) {
    return {
      pdfBuffer: buffer,
      selectedPages: null,
      totalPages,
    };
  }

  const subDoc = await PDFDocument.create();
  const zeroBasedIndices = resolution.pages.map((p) => p - 1);
  const copiedPages = await subDoc.copyPages(pdfDoc, zeroBasedIndices);
  for (const page of copiedPages) {
    subDoc.addPage(page);
  }
  const savedBytes = await subDoc.save();

  return {
    pdfBuffer: Buffer.from(savedBytes),
    selectedPages: resolution.pages,
    totalPages,
  };
}

export async function generateExamFromReference({
  file,
  specs,
  studentGender,
  examLanguage,
  numeralSystem = 'arabic_indic',
  difficulty = 'progressive',
  subject,
  grade,
  instructions,
  headerMetadata,
  pageSelection,
  abortSignal,
}: GenerateExamFromReferenceInput): Promise<AutoGenerateExamResult> {
  if (abortSignal?.aborted) {
    throw new ExamGenerationError('تم إلغاء عملية إنشاء الاختبار.', 499);
  }

  const resolvedLang: ExamLanguage =
    examLanguage ??
    (subject && isEnglishSubjectName(subject) ? 'en' : 'ar');
  const isEn = resolvedLang === 'en';
  const resolvedNumeralSystem: NumeralSystem = isEn
    ? 'western'
    : numeralSystem;
  const resolvedDifficulty = parseDifficulty(difficulty);

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new ExamGenerationError(
      'مفتاح الذكاء الاصطناعي GEMINI_API_KEY غير مضبوط على الخادم. يرجى التحقق منه في إعدادات الأسرار (Settings > Secrets).',
      500
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const category = resolveFileCategory(file);
  const effectiveMode: PageSelectionMode = pageSelection?.mode ?? 'all';
  let pageScopePromptNote = '';
  let extractedPageList: number[] | null = null;
  let pdfTotalPages: number | null = null;
  let uploadedFileName: string | null = null;
  const contentParts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
    | { fileData: { fileUri: string; mimeType: string } }
  > = [];

  const INLINE_BINARY_LIMIT_BYTES = 4 * 1024 * 1024;

  const attachBinaryPart = async (binaryBuffer: Buffer, mimeType: string) => {
    if (abortSignal?.aborted) {
      throw new ExamGenerationError('تم إلغاء عملية إنشاء الاختبار.', 499);
    }
    if (binaryBuffer.length > INLINE_BINARY_LIMIT_BYTES) {
      try {
        const blob = new Blob([new Uint8Array(binaryBuffer)], {
          type: mimeType,
        });
        let uploaded = await ai.files.upload({
          file: blob,
          config: { mimeType },
        });
        if (uploaded.name) {
          uploadedFileName = uploaded.name;
          let waitCount = 0;
          while (uploaded.state === 'PROCESSING' && waitCount < 30) {
            if (abortSignal?.aborted) {
              throw new ExamGenerationError('تم إلغاء عملية إنشاء الاختبار.', 499);
            }
            await new Promise((resolve) => setTimeout(resolve, 1000));
            if (abortSignal?.aborted) {
              throw new ExamGenerationError('تم إلغاء عملية إنشاء الاختبار.', 499);
            }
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
      } catch (uploadErr) {
        if (
          uploadErr instanceof ExamGenerationError &&
          uploadErr.status === 499
        ) {
          throw uploadErr;
        }
        console.warn(
          '[auto-exam] files.upload failed, falling back to inlineData:',
          uploadErr instanceof Error ? uploadErr.message : String(uploadErr)
        );
      }
    }

    contentParts.push({
      inlineData: {
        mimeType,
        data: binaryBuffer.toString('base64'),
      },
    });
  };

  try {
    if (category.kind === 'binary') {
      if (category.mimeType === 'application/pdf') {
        const extractedPdf = await extractPdfPagesBuffer(
          file.buffer,
          pageSelection
        );
        pdfTotalPages = extractedPdf.totalPages;
        if (extractedPdf.selectedPages && extractedPdf.totalPages !== null) {
          extractedPageList = extractedPdf.selectedPages;
          const formattedPages = formatSelectedPagesPreview(
            extractedPdf.selectedPages,
            'arabic_indic'
          );
          pageScopePromptNote = `نطاق الصفحات المحدد من ملف PDF: الصفحات (${formattedPages}) من أصل ${extractedPdf.totalPages} صفحة (الملف المرفق يحتوي حصراً على هذه الصفحات المستخلصة، التزم بها فقط، واستخدم أرقام الصفحات الأصلية: ${extractedPdf.selectedPages.join(', ')} في حقل sourcePage عند التمكن).`;
        }
        await attachBinaryPart(extractedPdf.pdfBuffer, category.mimeType);
      } else {
        if (effectiveMode !== 'all') {
          const imageResolution = resolveSelectedPages({
            mode: effectiveMode,
            fromPage: pageSelection?.pageFrom,
            toPage: pageSelection?.pageTo,
            customPages: pageSelection?.customPages,
            maxPages: 1,
          });
          if (imageResolution.error) {
            throw new ExamGenerationError(
              'الصورة المرفقة تمثل صفحة واحدة فقط (١). اختر جميع الصفحات أو الصفحة ١.',
              400
            );
          }
        }
        pdfTotalPages = 1;
        extractedPageList = [1];
        await attachBinaryPart(file.buffer, category.mimeType);
      }
  } else if (category.kind === 'docx') {
    const docResolution = resolveSelectedPages({
      mode: effectiveMode,
      fromPage: pageSelection?.pageFrom,
      toPage: pageSelection?.pageTo,
      customPages: pageSelection?.customPages,
      maxPages: null,
    });
    if (docResolution.error) {
      throw new ExamGenerationError(docResolution.error, 400);
    }
    if (docResolution.pages) {
      extractedPageList = docResolution.pages;
      pageScopePromptNote = `التزم بإنشاء الأسئلة حصراً من المحتوى الموافق للصفحات المحددة التالية داخل المرجع: (${formatSelectedPagesPreview(docResolution.pages, 'arabic_indic')}).`;
    }

    let extracted = '';
    try {
      const result = await mammoth.extractRawText({ buffer: file.buffer });
      extracted = result.value?.trim() ?? '';
    } catch {
      throw new ExamGenerationError(
        'تعذر قراءة محتوى ملف Word (.docx). تأكد من أن الملف سليم وغير محمي بكلمة مرور.',
        400
      );
    }
    if (!extracted) {
      throw new ExamGenerationError(
        'ملف Word المرفق لا يحتوي على نص مقروء يمكن استخراج أسئلة منه.',
        400
      );
    }
    contentParts.push({
      text: `النص المرجعي المستخرج من ملف Word (${file.originalname}):\n\n${extracted.slice(0, 120000)}`,
    });
  } else {
    const textResolution = resolveSelectedPages({
      mode: effectiveMode,
      fromPage: pageSelection?.pageFrom,
      toPage: pageSelection?.pageTo,
      customPages: pageSelection?.customPages,
      maxPages: null,
    });
    if (textResolution.error) {
      throw new ExamGenerationError(textResolution.error, 400);
    }
    if (textResolution.pages) {
      extractedPageList = textResolution.pages;
      pageScopePromptNote = `التزم بإنشاء الأسئلة حصراً من المحتوى الموافق للصفحات المحددة التالية داخل المرجع: (${formatSelectedPagesPreview(textResolution.pages, 'arabic_indic')}).`;
    }

    const textContent = file.buffer.toString('utf8').trim();
    if (!textContent) {
      throw new ExamGenerationError('الملف النصي المرفق فارغ.', 400);
    }
    contentParts.push({
      text: `النص المرجعي (${file.originalname}):\n\n${textContent.slice(0, 120000)}`,
    });
  }

  const totalSpecItems = specs.reduce((sum, s) => sum + s.itemCount, 0);
  const totalSpecMarks = specs.reduce((sum, s) => sum + s.marks, 0);
  const difficultyDesc = getDifficultyDescription(resolvedDifficulty, isEn);

  const genderDescription =
    studentGender === 'female'
      ? 'طالبات (استخدم صيغة المخاطب المؤنث في رؤوس الأسئلة مثل: أكملي، اختاري، ضعي، صلي، أجيبي)'
      : 'طلاب (استخدم صيغة المخاطب المذكر في رؤوس الأسئلة مثل: أكمل، اختر، ضع، صل، أجب)';

  const specLines = isEn
    ? specs
        .map(
          (s, i) =>
            `${i + 1}. Type: "${s.type}" — Exact itemCount: ${s.itemCount}${s.type === 'comparison_table' && s.comparisonColumnCount ? ` — Comparison columns count: ${s.comparisonColumnCount}` : ''} — Marks: ${s.marks}`
        )
        .join('\n')
    : specs
        .map(
          (s, i) =>
            `${i + 1}. النوع: "${s.type}" (${getQuestionTypeLabel(s.type)}) — عدد الفقرات المطلوب بالضبط: ${s.itemCount}${s.type === 'comparison_table' && s.comparisonColumnCount ? ` — عدد أعمدة المقارنة: ${s.comparisonColumnCount}` : ''} — الدرجة: ${s.marks}`
        )
        .join('\n');

  const headerContextLines = [
    headerMetadata?.country ? `Country: ${headerMetadata.country}` : '',
    headerMetadata?.ministry ? `Ministry: ${headerMetadata.ministry}` : '',
    headerMetadata?.directorate
      ? `Directorate: ${headerMetadata.directorate}`
      : '',
    headerMetadata?.schoolName ? `School: ${headerMetadata.schoolName}` : '',
    headerMetadata?.examTitle ? `Exam Title: ${headerMetadata.examTitle}` : '',
    headerMetadata?.sectionLabel
      ? `Section: ${headerMetadata.sectionLabel}`
      : '',
    headerMetadata?.academicYear
      ? `Academic Year: ${headerMetadata.academicYear}`
      : '',
    headerMetadata?.modelLabel ? `Model: ${headerMetadata.modelLabel}` : '',
    headerMetadata?.instructionText
      ? `Header Instruction: ${headerMetadata.instructionText}`
      : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const headerContextArabic = [
    headerMetadata?.country ? `البلد: ${headerMetadata.country}` : '',
    headerMetadata?.ministry ? `الوزارة: ${headerMetadata.ministry}` : '',
    headerMetadata?.directorate ? `المديرية: ${headerMetadata.directorate}` : '',
    headerMetadata?.schoolName
      ? `اسم المدرسة: ${headerMetadata.schoolName}`
      : '',
    headerMetadata?.examTitle
      ? `عنوان الاختبار: ${headerMetadata.examTitle}`
      : '',
    headerMetadata?.sectionLabel ? `الشعبة: ${headerMetadata.sectionLabel}` : '',
    headerMetadata?.academicYear
      ? `العام الدراسي: ${headerMetadata.academicYear}`
      : '',
    headerMetadata?.modelLabel ? `النموذج: ${headerMetadata.modelLabel}` : '',
    headerMetadata?.instructionText
      ? `توجيه الترويسة: ${headerMetadata.instructionText}`
      : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const promptText = isEn
    ? [
        '1. ROLE: You are an expert educational assessment specialist designing official school examinations suited to the grade level and curriculum.',
        '2. CONTEXT:',
        `Reference File: ${file.originalname}`,
        subject ? `Subject: ${subject}` : '',
        grade ? `Grade Level: ${grade}` : '',
        `Difficulty Level: ${difficultyDesc}`,
        `Total Main Questions: ${specs.length} | Total Sub-Items: ${totalSpecItems} | Total Marks: ${totalSpecMarks}`,
        headerContextLines ? `Header Metadata (from teacher form): ${headerContextLines}` : '',
        pageScopePromptNote
          ? `Selected Pages: ${pageScopePromptNote}`
          : 'Selected Pages: All attached pages',
        instructions?.trim() ? `Teacher Note / Focus: ${instructions.trim()}` : '',
        '',
        '3. TASK: Analyze the attached reference material and selected pages, then generate a complete, non-repetitive school exam paper with an accurate model answer key strictly matching the teacher settings. Do NOT invent or suggest a new exam title; use the provided header fields context only.',
        'CRITICAL LANGUAGE REQUIREMENT: Write ALL promptTitles, question stems (text), MCQ choices, matching columnA/columnB items, answerText, warningMessage, and sourceSummary in clear, accurate academic English suitable for the student grade level — even if teacher notes are in Arabic.',
        '',
        'Required question structure in exact order (match count, type, itemCount, and marks literally):',
        specLines,
        '',
        '4. STRICT CONSTRAINTS:',
        '- Rely EXCLUSIVELY on the attached reference file and selected pages. Never invent facts or answers unsupported by the source.',
        '- Avoid duplicate or repetitive questions/ideas.',
        '- Verify that the sum of question marks equals the exact total marks.',
        '- If the file is unreadable (e.g., blank or corrupted scan) or the selected pages lack enough content for all requested items, DO NOT fabricate fake or generic filler items. Instead set `status` to "insufficient_content", explain clearly in `warningMessage` how many items could be supported, and include ONLY genuinely supported items/questions in `questions` (remaining slots will automatically be left blank for the teacher).',
        '- Include integer `sourcePage` (when discernible) for each item/pair.',
        '',
        'Rules per question type:',
        '1. fill_blank: Write a clear sentence containing "..........." where the missing word/phrase goes in `text`, and put the exact expected answer in `answerText`. Leave `choices` empty.',
        '2. mcq: Write the question stem in `text`, provide 3 or 4 clear choices in `choices`, and set 0-based `correctChoiceIndex`.',
        '3. true_false: Write a clear declarative statement in `text`, and set `isTrue` to true or false with a realistic mix.',
        '4. matching: Leave `items` as an empty array [], provide matching pairs in `matchingPairs` where each `columnA` correctly corresponds to its `columnB` at the same index (shuffling happens automatically on the paper), and set `columnATitle` to "( A )" and `columnBTitle` to "( B )".',
        '5. comparison_table: Leave `items` as an empty array [], set `columnATitle` to "Criterion" (or specific aspect header), put the exact requested `comparisonColumnCount` (2, 3, or 4; default 2) compared concepts/entities in `comparisonColumns`, and provide `itemCount` rows in `comparisonRows` where each row has `criterion` (comparison aspect) and `values` (matching the exact order and length of `comparisonColumns`).',
        '6. essay: Write the short-answer or essay question in `text`, set `answerLines` between 1 and 4 according to answer length, and write the complete model answer in `answerText`.',
      ]
        .filter(Boolean)
        .join('\n')
    : [
        '١. الدور: أنت خبير تربوي متخصص في إعداد الاختبارات المدرسية الرسمية وصياغة الأسئلة وفق المنهج المرفوع، مع مراعاة المرحلة والصف الدراسيين.',
        '٢. السياق (مأخوذ من حقول الترويسة المدخلة):',
        `الملف المرجعي: ${file.originalname}`,
        subject ? `المادة الدراسية: ${subject}` : '',
        grade ? `الصف الدراسي: ${grade}` : '',
        `صيغة الخطاب: ${genderDescription}`,
        `مستوى الصعوبة المطلوب: ${difficultyDesc}`,
        `عدد الأسئلة الرئيسية: ${specs.length} | إجمالي الفقرات: ${totalSpecItems} | الدرجة الكلية: ${totalSpecMarks}`,
        headerContextArabic ? `بيانات الترويسة الكاملة: ${headerContextArabic}` : '',
        pageScopePromptNote || 'الصفحات المحددة: كامل صفحات الملف المرجعي.',
        instructions?.trim() ? `ملاحظة وتوجيه المعلم: ${instructions.trim()}` : '',
        '',
        '٣. المهمة: حلّل محتوى الملف المرجعي والصفحات المحددة، ثم أنشئ اختباراً مدرسياً متكاملاً وفق إعدادات المعلم وحقوله، بأسئلة واضحة ومتنوعة وخالية من التكرار وإجابات نموذجية دقيقة، ودون اقتراح عنوان جديد للاختبار.',
        '',
        'بنية الأسئلة المطلوبة بالضبط وبالترتيب نفسه (يجب أن يطابق عدد الأسئلة وعدد الفقرات والنوع والدرجة ما يلي حرفياً):',
        specLines,
        '',
        '٤. القيود الصارمة:',
        '- اعتمد على الملف المرجعي والصفحات المحددة فقط، ولا تستخدم معلومات من خارجها ولا تخترع إجابات غير مدعومة بالمصدر.',
        '- تجنب تكرار الأسئلة أو الأفكار، والتزم بلغة عربية فصيحة وسليمة ومناسبة لمستوى الطلاب.',
        '- تحقق من صحة الإجابات النموذجية ومن أن مجموع درجات الأسئلة يساوي الدرجة الكلية المطلوبة.',
        '- إذا تعذر قراءة الملف أو كان المحتوى في الصفحات المحددة غير كافٍ لتغطية كامل عدد الفقرات المطلوب، لا تخترع أسئلة وهمية أو حشوية أبداً؛ بل اجعل حقل `status` يساوي "insufficient_content"، ووضّح ذلك في `warningMessage`، وضع في `questions` فقط الفقرات المدعومة فعلاً من المصدر (وسيُترك الباقي فارغاً تلقائياً للمعلم).',
        extractedPageList && extractedPageList.length > 0
          ? `- حدد رقم الصفحة المصدرية الصحيح في \`sourcePage\` لكل فقرة من الصفحات (${extractedPageList.join(', ')}).`
          : '- أضف رقم الصفحة المصدرية في `sourcePage` عند إمكان تحديده من المرجع.',
        '',
        'قواعد كل نوع سؤال:',
        '1. fill_blank: اكتب عبارة واضحة تحتوي على علامة الفراغ (...........) مكان الكلمة المحذوفة في حقل text، واكتب الإجابة الدقيقة في answerText. اترك choices فارغة.',
        '2. mcq: اكتب رأس الفقرة في text، وضع ٣ أو ٤ خيارات واضحة في choices، وحدد رقم الإجابة الصحيحة (يبدأ من 0) في correctChoiceIndex.',
        '3. true_false: اكتب عبارة خبرية واضحة في text، وحدد true أو false في isTrue مع التنويع الواقعي بين الصح والخطأ.',
        '4. matching: اترك مصفوفة items فارغة []، وضع أزواجاً متقابلة وصحيحة في matchingPairs بحيث يقابل كل columnA معناه الصحيح في columnB بنفس الفهرس (التنسيق العشوائي في ورقة الطالب يتم تلقائياً لاحقاً)، واضبط columnATitle إلى "( أ )" و columnBTitle إلى "( ب )".',
        '5. comparison_table: اترك مصفوفة items فارغة []، واضبط columnATitle إلى "وجه المقارنة"، وضع أسماء المفاهيم أو الموضوعات المقارَن بينها في comparisonColumns بالعدد المحدد في comparisonColumnCount (٢ أو ٣ أو ٤ أعمدة؛ الافتراضي ٢)، وضع صفوفاً بعدد الفقرات المطلوب في comparisonRows بحيث يحتوي كل صف على criterion (وجه المقارنة) و values (مصفوفة إجابات مطابقة تماماً لترتيب وعدد أعمدة comparisonColumns).',
        '6. essay: اكتب السؤال المقالي أو التعليل في text، واضبط answerLines بين 1 و 4 حسب طول الإجابة، واكتب الإجابة النموذجية الكاملة والواضحة في answerText.',
      ]
        .filter(Boolean)
        .join('\n');

  contentParts.push({ text: promptText });

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      status: {
        type: Type.STRING,
        description:
          'Must be "success" when the source supports all requested questions, or "insufficient_content" if the source is unreadable or too short.',
      },
      warningMessage: {
        type: Type.STRING,
        description: isEn
          ? 'Clear explanation if status is "insufficient_content"; empty string otherwise.'
          : 'رسالة توضيحية للمعلم إذا كان المحتوى غير كافٍ أو تعذرت قراءته، وإلا نص فارغ.',
      },
      sourceSummary: {
        type: Type.STRING,
        description: isEn
          ? 'A short one-sentence English summary of the attached reference topic.'
          : 'ملخص عربي قصير من جملة واحدة عن موضوع المرجع المرفق.',
      },
      questions: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            type: {
              type: Type.STRING,
              description:
                'One of: fill_blank, mcq, true_false, matching, comparison_table, essay',
            },
            promptTitle: {
              type: Type.STRING,
              description: isEn
                ? 'Question instruction header in English.'
                : 'عنوان رأس السؤال بصيغة المخاطب المناسبة.',
            },
            marks: {
              type: Type.NUMBER,
            },
            columnATitle: {
              type: Type.STRING,
            },
            columnBTitle: {
              type: Type.STRING,
            },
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
                  sourcePage: { type: Type.INTEGER },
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
                  sourcePage: { type: Type.INTEGER },
                },
                required: ['text'],
              },
            },
            matchingPairs: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  columnA: { type: Type.STRING },
                  columnB: { type: Type.STRING },
                  sourcePage: { type: Type.INTEGER },
                },
                required: ['columnA', 'columnB'],
              },
            },
          },
          required: ['type', 'promptTitle', 'marks'],
        },
      },
    },
    required: ['status', 'questions'],
  };

  const systemInstruction = isEn
    ? 'You are an academic exam-building assistant. Always output valid JSON matching the schema, rely strictly on the attached reference, write all exam content in natural English, never invent facts when source content is insufficient, and return no text outside JSON.'
    : 'أنت مساعد تربوي لإعداد الاختبارات المدرسية. التزم دائماً بإخراج JSON مطابق للمخطط المطلوب، واستند حصراً إلى المرجع المرفق، ولا تخترع معلومات إذا كان المحتوى غير كافٍ، ولا تضف أي نص خارج كائن JSON.';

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
        timeoutMs: 75000,
      },
      {
        model: 'gemini-3.1-flash-lite',
        attempts: 2,
        timeoutMs: 55000,
      },
    ];

    let response;
    let lastError: unknown = null;

    outer: for (let cIdx = 0; cIdx < modelCandidates.length; cIdx += 1) {
      const candidate = modelCandidates[cIdx];
      const hasNextCandidate = cIdx < modelCandidates.length - 1;

      for (let attempt = 1; attempt <= candidate.attempts; attempt += 1) {
        if (abortSignal?.aborted) {
          throw new ExamGenerationError('تم إلغاء عملية إنشاء الاختبار.', 499);
        }

        const startedAt = Date.now();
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
            throw new ExamGenerationError('تم إلغاء عملية إنشاء الاختبار.', 499);
          }

          lastError = innerErr;
          const elapsed = Date.now() - startedAt;
          console.error(
            `[auto-exam] model=${candidate.model} attempt=${attempt}/${candidate.attempts} elapsed=${elapsed}ms err=${innerMsg}`
          );

          const isAuthError =
            innerMsg.includes('403') ||
            innerMsg.includes('PERMISSION_DENIED') ||
            (innerMsg.includes('400') &&
              (innerMsg.includes('API_KEY_INVALID') ||
                innerMsg.toLowerCase().includes('api key not valid')));
          if (isAuthError) {
            throw innerErr;
          }

          const isNotFoundError =
            innerMsg.includes('404') || innerMsg.includes('NOT_FOUND');
          if (isNotFoundError) {
            if (hasNextCandidate) {
              break;
            }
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
            if (hasNextCandidate && isTimeout) {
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
      if (lastError) {
        throw lastError;
      }
      throw new ExamGenerationError(
        'تعذر استلام استجابة من خدمة التوليد بالذكاء الاصطناعي. يرجى إعادة المحاولة.',
        502
      );
    }

    const rawText = (response.text ?? '').trim();
    const parsedJson = tryParseStructuredJson(rawText);
    if (!parsedJson) {
      throw new ExamGenerationError(
        'لم يرجع النموذج استجابة صالحة ومكتملة من المرجع المرفق. يرجى إعادة المحاولة أو تحديد نطاق صفحات أصغر.',
        502
      );
    }

    return normalizeGeneratedExamPayload(
      parsedJson,
      specs,
      studentGender,
      resolvedLang,
      extractedPageList,
      pdfTotalPages,
      resolvedNumeralSystem
    );
  } catch (err) {
    if (err instanceof ExamGenerationError) {
      throw err;
    }

    const message = err instanceof Error ? err.message : String(err);
    if (abortSignal?.aborted || message.includes('USER_CANCELLED')) {
      throw new ExamGenerationError('تم إلغاء عملية إنشاء الاختبار.', 499);
    }
    if (message.includes('403') || message.includes('PERMISSION_DENIED')) {
      throw new ExamGenerationError(
        'تم رفض صلاحية الوصول لمفتاح Gemini API. يرجى التحقق من المفتاح في إعدادات الأسرار (Settings > Secrets).',
        403
      );
    }
    if (
      message.includes('400') &&
      (message.includes('API_KEY_INVALID') ||
        message.toLowerCase().includes('api key not valid'))
    ) {
      throw new ExamGenerationError(
        'مفتاح Gemini API غير صالح. يرجى تحديثه في إعدادات الأسرار (Settings > Secrets).',
        400
      );
    }
    if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
      throw new ExamGenerationError(
        'تم تجاوز حد الطلبات مؤقتاً على خدمة الذكاء الاصطناعي. يرجى الانتظار قليلاً ثم إعادة المحاولة.',
        429
      );
    }
    if (message.includes('503') || message.includes('UNAVAILABLE')) {
      throw new ExamGenerationError(
        'خدمة الذكاء الاصطناعي مشغولة مؤقتاً الآن؛ يرجى المحاولة مرة أخرى بعد لحظات.',
        503
      );
    }
    if (
      message.includes('AbortError') ||
      message.includes('aborted') ||
      message.includes('DEADLINE_EXCEEDED') ||
      message.includes('timed out') ||
      message.includes('504')
    ) {
      throw new ExamGenerationError(
        'استغرقت معالجة المرجع وقتاً طويلاً؛ يرجى تحديد نطاق صفحات أصغر أو تقليل عدد الأسئلة ثم إعادة المحاولة.',
        504
      );
    }
    if (
      message.includes('413') ||
      message.includes('PAYLOAD_TOO_LARGE') ||
      message.includes('exceeds the limit')
    ) {
      throw new ExamGenerationError(
        'حجم الصفحات المحددة كبير للمعالجة دفعة واحدة؛ يرجى اختيار نطاق صفحات أصغر.',
        413
      );
    }
    if (message.includes('404') || message.includes('NOT_FOUND')) {
      throw new ExamGenerationError(
        'نموذج التوليد المطلوب غير متاح حالياً على الخادم. يرجى المحاولة لاحقاً.',
        502
      );
    }
    if (message.includes('400') || message.includes('INVALID_ARGUMENT')) {
      throw new ExamGenerationError(
        'تعذر قراءة الملف المرفق أو معالجة محتواه. تأكد من سلامة الملف وصيغته وأعد المحاولة.',
        400
      );
    }

    throw new ExamGenerationError(
      'تعذر إتمام إنشاء الاختبار من المرجع المرفق حالياً. يرجى إعادة المحاولة.',
      502
    );
  } finally {
    if (uploadedFileName) {
      try {
        await ai.files.delete({ name: uploadedFileName });
      } catch {
        // Ignore cleanup failure for expired/temp uploaded file
      }
    }
  }
}
