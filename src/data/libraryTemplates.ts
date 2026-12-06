import type { ExamDocument } from '../types/exam';
import { DEFAULT_STARTER_EXAM } from './yemeniPresets';

export interface LibraryExamTemplate {
  id: string;
  categoryLabel: string;
  summary: string;
  exam: ExamDocument;
}

export const LIBRARY_EXAM_TEMPLATES: LibraryExamTemplate[] = [
  {
    id: 'tpl_civic_9_final',
    categoryLabel: 'نموذج اختبار نهائي',
    summary:
      'نموذج متكامل من خمسة أسئلة متنوعة (فراغات، صح وخطأ، اختيار من متعدد، مزاوجة، مقالي) مع نموذج الإجابة.',
    exam: DEFAULT_STARTER_EXAM,
  },
  {
    id: 'tpl_arabic_7_monthly',
    categoryLabel: 'نموذج اختبار شهري',
    summary:
      'قالب متوازن لمادة اللغة العربية يغطي الفهم القرائي والقواعد النحوية والإملاء في صفحة واحدة.',
    exam: {
      id: 'lib_arabic_7',
      title: 'اختبار الشهر الأول — اللغة العربية (السابع)',
      updatedAt: '2026-11-28T09:00:00.000Z',
      pageLayoutMode: 'single_page',
      header: {
        country: 'الجمهورية اليمنية',
        ministry: 'وزارة التربية والتعليم',
        directorate: 'مديرية صنعاء القديمة',
        schoolName: 'مدرسة الشهيد الزبيري',
        examTitle: 'اختبار الشهر الأول',
        subject: 'اللغة العربية',
        grade: 'السابع',
        sectionLabel: '( أ )',
        modelLabel: '( ١ )',
        academicYear: '١٤٤٨هـ - ٢٠٢٧م',
        studentGender: 'male',
        numeralSystem: 'arabic_indic',
        language: 'ar',
        instructionText: 'أجب عن جميع الأسئلة التالية',
        showEmblem: true,
      },
      questions: [
        {
          id: 'lib_ar_q1',
          type: 'fill_blank',
          promptTitle: 'أكمل الفراغات التالية :-',
          marks: 6,
          items: [
            {
              id: 'lib_ar_i1',
              text: 'ينقسم الاسم من حيث العدد إلى مفرد و ...................... و ...................... .',
              answerText: 'مثنى ، جمع',
            },
            {
              id: 'lib_ar_i2',
              text: 'تُرفع علامة الفاعل المفرد بالضمة، بينما يُنصب المفعول به بـ ...................... .',
              answerText: 'الفتحة',
            },
          ],
        },
        {
          id: 'lib_ar_q2',
          type: 'mcq',
          promptTitle: 'اختر الإجابة الصحيحة من بين الأقواس :-',
          marks: 6,
          items: [
            {
              id: 'lib_ar_i3',
              text: 'كلمة (المعلمون) جمع مذكر سالم علامة رفعه',
              choices: ['الضمة', 'الواو', 'الألف'],
              correctChoiceIndex: 1,
            },
            {
              id: 'lib_ar_i4',
              text: 'الفعل (يكتبُ) فعل',
              choices: ['ماضٍ', 'مضارع', 'أمر'],
              correctChoiceIndex: 1,
            },
          ],
        },
        {
          id: 'lib_ar_q3',
          type: 'essay',
          promptTitle: 'أجب عن الأسئلة الآتية :-',
          marks: 8,
          items: [
            {
              id: 'lib_ar_i5',
              text: 'أعرب الجملة الآتية: (حضرَ الطالبُ إلى المدرسةِ مبكراً).',
              answerText:
                'حضر: فعل ماضٍ مبني على الفتح، الطالب: فاعل مرفوع وعلامة رفعه الضمة.',
              answerLines: 2,
            },
          ],
        },
      ],
    },
  },
  {
    id: 'tpl_english_9_monthly',
    categoryLabel: 'نموذج لغة إنجليزية',
    summary:
      'نموذج اختبار إنجليزي مهيأ بالاتجاه من اليسار لليمين مع أسئلة الاختيار والفراغات والمزاوجة.',
    exam: {
      id: 'lib_english_9',
      title: 'First Monthly Exam — English (Grade 9)',
      updatedAt: '2026-11-28T09:00:00.000Z',
      pageLayoutMode: 'single_page',
      header: {
        country: 'Republic of Yemen',
        ministry: 'Ministry of Education',
        directorate: "Old Sana'a Directorate",
        schoolName: 'Al-Shaima School',
        examTitle: 'First Monthly Exam',
        subject: 'English',
        grade: 'Grade 9',
        sectionLabel: '( A )',
        modelLabel: '( 1 )',
        academicYear: 'Academic Year 2026 - 2027',
        studentGender: 'female',
        numeralSystem: 'western',
        language: 'en',
        instructionText: 'Answer all the following questions',
        showEmblem: true,
      },
      questions: [
        {
          id: 'lib_en_q1',
          type: 'fill_blank',
          promptTitle: 'Complete the following sentences :-',
          marks: 6,
          items: [
            {
              id: 'lib_en_i1',
              text: 'She ...................... to school every morning at seven.',
              answerText: 'goes',
            },
            {
              id: 'lib_en_i2',
              text: 'The capital city of Yemen is ...................... .',
              answerText: "Sana'a",
            },
          ],
        },
        {
          id: 'lib_en_q2',
          type: 'mcq',
          promptTitle: 'Choose the correct answer :-',
          marks: 8,
          items: [
            {
              id: 'lib_en_i3',
              text: 'They ............ playing football yesterday afternoon.',
              choices: ['is', 'was', 'were'],
              correctChoiceIndex: 2,
            },
            {
              id: 'lib_en_i4',
              text: 'Which word is the opposite of "ancient"?',
              choices: ['modern', 'heavy', 'quiet'],
              correctChoiceIndex: 0,
            },
          ],
        },
        {
          id: 'lib_en_q3',
          type: 'matching',
          promptTitle: 'Match column ( A ) with column ( B ) :-',
          marks: 6,
          columnATitle: '( A )',
          columnBTitle: '( B )',
          items: [],
          matchingPairs: [
            {
              id: 'lib_en_p1',
              columnA: 'Doctor',
              columnB: 'Helps sick people in a hospital',
            },
            {
              id: 'lib_en_p2',
              columnA: 'Teacher',
              columnB: 'Helps students learn at school',
            },
          ],
        },
      ],
    },
  },
  {
    id: 'tpl_science_8_midterm',
    categoryLabel: 'نموذج مواد علمية',
    summary:
      'نموذج اختبار نصف الفصل لمادة العلوم بأسئلة صح أو خطأ وإكمال المفاهيم العلمية والتعليل.',
    exam: {
      id: 'lib_science_8',
      title: 'اختبار نصف الفصل الأول — العلوم (الثامن)',
      updatedAt: '2026-11-28T09:00:00.000Z',
      pageLayoutMode: 'single_page',
      header: {
        country: 'الجمهورية اليمنية',
        ministry: 'وزارة التربية والتعليم',
        directorate: 'مديرية السبعين',
        schoolName: 'مدرسة النهضة النموذجية',
        examTitle: 'اختبار نصف الفصل الدراسي الأول',
        subject: 'العلوم',
        grade: 'الثامن',
        sectionLabel: '(     )',
        modelLabel: '( ١ )',
        academicYear: '١٤٤٨هـ - ٢٠٢٧م',
        studentGender: 'male',
        numeralSystem: 'arabic_indic',
        language: 'ar',
        instructionText: 'أجب عن جميع الأسئلة التالية',
        showEmblem: true,
      },
      questions: [
        {
          id: 'lib_sc_q1',
          type: 'true_false',
          promptTitle: 'ضع إشارة ( ✓ ) أو ( × ) فيما يأتي :-',
          marks: 8,
          items: [
            {
              id: 'lib_sc_i1',
              text: 'تُعد الخلية وحدة البناء والوظيفة في جسم الكائن الحي.',
              isTrue: true,
            },
            {
              id: 'lib_sc_i2',
              text: 'ينتقل الصوت في الفراغ بسرعة أكبر من انتقاله في المواد الصلبة.',
              isTrue: false,
            },
          ],
        },
        {
          id: 'lib_sc_q2',
          type: 'fill_blank',
          promptTitle: 'أكمل الفراغات التالية :-',
          marks: 6,
          items: [
            {
              id: 'lib_sc_i3',
              text: 'يتكون جزيء الماء من اتحاد ذرتي ...................... وذرة ...................... .',
              answerText: 'هيدروجين ، أكسجين',
            },
            {
              id: 'lib_sc_i4',
              text: 'تُقاس القوة في النظام الدولي بوحدة ...................... .',
              answerText: 'النيوتن',
            },
          ],
        },
        {
          id: 'lib_sc_q3',
          type: 'essay',
          promptTitle: 'أجب عن الأسئلة الآتية :-',
          marks: 6,
          items: [
            {
              id: 'lib_sc_i5',
              text: 'علل: تطفو قطعة الخشب فوق سطح الماء بينما يغوص مسمار الحديد.',
              answerText:
                'لأن كثافة الخشب أقل من كثافة الماء، بينما كثافة الحديد أكبر من كثافة الماء.',
              answerLines: 2,
            },
          ],
        },
      ],
    },
  },
];
