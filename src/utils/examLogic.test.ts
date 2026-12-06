import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTotalMarks,
  createEmptyQuestion,
  formatNumber,
  getDefaultPromptTitle,
  getExamLanguage,
  getInstructionLine,
  isEnglishSubjectName,
  reorderQuestions,
  switchExamLanguage,
  syncGenderPhrasing,
  validateExam,
} from './examLogic';
import { DEFAULT_STARTER_EXAM } from '../data/yemeniPresets';
import { Packer } from 'docx';
import { buildExamDocxDocument } from './docxExporter';
import {
  computeExamDensityVars,
  estimateExamVisualDensity,
  getEffectivePageLayoutMode,
} from './pageLayout';
import {
  formatSelectedPagesPreview,
  resolveSelectedPages,
} from './pageSelection';
import { PDFDocument } from 'pdf-lib';
import {
  extractPdfPagesBuffer,
  normalizeGeneratedExamPayload,
  parseDifficulty,
} from '../../server/examGenerator';

test('calculateTotalMarks sums valid question marks accurately', () => {
  const total = calculateTotalMarks(DEFAULT_STARTER_EXAM.questions);
  assert.equal(total, 30);

  const withZero = [
    ...DEFAULT_STARTER_EXAM.questions,
    {
      ...createEmptyQuestion('essay', 'female'),
      marks: 0,
    },
  ];
  assert.equal(calculateTotalMarks(withZero), 30);
});

test('formatNumber converts digits to Arabic-Indic when configured', () => {
  assert.equal(formatNumber(30, 'arabic_indic'), '٣٠');
  assert.equal(formatNumber('1448هـ', 'arabic_indic'), '١٤٤٨هـ');
  assert.equal(formatNumber(30, 'western'), '30');
});

test('gender-aware instruction and prompt titles update cleanly', () => {
  assert.equal(getInstructionLine('female'), 'أجيبي عن جميع الأسئلة التالية');
  assert.equal(getInstructionLine('male'), 'أجب عن جميع الأسئلة التالية');
  assert.equal(
    getDefaultPromptTitle('mcq', 'male'),
    'اختر الإجابة الصحيحة من بين الأقواس :-'
  );
  assert.equal(
    getDefaultPromptTitle('mcq', 'female'),
    'اختاري الإجابة الصحيحة من بين الأقواس :-'
  );

  const switched = syncGenderPhrasing(DEFAULT_STARTER_EXAM, 'male');
  assert.equal(switched.header.studentGender, 'male');
  assert.equal(switched.header.instructionText, 'أجب عن جميع الأسئلة التالية');
  assert.equal(switched.questions[0].promptTitle, 'أكمل الفراغات التالية :-');
  assert.equal(switched.questions[2].promptTitle, 'اختر الإجابة الصحيحة من بين الأقواس :-');
});

test('reorderQuestions moves questions safely within bounds', () => {
  const qs = DEFAULT_STARTER_EXAM.questions;
  const movedUp = reorderQuestions(qs, 1, 'up');
  assert.equal(movedUp[0].id, qs[1].id);
  assert.equal(movedUp[1].id, qs[0].id);

  // Moving first item up should return unchanged
  const outOfBounds = reorderQuestions(qs, 0, 'up');
  assert.equal(outOfBounds[0].id, qs[0].id);
});

test('validateExam catches missing required fields and passes valid exam', () => {
  assert.equal(validateExam(DEFAULT_STARTER_EXAM).valid, true);

  const broken = {
    ...DEFAULT_STARTER_EXAM,
    header: {
      ...DEFAULT_STARTER_EXAM.header,
      schoolName: '   ',
    },
    questions: [],
  };
  const result = validateExam(broken);
  assert.equal(result.valid, false);
  assert.ok(result.errors.length >= 2);
});

test('buildExamDocxDocument produces a valid OOXML docx buffer', async () => {
  const doc = buildExamDocxDocument(DEFAULT_STARTER_EXAM, true);
  const buffer = await Packer.toBuffer(doc);
  assert.ok(buffer.byteLength > 2000);
  // DOCX files are ZIP archives starting with "PK"
  assert.equal(buffer[0], 0x50);
  assert.equal(buffer[1], 0x4b);
});

test('estimateExamVisualDensity detects long exams and scales single_page docx metrics', async () => {
  const longExam = {
    ...DEFAULT_STARTER_EXAM,
    pageLayoutMode: 'single_page' as const,
    questions: [
      ...DEFAULT_STARTER_EXAM.questions,
      ...DEFAULT_STARTER_EXAM.questions,
      ...DEFAULT_STARTER_EXAM.questions,
    ],
  };

  assert.equal(getEffectivePageLayoutMode(longExam), 'single_page');
  const estimate = estimateExamVisualDensity(longExam);
  assert.equal(estimate.isLong, true);
  assert.ok(estimate.suggestedSinglePageScale < 1);
  assert.ok(estimate.docxMetrics.bodyHalfPt < 22);
  assert.ok(estimate.docxMetrics.paragraphSpacingAfter < 70);

  const vars = computeExamDensityVars(estimate.suggestedSinglePageScale);
  assert.ok(vars.bodyFontPx < 13.5);
  assert.ok(vars.bodyFontPx >= 9.0);

  const doc = buildExamDocxDocument(longExam, false);
  const buffer = await Packer.toBuffer(doc);
  assert.ok(buffer.byteLength > 2000);
});

test('resolveSelectedPages parses range and custom pages with Arabic digits', () => {
  assert.deepEqual(resolveSelectedPages({ mode: 'all', maxPages: 10 }), {
    pages: null,
    error: null,
  });

  const rangeRes = resolveSelectedPages({
    mode: 'range',
    fromPage: '٢',
    toPage: '٥',
    maxPages: 10,
  });
  assert.deepEqual(rangeRes, { pages: [2, 3, 4, 5], error: null });

  const customRes = resolveSelectedPages({
    mode: 'custom',
    customPages: '١، 3, ٥-٧, 6',
    maxPages: 10,
  });
  assert.deepEqual(customRes, { pages: [1, 3, 5, 6, 7], error: null });
  assert.equal(
    formatSelectedPagesPreview(customRes.pages!, 'arabic_indic'),
    '١، ٣، ٥–٧'
  );

  const outOfRange = resolveSelectedPages({
    mode: 'custom',
    customPages: '2, 12',
    maxPages: 8,
  });
  assert.ok(outOfRange.error);
});

test('extractPdfPagesBuffer extracts exact requested PDF pages and rejects invalid bounds', async () => {
  const sourcePdf = await PDFDocument.create();
  for (let i = 0; i < 6; i += 1) {
    sourcePdf.addPage([400, 600]);
  }
  const sourceBuffer = Buffer.from(await sourcePdf.save());

  const extracted = await extractPdfPagesBuffer(sourceBuffer, {
    mode: 'custom',
    customPages: '2, 4-5',
  });
  assert.equal(extracted.totalPages, 6);
  assert.deepEqual(extracted.selectedPages, [2, 4, 5]);

  const resultDoc = await PDFDocument.load(extracted.pdfBuffer);
  assert.equal(resultDoc.getPageCount(), 3);

  await assert.rejects(
    () =>
      extractPdfPagesBuffer(sourceBuffer, {
        mode: 'range',
        pageFrom: '3',
        pageTo: '9',
      }),
    /يتجاوز/
  );
});

test('English subject detection and bidirectional language switching update header, numerals, and DOCX output', async () => {
  assert.equal(isEnglishSubjectName('اللغة الإنجليزية'), true);
  assert.equal(isEnglishSubjectName('English'), true);
  assert.equal(isEnglishSubjectName('الرياضيات'), false);

  const enExam = switchExamLanguage(
    DEFAULT_STARTER_EXAM,
    'en',
    'اللغة الإنجليزية'
  );
  assert.equal(getExamLanguage(enExam.header), 'en');
  assert.equal(enExam.header.country, 'Republic of Yemen');
  assert.equal(enExam.header.ministry, 'Ministry of Education');
  assert.equal(enExam.header.subject, 'English');
  assert.equal(enExam.header.numeralSystem, 'western');
  assert.equal(
    enExam.header.instructionText,
    'Answer all the following questions'
  );
  assert.equal(
    enExam.questions[0].promptTitle,
    'Complete the following sentences :-'
  );
  const matchingQ = enExam.questions.find((q) => q.type === 'matching');
  assert.equal(matchingQ?.columnATitle, '( A )');
  assert.equal(matchingQ?.columnBTitle, '( B )');

  const enDoc = buildExamDocxDocument(enExam, true);
  const enBuffer = await Packer.toBuffer(enDoc);
  assert.ok(enBuffer.byteLength > 2000);
  assert.equal(enBuffer[0], 0x50);
  assert.equal(enBuffer[1], 0x4b);

  const backToAr = switchExamLanguage(enExam, 'ar', 'التربية الوطنية');
  assert.equal(getExamLanguage(backToAr.header), 'ar');
  assert.equal(backToAr.header.country, 'الجمهورية اليمنية');
  assert.equal(backToAr.header.ministry, 'وزارة التربية والتعليم');
  assert.equal(backToAr.header.subject, 'التربية الوطنية');
  assert.equal(backToAr.header.numeralSystem, 'arabic_indic');
  assert.equal(
    backToAr.questions.find((q) => q.type === 'matching')?.columnATitle,
    '( أ )'
  );
});

test('parseDifficulty and normalizeGeneratedExamPayload handle full, partial, and insufficient source content honestly', () => {
  assert.equal(parseDifficulty('easy'), 'easy');
  assert.equal(parseDifficulty('سهل'), 'easy');
  assert.equal(parseDifficulty('hard'), 'hard');
  assert.equal(parseDifficulty('صعب'), 'hard');
  assert.equal(parseDifficulty('unknown'), 'progressive');

  const specs = [
    { id: 's1', type: 'mcq' as const, itemCount: 2, marks: 4 },
    { id: 's2', type: 'true_false' as const, itemCount: 2, marks: 2 },
  ];

  const successResult = normalizeGeneratedExamPayload(
    {
      status: 'success',
      sourceSummary: 'درس المواطنة الصالحة',
      questions: [
        {
          type: 'mcq',
          promptTitle: 'اختر الإجابة الصحيحة :-',
          marks: 4,
          items: [
            {
              text: 'من واجبات المواطن:',
              choices: ['احترام القانون', 'إهمال العمل', 'تخريب المرافق'],
              correctChoiceIndex: 0,
              sourcePage: 15,
            },
            {
              text: 'العمل التطوعي يعزز:',
              choices: ['التكافل', 'الفرقة', 'الكسل'],
              correctChoiceIndex: 0,
              sourcePage: 16,
            },
          ],
        },
        {
          type: 'true_false',
          promptTitle: 'ضع إشارة صح أو خطأ :-',
          marks: 2,
          items: [
            { text: 'المواطن يحافظ على البيئة.', isTrue: true, sourcePage: 15 },
            { text: 'إتلاف الممتلكات واجب.', isTrue: false, sourcePage: 16 },
          ],
        },
      ],
    },
    specs,
    'male',
    'ar'
  );
  assert.equal(successResult.status, 'success');
  assert.equal(successResult.totalQuestions, 2);
  assert.equal(successResult.totalMarks, 6);
  assert.equal(successResult.questions[0].items[0].sourcePage, 15);
  assert.equal(successResult.warningMessage, undefined);

  const emptyInsufficient = normalizeGeneratedExamPayload(
    {
      status: 'insufficient_content',
      warningMessage: 'الصفحة المحددة لا تحتوي على نص مقروء.',
      questions: [],
    },
    specs,
    'female',
    'ar'
  );
  assert.equal(emptyInsufficient.status, 'needs_clarification');
  assert.equal(emptyInsufficient.questions.length, 2);
  assert.equal(emptyInsufficient.blankSlotsCount, 4);
  assert.equal(emptyInsufficient.totalMarks, 6);
  assert.match(emptyInsufficient.warningMessage ?? '', /لا تحتوي/);

  const partialResult = normalizeGeneratedExamPayload(
    {
      status: 'success',
      questions: [
        {
          type: 'mcq',
          promptTitle: 'اختاري الإجابة الصحيحة :-',
          marks: 4,
          items: [
            {
              text: 'سؤال حقيقي وحيد من المرجع',
              choices: ['أ', 'ب', 'ج'],
              correctChoiceIndex: 0,
              sourcePage: 2,
            },
          ],
        },
      ],
    },
    specs,
    'female',
    'ar',
    [7, 8, 9]
  );
  assert.equal(partialResult.status, 'needs_clarification');
  assert.equal(partialResult.questions.length, 2);
  assert.equal(partialResult.questions[0].items.length, 2);
  assert.equal(partialResult.questions[0].items[0].sourcePage, 8);
  assert.equal(partialResult.questions[0].items[1].text, '');
  assert.equal(partialResult.blankSlotsCount, 3);
  assert.equal(partialResult.questions[0].marks, 4);
  assert.ok(partialResult.warningMessage);

  const comparisonResult = normalizeGeneratedExamPayload(
    {
      status: 'success',
      questions: [
        {
          type: 'comparison_table',
          promptTitle: 'قارن بين الحالات الثلاث :-',
          comparisonColumns: ['الصلبة', 'السائلة'],
          comparisonRows: [
            {
              criterion: 'الشكل',
              values: ['ثابت', 'متغير', 'متغير'],
              sourcePage: 1,
            },
          ],
        },
      ],
    },
    [
      {
        id: 'c1',
        type: 'comparison_table',
        itemCount: 1,
        marks: 6,
        comparisonColumnCount: 3,
      },
    ],
    'male',
    'ar',
    [10, 11]
  );
  assert.equal(comparisonResult.status, 'success');
  assert.equal(comparisonResult.questions[0].comparisonColumns?.length, 3);
  assert.equal(comparisonResult.questions[0].comparisonRows?.[0].sourcePage, 10);
});



