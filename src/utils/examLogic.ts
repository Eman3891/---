import { HEADER_AR_TO_EN } from '../data/yemeniPresets.ts';
import type {
  ExamDocument,
  ExamHeaderConfig,
  ExamLanguage,
  ExamQuestion,
  NumeralSystem,
  QuestionType,
  StudentGender,
} from '../types/exam';

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const WESTERN_DIGITS_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

export function formatNumber(
  value: number | string,
  system: NumeralSystem = 'arabic_indic'
): string {
  const str = String(value);
  if (system === 'western') {
    return str.replace(/[٠-٩]/g, (digit) => WESTERN_DIGITS_MAP[digit] ?? digit);
  }
  return str.replace(/[0-9]/g, (digit) => ARABIC_INDIC_DIGITS[Number(digit)] ?? digit);
}

export function convertQuestionsNumerals(
  questions: ExamQuestion[],
  system: NumeralSystem
): ExamQuestion[] {
  return questions.map((q) => ({
    ...q,
    promptTitle: formatNumber(q.promptTitle, system),
    columnATitle:
      q.columnATitle !== undefined
        ? formatNumber(q.columnATitle, system)
        : undefined,
    columnBTitle:
      q.columnBTitle !== undefined
        ? formatNumber(q.columnBTitle, system)
        : undefined,
    items: q.items.map((item) => ({
      ...item,
      text: formatNumber(item.text, system),
      answerText:
        item.answerText !== undefined
          ? formatNumber(item.answerText, system)
          : undefined,
      choices: item.choices?.map((c) => formatNumber(c, system)),
    })),
    matchingPairs: q.matchingPairs?.map((pair) => ({
      ...pair,
      columnA: formatNumber(pair.columnA, system),
      columnB: pair.columnB.startsWith('data:image/')
        ? pair.columnB
        : formatNumber(pair.columnB, system),
    })),
    comparisonColumns: q.comparisonColumns?.map((col) =>
      formatNumber(col, system)
    ),
    comparisonRows: q.comparisonRows?.map((row) => ({
      ...row,
      criterion: formatNumber(row.criterion, system),
      values: row.values.map((v) => formatNumber(v, system)),
    })),
    images: q.images?.map((img) => ({
      ...img,
      caption:
        img.caption !== undefined
          ? formatNumber(img.caption, system)
          : undefined,
      answerText:
        img.answerText !== undefined
          ? formatNumber(img.answerText, system)
          : undefined,
    })),
  }));
}

export function calculateTotalMarks(questions: ExamQuestion[]): number {
  return questions.reduce((sum, q) => {
    const marks = Number.isFinite(q.marks) && q.marks > 0 ? q.marks : 0;
    return sum + marks;
  }, 0);
}

export function isEnglishSubjectName(subject: string): boolean {
  const normalized = subject.trim().toLowerCase();
  if (!normalized) return false;
  return (
    normalized === 'english' ||
    normalized === 'english language' ||
    normalized.includes('english') ||
    normalized === 'اللغة الإنجليزية' ||
    normalized === 'اللغة الانجليزية' ||
    normalized === 'إنجليزي' ||
    normalized === 'انجليزي' ||
    normalized === 'الإنجليزي' ||
    normalized === 'الانجليزي' ||
    normalized.includes('الإنجليزية') ||
    normalized.includes('الانجليزية')
  );
}

export function getExamLanguage(
  header: Pick<ExamHeaderConfig, 'language' | 'subject'>
): ExamLanguage {
  if (header.language === 'en' || header.language === 'ar') {
    return header.language;
  }
  return isEnglishSubjectName(header.subject) ? 'en' : 'ar';
}

export function getInstructionLine(
  gender: StudentGender,
  language: ExamLanguage = 'ar'
): string {
  if (language === 'en') {
    return 'Answer all the following questions';
  }
  return gender === 'female'
    ? 'أجيبي عن جميع الأسئلة التالية'
    : 'أجب عن جميع الأسئلة التالية';
}

export function getDefaultPromptTitle(
  type: QuestionType,
  gender: StudentGender,
  language: ExamLanguage = 'ar'
): string {
  if (language === 'en') {
    switch (type) {
      case 'fill_blank':
        return 'Complete the following sentences :-';
      case 'mcq':
        return 'Choose the correct answer :-';
      case 'true_false':
        return 'Put ( ✓ ) for true or ( × ) for false :-';
      case 'matching':
        return 'Match column ( A ) with column ( B ) :-';
      case 'text_image_matching':
        return 'Match text with the corresponding images :-';
      case 'comparison_table':
        return 'Compare the following according to the table :-';
      case 'essay':
        return 'Answer the following questions :-';
      case 'image_question':
        return 'Look at the following image and answer :-';
    }
  }

  const isFemale = gender === 'female';
  switch (type) {
    case 'fill_blank':
      return isFemale ? 'أكملي الفراغات التالية :-' : 'أكمل الفراغات التالية :-';
    case 'mcq':
      return isFemale
        ? 'اختاري الإجابة الصحيحة من بين الأقواس :-'
        : 'اختر الإجابة الصحيحة من بين الأقواس :-';
    case 'true_false':
      return isFemale
        ? 'ضعي إشارة ( ✓ ) أو ( × ) فيما يأتي :-'
        : 'ضع إشارة ( ✓ ) أو ( × ) فيما يأتي :-';
    case 'matching':
      return isFemale
        ? 'صلي عبارات المجموعة ( أ ) بما يناسبها من المجموعة ( ب ) فيما يأتي :-'
        : 'صل عبارات المجموعة ( أ ) بما يناسبها من المجموعة ( ب ) فيما يأتي :-';
    case 'text_image_matching':
      return isFemale
        ? 'صلي كل عبارة أو نص بالصورة المناسبة لها فيما يأتي :-'
        : 'صل كل عبارة أو نص بالصورة المناسبة لها فيما يأتي :-';
    case 'comparison_table':
      return isFemale
        ? 'قارني بين ما يلي مستعينة بالجدول أدناه :-'
        : 'قارن بين ما يلي مستعيناً بالجدول أدناه :-';
    case 'essay':
      return isFemale ? 'أجيبي عن الأسئلة الآتية :-' : 'أجب عن الأسئلة الآتية :-';
    case 'image_question':
      return isFemale
        ? 'تأملي الصورة التالية ثم أجيبي :-'
        : 'تأمل الصورة التالية ثم أجب :-';
  }
}

export function getQuestionTypeLabel(type: QuestionType): string {
  switch (type) {
    case 'fill_blank':
      return 'أكمل الفراغات';
    case 'mcq':
      return 'اختيار من متعدد';
    case 'true_false':
      return 'صح أو خطأ';
    case 'matching':
      return 'صل العمودين';
    case 'text_image_matching':
      return 'صل نص وصور';
    case 'comparison_table':
      return 'جدول المقارنة';
    case 'essay':
      return 'أسئلة مقالية';
    case 'image_question':
      return 'سؤال بصورة';
  }
}

export function createId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function createEmptyQuestion(
  type: QuestionType,
  gender: StudentGender,
  language: ExamLanguage = 'ar'
): ExamQuestion {
  const promptTitle = getDefaultPromptTitle(type, gender, language);
  const qId = createId('q');
  const isEn = language === 'en';

  if (type === 'fill_blank') {
    return {
      id: qId,
      type,
      promptTitle,
      marks: 4,
      items: [
        {
          id: createId('item'),
          text: isEn
            ? 'Write the first sentence here with ...................... for the blank.'
            : '........................................ هو الأساس المتين لبناء المجتمع.',
          answerText: '',
        },
        {
          id: qId ? createId('item') : createId('item'),
          text: isEn
            ? 'Write the second sentence here with ...................... .'
            : 'من أبرز خصائص هذه المرحلة ........................................ .',
          answerText: '',
        },
      ],
    };
  }

  if (type === 'mcq') {
    return {
      id: qId,
      type,
      promptTitle,
      marks: 4,
      items: [
        {
          id: createId('item'),
          text: isEn ? 'Write the first question stem here' : 'نص السؤال الأول هنا',
          choices: isEn
            ? ['Option A', 'Option B', 'Option C']
            : ['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث'],
          correctChoiceIndex: 0,
        },
      ],
    };
  }

  if (type === 'true_false') {
    return {
      id: qId,
      type,
      promptTitle,
      marks: 5,
      items: [
        {
          id: createId('item'),
          text: isEn
            ? 'Write the first statement here.'
            : 'اكتب العبارة الأولى هنا للتحقق من صحتها.',
          isTrue: true,
        },
        {
          id: createId('item'),
          text: isEn ? 'Write the second statement here.' : 'اكتب العبارة الثانية هنا.',
          isTrue: false,
        },
      ],
    };
  }

  if (type === 'comparison_table') {
    return {
      id: qId,
      type,
      promptTitle,
      marks: 6,
      columnATitle: isEn ? 'Criterion' : 'وجه المقارنة',
      comparisonColumns: isEn ? ['First Option', 'Second Option'] : ['الخيار الأول', 'الخيار الثاني'],
      items: [],
      comparisonRows: [
        {
          id: createId('row'),
          criterion: isEn ? 'Definition / Meaning' : 'التعريف / المعنى',
          values: [isEn ? 'Details here' : 'التفاصيل هنا', isEn ? 'Details here' : 'التفاصيل هنا'],
        },
        {
          id: createId('row'),
          criterion: isEn ? 'Examples' : 'الأمثلة',
          values: [isEn ? 'Example 1' : 'مثال 1', isEn ? 'Example 2' : 'مثال 2'],
        },
      ],
    };
  }
  if (type === 'matching' || type === 'text_image_matching') {
    const isTextImage = type === 'text_image_matching';
    return {
      id: qId,
      type,
      promptTitle,
      marks: 4,
      columnATitle: isTextImage
        ? isEn
          ? '( Text )'
          : '( العبارات / النصوص )'
        : isEn
          ? '( A )'
          : '( أ )',
      columnBTitle: isTextImage
        ? isEn
          ? '( Images )'
          : '( الصور )'
        : isEn
          ? '( B )'
          : '( ب )',
      items: [],
      matchingPairs: [
        {
          id: createId('pair'),
          columnA: isTextImage
            ? isEn
              ? 'First text item'
              : 'النص أو العبارة الأولى'
            : isEn
              ? 'First item in column A'
              : 'العنصر الأول',
          columnB: isTextImage
            ? ''
            : isEn
              ? 'Matching answer'
              : 'المقابل',
        },
        {
          id: createId('pair'),
          columnA: isTextImage
            ? isEn
              ? 'Second text item'
              : 'النص أو العبارة الثانية'
            : isEn
              ? 'Second item in column A'
              : 'العنصر الثاني',
          columnB: isTextImage
            ? ''
            : isEn
              ? 'Second matching answer'
              : 'المقابل الثاني',
        },
      ],
    };
  }

  if (type === 'image_question') {
    return {
      id: qId,
      type: 'image_question',
      promptTitle,
      marks: 5,
      items: [],
      images: [],
      imageSizePercent: 50,
      imageAlignment: 'center',
      subQuestionPlacement: 'below',
    };
  }

  return {
    id: qId,
    type: 'essay',
    promptTitle,
    marks: 5,
    items: [
      {
        id: createId('item'),
        text: isEn
          ? 'Write the short-answer or essay question here?'
          : 'اذكر السبب الرئيس أو وضح المفهوم الآتي؟',
        answerText: '',
        answerLines: 2,
      },
    ],
  };
}

const DEFAULT_QUESTION_EXAMPLE_TEXTS = new Set<string>([
  // Fill in the blank defaults
  '........................................ هو الأساس المتين لبناء المجتمع.',
  'من أبرز خصائص هذه المرحلة ........................................ .',
  'Write the first sentence here with ...................... for the blank.',
  'Write the second sentence here with ...................... .',

  // MCQ defaults
  'نص السؤال الأول هنا',
  'Write the first question stem here',
  'الخيار الأول',
  'الخيار الثاني',
  'الخيار الثالث',
  'Option A',
  'Option B',
  'Option C',

  // True / False defaults
  'اكتب العبارة الأولى هنا للتحقق من صحتها.',
  'اكتب العبارة الثانية هنا.',
  'Write the first statement here.',
  'Write the second statement here.',

  // Comparison table defaults
  'First Option',
  'Second Option',
  'التعريف / المعنى',
  'الأمثلة',
  'التفاصيل هنا',
  'Definition / Meaning',
  'Examples',
  'Details here',

  // Matching / Text-Image matching defaults
  'النص أو العبارة الأولى',
  'النص أو العبارة الثانية',
  'العنصر الأول',
  'العنصر الثاني',
  'المقابل',
  'المقابل الثاني',
  'First text item',
  'Second text item',
  'First item in column A',
  'Second item in column A',
  'Matching answer',
  'Second matching answer',

  // Essay default
  'اذكر السبب الرئيس أو وضح المفهوم الآتي؟',
  'Write the short-answer or essay question here?',
]);

const DYNAMIC_DEFAULT_EXAMPLE_PATTERNS: RegExp[] = [
  /^خيار\s+[0-9]+$/,
  /^الخيار\s+[0-9]+$/,
  /^Option\s+[A-Z0-9]+$/i,
  /^مثال\s+[0-9]+$/,
  /^Example\s+[0-9]+$/i,
];

export function isDefaultQuestionExampleText(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  const normalizedDigits = formatNumber(trimmed, 'western');
  if (DEFAULT_QUESTION_EXAMPLE_TEXTS.has(normalizedDigits)) {
    return true;
  }
  return DYNAMIC_DEFAULT_EXAMPLE_PATTERNS.some((pattern) =>
    pattern.test(normalizedDigits)
  );
}

export function reorderQuestions(
  questions: ExamQuestion[],
  index: number,
  direction: 'up' | 'down'
): ExamQuestion[] {
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (
    index < 0 ||
    index >= questions.length ||
    targetIndex < 0 ||
    targetIndex >= questions.length
  ) {
    return questions;
  }
  const next = [...questions];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

export function validateExam(exam: ExamDocument): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!exam.header.schoolName.trim()) {
    errors.push('يرجى إدخال اسم المدرسة.');
  }
  if (!exam.header.subject.trim()) {
    errors.push('يرجى إدخال اسم المادة.');
  }
  if (!exam.header.grade.trim()) {
    errors.push('يرجى تحديد الصف الدراسي.');
  }
  if (exam.questions.length === 0) {
    errors.push('يجب إضافة سؤال واحد على الأقل للاختبار.');
  }

  exam.questions.forEach((q, idx) => {
    const qNum = idx + 1;
    if (!q.promptTitle.trim()) {
      errors.push(`السؤال ${qNum}: نص رأس السؤال مطلوب.`);
    }
    if (!Number.isFinite(q.marks) || q.marks <= 0) {
      errors.push(`السؤال ${qNum}: يجب أن تكون الدرجة أكبر من صفر.`);
    }
    if (q.type === 'matching' || q.type === 'text_image_matching') {
      if (!q.matchingPairs || q.matchingPairs.length === 0) {
        errors.push(`السؤال ${qNum}: أضف صفاً واحداً على الأقل في جدول المزاوجة.`);
      }
    } else if (q.type === 'comparison_table') {
      if (!q.comparisonRows || q.comparisonRows.length === 0) {
        errors.push(`السؤال ${qNum}: أضف صفاً واحداً على الأقل في جدول المقارنة.`);
      }
    } else if (q.type === 'image_question') {
      if (!q.images || q.images.length === 0) {
        errors.push(`السؤال ${qNum}: أدرج صورة داخل السؤال.`);
      }
    } else if (q.items.length === 0) {
      errors.push(`السؤال ${qNum}: أضف فقرة واحدة على الأقل داخل السؤال.`);
    }
  });

  return {
    valid: errors.length === 0,
    errors,
  };
}

function invertDict(dict: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(dict)) {
    if (!(v in out)) out[v] = k;
  }
  return out;
}

const HEADER_EN_TO_AR = {
  country: invertDict(HEADER_AR_TO_EN.country),
  ministry: invertDict(HEADER_AR_TO_EN.ministry),
  directorate: invertDict(HEADER_AR_TO_EN.directorate),
  schoolName: invertDict(HEADER_AR_TO_EN.schoolName),
  grade: invertDict(HEADER_AR_TO_EN.grade),
  examTitle: invertDict(HEADER_AR_TO_EN.examTitle),
  modelLabel: invertDict(HEADER_AR_TO_EN.modelLabel),
  academicYear: invertDict(HEADER_AR_TO_EN.academicYear),
};

export function syncGenderPhrasing(
  exam: ExamDocument,
  newGender: StudentGender
): ExamDocument {
  const lang = getExamLanguage(exam.header);
  if (lang === 'en') {
    return {
      ...exam,
      header: {
        ...exam.header,
        studentGender: newGender,
      },
    };
  }

  const oldGender = exam.header.studentGender;
  const oldInstruction = getInstructionLine(oldGender, 'ar');
  const nextInstruction = getInstructionLine(newGender, 'ar');

  const updatedQuestions = exam.questions.map((q) => {
    const oldDefault = getDefaultPromptTitle(q.type, oldGender, 'ar');
    if (q.promptTitle.trim() === oldDefault) {
      return {
        ...q,
        promptTitle: getDefaultPromptTitle(q.type, newGender, 'ar'),
      };
    }
    return q;
  });

  return {
    ...exam,
    header: {
      ...exam.header,
      studentGender: newGender,
      instructionText:
        exam.header.instructionText.trim() === oldInstruction
          ? nextInstruction
          : exam.header.instructionText,
    },
    questions: updatedQuestions,
  };
}

export function switchExamLanguage(
  exam: ExamDocument,
  targetLanguage: ExamLanguage,
  subjectOverride?: string
): ExamDocument {
  const { header } = exam;
  const gender = header.studentGender;

  if (targetLanguage === 'en') {
    const trimmedSubject = (subjectOverride ?? header.subject).trim();
    const nextSubject =
      !trimmedSubject ||
      trimmedSubject === 'اللغة الإنجليزية' ||
      trimmedSubject === 'اللغة الانجليزية' ||
      trimmedSubject === 'إنجليزي' ||
      trimmedSubject === 'انجليزي' ||
      trimmedSubject === 'الإنجليزي' ||
      trimmedSubject === 'الانجليزي'
        ? 'English'
        : trimmedSubject;

    const mappedAcademicYear =
      HEADER_AR_TO_EN.academicYear[header.academicYear.trim()] ??
      (header.academicYear.includes('العام الدراسي')
        ? formatNumber(
            header.academicYear.replace('العام الدراسي', 'Academic Year'),
            'western'
          )
        : formatNumber(header.academicYear, 'western'));

    const isDefaultArabicInstruction =
      !header.instructionText.trim() ||
      header.instructionText.trim() === getInstructionLine('female', 'ar') ||
      header.instructionText.trim() === getInstructionLine('male', 'ar');

    const nextHeader: ExamHeaderConfig = {
      ...header,
      language: 'en',
      numeralSystem: 'western',
      country:
        HEADER_AR_TO_EN.country[header.country.trim()] ??
        (header.country.trim() === '' ? 'Republic of Yemen' : header.country),
      ministry:
        HEADER_AR_TO_EN.ministry[header.ministry.trim()] ??
        (header.ministry.trim() === ''
          ? 'Ministry of Education'
          : header.ministry),
      directorate:
        HEADER_AR_TO_EN.directorate[header.directorate.trim()] ??
        header.directorate,
      schoolName:
        HEADER_AR_TO_EN.schoolName[header.schoolName.trim()] ??
        header.schoolName,
      examTitle:
        HEADER_AR_TO_EN.examTitle[header.examTitle.trim()] ?? header.examTitle,
      subject: nextSubject,
      grade: HEADER_AR_TO_EN.grade[header.grade.trim()] ?? header.grade,
      modelLabel:
        HEADER_AR_TO_EN.modelLabel[header.modelLabel.trim()] ??
        formatNumber(header.modelLabel, 'western'),
      academicYear: mappedAcademicYear,
      instructionText: isDefaultArabicInstruction
        ? getInstructionLine(gender, 'en')
        : header.instructionText,
    };

    const nextQuestions = exam.questions.map((q) => {
      const arFemale = getDefaultPromptTitle(q.type, 'female', 'ar');
      const arMale = getDefaultPromptTitle(q.type, 'male', 'ar');
      const nextPromptTitle =
        q.promptTitle.trim() === arFemale || q.promptTitle.trim() === arMale
          ? getDefaultPromptTitle(q.type, gender, 'en')
          : q.promptTitle;

      if (q.type === 'matching') {
        return {
          ...q,
          promptTitle: nextPromptTitle,
          columnATitle:
            !q.columnATitle || q.columnATitle.trim() === '( أ )'
              ? '( A )'
              : q.columnATitle,
          columnBTitle:
            !q.columnBTitle || q.columnBTitle.trim() === '( ب )'
              ? '( B )'
              : q.columnBTitle,
        };
      }
      return { ...q, promptTitle: nextPromptTitle };
    });

    return {
      ...exam,
      header: nextHeader,
      questions: nextQuestions,
    };
  }

  // Switching back to Arabic ('ar')
  const trimmedSubject = (subjectOverride ?? header.subject).trim();
  const nextSubject =
    trimmedSubject.toLowerCase() === 'english' ||
    trimmedSubject.toLowerCase() === 'english language'
      ? 'اللغة الإنجليزية'
      : trimmedSubject;

  const isDefaultEnInstruction =
    !header.instructionText.trim() ||
    header.instructionText.trim() === getInstructionLine(gender, 'en');

  const nextHeader: ExamHeaderConfig = {
    ...header,
    language: 'ar',
    numeralSystem: 'arabic_indic',
    country:
      HEADER_EN_TO_AR.country[header.country.trim()] ??
      (header.country.trim() === '' ? 'الجمهورية اليمنية' : header.country),
    ministry:
      HEADER_EN_TO_AR.ministry[header.ministry.trim()] ??
      (header.ministry.trim() === ''
        ? 'وزارة التربية والتعليم'
        : header.ministry),
    directorate:
      HEADER_EN_TO_AR.directorate[header.directorate.trim()] ??
      header.directorate,
    schoolName:
      HEADER_EN_TO_AR.schoolName[header.schoolName.trim()] ?? header.schoolName,
    examTitle:
      HEADER_EN_TO_AR.examTitle[header.examTitle.trim()] ?? header.examTitle,
    subject: nextSubject,
    grade: HEADER_EN_TO_AR.grade[header.grade.trim()] ?? header.grade,
    modelLabel:
      HEADER_EN_TO_AR.modelLabel[header.modelLabel.trim()] ??
      formatNumber(header.modelLabel, 'arabic_indic'),
    academicYear:
      HEADER_EN_TO_AR.academicYear[header.academicYear.trim()] ??
      header.academicYear,
    instructionText: isDefaultEnInstruction
      ? getInstructionLine(gender, 'ar')
      : header.instructionText,
  };

  const nextQuestions = exam.questions.map((q) => {
    const enDefault = getDefaultPromptTitle(q.type, gender, 'en');
    const nextPromptTitle =
      q.promptTitle.trim() === enDefault
        ? getDefaultPromptTitle(q.type, gender, 'ar')
        : q.promptTitle;

    if (q.type === 'matching') {
      return {
        ...q,
        promptTitle: nextPromptTitle,
        columnATitle:
          !q.columnATitle || q.columnATitle.trim() === '( A )'
            ? '( أ )'
            : q.columnATitle,
        columnBTitle:
          !q.columnBTitle || q.columnBTitle.trim() === '( B )'
            ? '( ب )'
            : q.columnBTitle,
      };
    }
    return { ...q, promptTitle: nextPromptTitle };
  });

  return {
    ...exam,
    header: nextHeader,
    questions: nextQuestions,
  };
}

export function areExamHeadersEqual(
  current: ExamHeaderConfig,
  preset: Partial<ExamHeaderConfig> | null
): boolean {
  if (!preset) return false;
  if (
    preset.country === undefined ||
    preset.ministry === undefined ||
    preset.directorate === undefined ||
    preset.schoolName === undefined ||
    preset.examTitle === undefined ||
    preset.subject === undefined ||
    preset.grade === undefined ||
    preset.sectionLabel === undefined ||
    preset.modelLabel === undefined ||
    preset.academicYear === undefined ||
    preset.studentGender === undefined ||
    preset.numeralSystem === undefined ||
    preset.language === undefined ||
    preset.instructionText === undefined ||
    preset.showEmblem === undefined
  ) {
    return false;
  }

  return (
    current.country === preset.country &&
    current.ministry === preset.ministry &&
    current.directorate === preset.directorate &&
    current.schoolName === preset.schoolName &&
    current.examTitle === preset.examTitle &&
    current.subject === preset.subject &&
    current.grade === preset.grade &&
    current.sectionLabel === preset.sectionLabel &&
    current.modelLabel === preset.modelLabel &&
    current.academicYear === preset.academicYear &&
    current.studentGender === preset.studentGender &&
    current.numeralSystem === preset.numeralSystem &&
    getExamLanguage(current) === preset.language &&
    current.instructionText === preset.instructionText &&
    current.showEmblem === preset.showEmblem &&
    (current.emblemUrl ?? '') === (preset.emblemUrl ?? '') &&
    (current.fontFamily ?? 'default') === (preset.fontFamily ?? 'default')
  );
}

export function applyHeaderPresetToExam(
  exam: ExamDocument,
  preset: Partial<ExamHeaderConfig>
): ExamDocument {
  const nextLang =
    preset.language ??
    (preset.subject
      ? getExamLanguage({
          language: undefined,
          subject: preset.subject,
        })
      : getExamLanguage(exam.header));

  const oldLang = getExamLanguage(exam.header);
  let nextExam = exam;

  if (nextLang !== oldLang) {
    nextExam = switchExamLanguage(nextExam, nextLang, preset.subject);
  }

  const nextGender = preset.studentGender ?? nextExam.header.studentGender;
  if (nextGender !== nextExam.header.studentGender) {
    nextExam = syncGenderPhrasing(nextExam, nextGender);
  }

  return {
    ...nextExam,
    header: {
      ...nextExam.header,
      country: preset.country ?? nextExam.header.country,
      ministry: preset.ministry ?? nextExam.header.ministry,
      directorate: preset.directorate ?? nextExam.header.directorate,
      schoolName: preset.schoolName ?? nextExam.header.schoolName,
      examTitle: preset.examTitle ?? nextExam.header.examTitle,
      subject: preset.subject ?? nextExam.header.subject,
      grade: preset.grade ?? nextExam.header.grade,
      sectionLabel: preset.sectionLabel ?? nextExam.header.sectionLabel,
      modelLabel: preset.modelLabel ?? nextExam.header.modelLabel,
      academicYear: preset.academicYear ?? nextExam.header.academicYear,
      studentGender: nextGender,
      numeralSystem: preset.numeralSystem ?? nextExam.header.numeralSystem,
      language: nextLang,
      instructionText: preset.instructionText ?? nextExam.header.instructionText,
      showEmblem: preset.showEmblem ?? nextExam.header.showEmblem,
      emblemUrl: preset.emblemUrl,
      emblemAspectRatio: preset.emblemAspectRatio,
      fontFamily: preset.fontFamily ?? nextExam.header.fontFamily,
    },
  };
}


