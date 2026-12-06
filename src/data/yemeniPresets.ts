import type { CurriculumUnit, ExamDocument } from '../types/exam';

export const COUNTRY_OPTIONS: string[] = [
  'الجمهورية اليمنية',
  'المملكة العربية السعودية',
  'سلطنة عُمان',
  'دولة الكويت',
  'دولة الإمارات العربية المتحدة',
  'دولة قطر',
  'مملكة البحرين',
  'جمهورية مصر العربية',
  'المملكة الأردنية الهاشمية',
  'جمهورية العراق',
];

export const COUNTRY_OPTIONS_EN: string[] = [
  'Republic of Yemen',
  'Kingdom of Saudi Arabia',
  'Sultanate of Oman',
  'State of Kuwait',
  'United Arab Emirates',
  'State of Qatar',
  'Kingdom of Bahrain',
  'Arab Republic of Egypt',
  'Hashemite Kingdom of Jordan',
  'Republic of Iraq',
];

export const MINISTRY_OPTIONS: string[] = [
  'وزارة التربية والتعليم',
  'وزارة التربية والتعليم والبحث العلمي',
  'وزارة التربية والتعليم والتعليم الفني',
  'قطاع المناهج والتوجيه',
  'الإدارة العامة للاختبارات',
  'مكتب التربية والتعليم بأمانة العاصمة',
  'مكتب التربية والتعليم بمحافظة عدن',
  'مكتب التربية والتعليم بمحافظة تعز',
  'مكتب التربية والتعليم بمحافظة حضرموت',
  'مكتب التربية والتعليم بمحافظة الحديدة',
  'مكتب التربية والتعليم بمحافظة إب',
  'مكتب التربية والتعليم بمحافظة ذمار',
  'إدارة التعليم الأهلي والخاص',
];

export const MINISTRY_OPTIONS_EN: string[] = [
  'Ministry of Education',
  'Ministry of Education & Scientific Research',
  'Ministry of Education & Technical Education',
  'Curriculum and Guidance Sector',
  'General Directorate of Examinations',
  'Capital Secretariat Education Office',
  'Aden Governorate Education Office',
  'Taiz Governorate Education Office',
  'Hadhramaut Education Office',
  'Hodeidah Education Office',
  'Ibb Education Office',
  'Private & Community Education Office',
];

export const DIRECTORATE_OPTIONS: string[] = [
  'مديرية صنعاء القديمة',
  'مديرية التحرير',
  'مديرية السبعين',
  'مديرية معين',
  'مديرية الوحدة',
  'مديرية آزال',
  'مديرية شعوب',
  'مديرية الثورة',
  'مديرية صيرة (عدن)',
  'مديرية القاهرة (تعز)',
  'مديرية المظفر (تعز)',
  'مديرية الحوك (الحديدة)',
  'مديرية الظهار (إب)',
  'مديرية المكلا (حضرموت)',
  'مديرية ذمار',
];

export const SCHOOL_NAME_SUGGESTIONS: string[] = [
  'مدرسة الشيماء',
  'مدرسة الشهيد السماوي',
  'مدرسة الشهيد الزبيري',
  'مدرسة أروى للبنات',
  'مدرسة جمال عبد الناصر',
  'ثانوية الكويت',
  'مدرسة خولة بنت الأزور',
  'مدرسة بلقيس الأساسية',
  'مدرسة أسماء بنت أبي بكر',
  'مدرسة رابعة العدوية',
  'مدرسة عمر بن عبد العزيز',
  'مدرسة 26 سبتمبر',
  'مدرسة النهضة النموذجية',
  'مدرسة عقبة بن نافع',
  'مدرسة شهداء السبعين',
  'مدرسة الكندي',
  'مدرسة القادسية',
  'مدرسة ذات النطاقين',
  'مدرسة جابر بن حيان',
  'مدرسة الفضل بن العباس',
  'مدرسة أسامة بن زيد',
  'مدرسة عمار بن ياسر',
  'مدرسة ميمونة للبنات',
  'مدرسة الوحدة اليمنية',
  'مدرسة صلاح الدين',
  'مدرسة ابن خلدون',
  'مدرسة الشعب',
  'مدرسة المأمون',
  'مدرسة جمال جميل',
  'مدرسة التحرير',
  'مدرسة الميثاق',
  'مدرسة حمير',
];

export const GRADE_OPTIONS: string[] = [
  'الأول',
  'الثاني',
  'الثالث',
  'الرابع',
  'الخامس',
  'السادس',
  'السابع',
  'الثامن',
  'التاسع',
  'الأول الثانوي',
  'الثاني ثانوي علمي',
  'الثاني ثانوي أدبي',
  'الثالث ثانوي علمي',
  'الثالث ثانوي أدبي',
];

export const SUBJECT_OPTIONS: string[] = [
  'التربية الوطنية',
  'القرآن الكريم وعلومه',
  'التربية الإسلامية',
  'اللغة العربية',
  'الرياضيات',
  'العلوم',
  'الاجتماعيات',
  'التاريخ',
  'الجغرافيا',
  'اللغة الإنجليزية',
  'English',
];

export const EXAM_TITLE_OPTIONS: string[] = [
  'اختبار نهاية الفصل الدراسي الأول',
  'اختبار نصف الفصل الدراسي الأول',
  'اختبار شهر جمادى الأولى',
  'اختبار شهر ربيع الأول',
  'اختبار الشهر الأول',
  'اختبار نهاية الفصل الدراسي الثاني',
  'اختبار تجريبي شامل',
];

export const MODEL_OPTIONS: string[] = ['( ١ )', '( ٢ )', '( أ )', '( ب )'];

export const ACADEMIC_YEAR_OPTIONS: string[] = [
  '١٤٤٧هـ - ٢٠٢٦م',
  '١٤٤٨هـ - ٢٠٢٧م',
  '١٤٤٩هـ - ٢٠٢٨م',
  '١٤٥٠هـ - ٢٠٢٩م',
  '١٤٥١هـ - ٢٠٣٠م',
  '١٤٥٢هـ - ٢٠٣١م',
];

export const DIRECTORATE_OPTIONS_EN: string[] = [
  'Old Sana\'a Directorate',
  'Al-Tahrir Directorate',
  'Al-Sabeen Directorate',
  'Ma\'een Directorate',
  'Al-Wahdah Directorate',
  'Azal Directorate',
  'Shu\'aub Directorate',
  'Al-Thawrah Directorate',
  'Crater Directorate (Aden)',
  'Al-Qahirah Directorate (Taiz)',
  'Al-Mudhaffar Directorate (Taiz)',
  'Al-Hawak Directorate (Hodeidah)',
  'Al-Dhihar Directorate (Ibb)',
  'Al-Mukalla Directorate (Hadhramaut)',
  'Dhamar Directorate',
];

export const SCHOOL_NAME_SUGGESTIONS_EN: string[] = [
  'Al-Shaima School',
  'Al-Shaheed Al-Samawi School',
  'Al-Shaheed Al-Zubairi School',
  'Arwa Girls School',
  'Gamal Abdel Nasser School',
  'Kuwait Secondary School',
  'Khawla bint Al-Azwar School',
  'Bilqis Basic School',
  'Asma bint Abi Bakr School',
  'Rabi\'a Al-Adawiya School',
  'Omar bin Abdulaziz School',
  '26 September School',
  'Al-Nahda Model School',
  'Uqba bin Nafi School',
  'Shuhada Al-Sabeen School',
  'Al-Kindi School',
  'Al-Qadisiyah School',
  'Dhat Al-Nitaqayn School',
  'Jabir bin Hayyan School',
  'Al-Fadl bin Al-Abbas School',
  'Usama bin Zayd School',
  'Ammar bin Yasir School',
  'Maymunah Girls School',
  'Al-Wahdah Al-Yamaniyah School',
  'Salah Al-Din School',
  'Ibn Khaldun School',
  'Al-Shaab School',
  'Al-Ma\'mun School',
  'Jamal Jamil School',
  'Al-Tahrir School',
  'Al-Mithaq School',
  'Himyar School',
];

export const GRADE_OPTIONS_EN: string[] = [
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  '1st Secondary',
  '2nd Secondary (Science)',
  '2nd Secondary (Arts)',
  '3rd Secondary (Science)',
  '3rd Secondary (Arts)',
];

export const EXAM_TITLE_OPTIONS_EN: string[] = [
  'First Term Final Exam',
  'First Term Mid-Term Exam',
  'First Monthly Exam',
  'Second Term Final Exam',
  'Second Term Mid-Term Exam',
  'Comprehensive Mock Exam',
];

export const MODEL_OPTIONS_EN: string[] = ['( A )', '( B )', '( 1 )', '( 2 )'];

export const ACADEMIC_YEAR_OPTIONS_EN: string[] = [
  'Academic Year 2026 - 2027',
  '1448H - 2027',
  'Academic Year 1448H',
];

export const HEADER_AR_TO_EN: {
  country: Record<string, string>;
  ministry: Record<string, string>;
  directorate: Record<string, string>;
  schoolName: Record<string, string>;
  grade: Record<string, string>;
  examTitle: Record<string, string>;
  modelLabel: Record<string, string>;
  academicYear: Record<string, string>;
} = {
  country: {
    'الجمهورية اليمنية': 'Republic of Yemen',
  },
  ministry: {
    'وزارة التربية والتعليم': 'Ministry of Education',
  },
  directorate: {
    'مديرية صنعاء القديمة': 'Old Sana\'a Directorate',
    'مديرية التحرير': 'Al-Tahrir Directorate',
    'مديرية السبعين': 'Al-Sabeen Directorate',
    'مديرية معين': 'Ma\'een Directorate',
    'مديرية الوحدة': 'Al-Wahdah Directorate',
    'مديرية آزال': 'Azal Directorate',
    'مديرية شعوب': 'Shu\'aub Directorate',
    'مديرية الثورة': 'Al-Thawrah Directorate',
    'مديرية صيرة (عدن)': 'Crater Directorate (Aden)',
    'مديرية القاهرة (تعز)': 'Al-Qahirah Directorate (Taiz)',
    'مديرية المظفر (تعز)': 'Al-Mudhaffar Directorate (Taiz)',
    'مديرية الحوك (الحديدة)': 'Al-Hawak Directorate (Hodeidah)',
    'مديرية الظهار (إب)': 'Al-Dhihar Directorate (Ibb)',
    'مديرية المكلا (حضرموت)': 'Al-Mukalla Directorate (Hadhramaut)',
    'مديرية ذمار': 'Dhamar Directorate',
  },
  schoolName: {
    'مدرسة الشيماء': 'Al-Shaima School',
    'مدرسة الشهيد السماوي': 'Al-Shaheed Al-Samawi School',
    'مدرسة الشهيد الزبيري': 'Al-Shaheed Al-Zubairi School',
    'مدرسة أروى للبنات': 'Arwa Girls School',
    'مدرسة جمال عبد الناصر': 'Gamal Abdel Nasser School',
    'ثانوية الكويت': 'Kuwait Secondary School',
    'مدرسة خولة بنت الأزور': 'Khawla bint Al-Azwar School',
    'مدرسة بلقيس الأساسية': 'Bilqis Basic School',
    'مدرسة أسماء بنت أبي بكر': 'Asma bint Abi Bakr School',
    'مدرسة رابعة العدوية': 'Rabi\'a Al-Adawiya School',
    'مدرسة عمر بن عبد العزيز': 'Omar bin Abdulaziz School',
    'مدرسة 26 سبتمبر': '26 September School',
    'مدرسة النهضة النموذجية': 'Al-Nahda Model School',
    'مدرسة عقبة بن نافع': 'Uqba bin Nafi School',
    'مدرسة شهداء السبعين': 'Shuhada Al-Sabeen School',
    'مدرسة الكندي': 'Al-Kindi School',
    'مدرسة القادسية': 'Al-Qadisiyah School',
    'مدرسة ذات النطاقين': 'Dhat Al-Nitaqayn School',
    'مدرسة جابر بن حيان': 'Jabir bin Hayyan School',
    'مدرسة الفضل بن العباس': 'Al-Fadl bin Al-Abbas School',
    'مدرسة أسامة بن زيد': 'Usama bin Zayd School',
    'مدرسة عمار بن ياسر': 'Ammar bin Yasir School',
    'مدرسة ميمونة للبنات': 'Maymunah Girls School',
    'مدرسة الوحدة اليمنية': 'Al-Wahdah Al-Yamaniyah School',
    'مدرسة صلاح الدين': 'Salah Al-Din School',
    'مدرسة ابن خلدون': 'Ibn Khaldun School',
    'مدرسة الشعب': 'Al-Shaab School',
    'مدرسة المأمون': 'Al-Ma\'mun School',
    'مدرسة جمال جميل': 'Jamal Jamil School',
    'مدرسة التحرير': 'Al-Tahrir School',
    'مدرسة الميثاق': 'Al-Mithaq School',
    'مدرسة حمير': 'Himyar School',
  },
  grade: {
    'الأول': 'Grade 1',
    'الاول': 'Grade 1',
    'الثاني': 'Grade 2',
    'الثالث': 'Grade 3',
    'الرابع': 'Grade 4',
    'الخامس': 'Grade 5',
    'السادس': 'Grade 6',
    'السابع': 'Grade 7',
    'الثامن': 'Grade 8',
    'التاسع': 'Grade 9',
    'الأول الثانوي': '1st Secondary',
    'الثاني الثانوي': '2nd Secondary',
    'الثاني ثانوي علمي': '2nd Secondary (Science)',
    'الثاني ثانوي أدبي': '2nd Secondary (Arts)',
    'الثاني ثانوي ادبي': '2nd Secondary (Arts)',
    'الثالث الثانوي': '3rd Secondary',
    'الثالث ثانوي علمي': '3rd Secondary (Science)',
    'الثالث ثانوي أدبي': '3rd Secondary (Arts)',
    'الثالث ثانوي ادبي': '3rd Secondary (Arts)',
  },
  examTitle: {
    'اختبار نهاية الفصل الدراسي الأول': 'First Term Final Exam',
    'اختبار نصف الفصل الدراسي الأول': 'First Term Mid-Term Exam',
    'اختبار شهر جمادى الأولى': 'Monthly Exam',
    'اختبار شهر ربيع الأول': 'Monthly Exam',
    'اختبار الشهر الأول': 'First Monthly Exam',
    'اختبار نهاية الفصل الدراسي الثاني': 'Second Term Final Exam',
    'اختبار تجريبي شامل': 'Comprehensive Mock Exam',
  },
  modelLabel: {
    '( ١ )': '( 1 )',
    '( ٢ )': '( 2 )',
    '( أ )': '( A )',
    '( ب )': '( B )',
  },
  academicYear: {
    'م2027 - العام الدراسي ١٤٤٨هـ': 'Academic Year 2026 - 2027',
    '١٤٤٨هـ': '1448H - 2027',
    '١٤٤٧هـ - ٢٠٢٦م': 'Academic Year 2025 - 2026',
    '١٤٤٨هـ - ٢٠٢٧م': 'Academic Year 2026 - 2027',
    '١٤٤٩هـ - ٢٠٢٨م': 'Academic Year 2027 - 2028',
    '١٤٥٠هـ - ٢٠٢٩م': 'Academic Year 2028 - 2029',
    '١٤٥١هـ - ٢٠٣٠م': 'Academic Year 2029 - 2030',
    '١٤٥٢هـ - ٢٠٣١م': 'Academic Year 2030 - 2031',
  },
};

/**
 * Curriculum structure extracted accurately from:
 * كتاب التربية الوطنية للصف التاسع من مرحلة التعليم الأساسي
 */
export const CIVIC_ED_CURRICULUM: CurriculumUnit[] = [
  {
    id: 'unit_1',
    title: 'الوحدة الأولى: الشباب والعادات غير الصحية',
    semester: 'الفصل الدراسي الأول',
    lessons: [
      {
        id: 'u1_l1',
        title: 'الدرس الأول: مرحلة الشباب',
        pageNumber: 7,
        keyTopics: [
          'مفهوم مرحلة الشباب (النضج البدني والنفسي والعقلي)',
          'أهمية الشباب في النهضة والتغيير والتنمية والدفاع عن الوطن',
          'خصائص الشباب: العطاء، الطموح، تحمل المسؤولية، النضج العاطفي، الاندفاع',
        ],
      },
      {
        id: 'u1_l2',
        title: 'الدرس الثاني: عقل الإنسان وجسمه',
        pageNumber: 11,
        keyTopics: [
          'مفهوم العقل ومناط التكليف الرباني',
          'أهمية العقل للإنسان وحفظ الضروريات الخمس',
          'المخاطر على العقل والجسم: الخمر، المخدرات، التدخين، الغازات السامة، الأطعمة الملوثة، الإشعاعات',
        ],
      },
      {
        id: 'u1_l3',
        title: 'الدرس الثالث: العادات غير الصحية وطرق معالجتها',
        pageNumber: 15,
        keyTopics: [
          'أضرار التدخين (أمراض القلب، اللثة، التدخين السلبي، الإدمان)',
          'أضرار تعاطي الشمة وتشوه الأسنان والأورام',
          'أضرار مضغ القات (التفكك الأسري، استنزاف المياه الجوفية، المبيدات)',
          'طرق معالجة العادات غير الصحية والتثقيف الصحي',
        ],
      },
    ],
  },
  {
    id: 'unit_2',
    title: 'الوحدة الثانية: الظواهر الاجتماعية والأسرة اليمنية',
    semester: 'الفصل الدراسي الأول',
    lessons: [
      {
        id: 'u2_l1',
        title: 'الدرس الأول: عمل الأطفال',
        pageNumber: 22,
        keyTopics: [
          'تعريف عمل الأطفال فوق قدراتهم وقبل سن العمل القانوني',
          'الأسباب: الفقر، تفكك الأسرة، استغلال التجار، ضعف الوعي',
          'الآثار السلبية ووسائل الوقاية وجهود الدولة وقانون حقوق الطفل',
        ],
      },
      {
        id: 'u2_l2',
        title: 'الدرس الثاني: اغتراب رب الأسرة',
        pageNumber: 25,
        keyTopics: [
          'معنى الاغتراب وأسبابه السياسية والاقتصادية والاجتماعية',
          'الآثار الإيجابية والسلبية على الأسرة والمجتمع',
          'الحلول المقترحة ومراكز الأسر المنتجة',
        ],
      },
      {
        id: 'u2_l3',
        title: 'الدرس الثالث: المغالاة في المهور',
        pageNumber: 29,
        keyTopics: [
          'مفهوم المهر وأسباب المغالاة في المهور',
          'الآثار السلبية: الاغتراب، العزوف عن الزواج، التفكك الأسري',
          'دور الإسلام في تيسير الزواج ووثيقة تيسير المهور',
        ],
      },
    ],
  },
  {
    id: 'unit_3',
    title: 'الوحدة الثالثة: التكامل العربي الإسلامي وأهميته ومجالاته',
    semester: 'الفصل الدراسي الثاني',
    lessons: [
      {
        id: 'u3_l1',
        title: 'الدرس الأول: التكامل العربي الإسلامي',
        pageNumber: 35,
        keyTopics: [
          'معنى التكامل العربي الإسلامي وتنوع الثروات',
          'عوامل التكامل: الثقافية (القرآن، اللغة العربية، التراث العلمي)، التاريخية، الاجتماعية، الطبيعية',
          'أهمية التكامل العربي الإسلامي في مواجهة الأطماع',
        ],
      },
      {
        id: 'u3_l2',
        title: 'الدرس الثاني: التكامل الاقتصادي العربي الإسلامي',
        pageNumber: 39,
        keyTopics: [
          'مفهوم التكامل الاقتصادي وتبادل الموارد',
          'أهميته: الاكتفاء الذاتي، الرفاه الاقتصادي، التخلص من التبعية',
          'خطوات تحقيقه وإزالة الحواجز الجمركية',
        ],
      },
      {
        id: 'u3_l3',
        title: 'الدرس الثالث: التكامل الثقافي والتربوي العربي الإسلامي',
        pageNumber: 41,
        keyTopics: [
          'مفهوم الثقافة والتربية والتكامل الثقافي التربوي',
          'إفشال الغزو الفكري وتعزيز الهوية الإيمانية',
          'تبادل المناهج والخبرات التربوية والاهتمام باللغة العربية',
        ],
      },
      {
        id: 'u3_l4',
        title: 'الدرس الرابع: التكامل السياسي والعسكري العربي الإسلامي',
        pageNumber: 44,
        keyTopics: [
          'مفهوم التكامل السياسي والتكامل العسكري الإسلامي',
          'أهمية المضائق والممرات المائية (باب المندب، السويس، هرمز)',
          'وسائل تحقيق التكامل العسكري وحماية الأمة',
        ],
      },
    ],
  },
  {
    id: 'unit_4',
    title: 'الوحدة الرابعة: المشاركة المجتمعية',
    semester: 'الفصل الدراسي الثاني',
    lessons: [
      {
        id: 'u4_l1',
        title: 'الدرس الأول: مشاركة الفرد في الحياة المجتمعية',
        pageNumber: 50,
        keyTopics: [
          'مفهوم المشاركة المجتمعية وجوانبها (العمل الطوعي، احترام الآخرين)',
          'أهمية الالتزام بقيم المشاركة وأساليب تعزيزها في المدرسة',
        ],
      },
      {
        id: 'u4_l2',
        title: 'الدرس الثاني: الآداب العامة',
        pageNumber: 53,
        keyTopics: [
          'مفهوم الآداب العامة وأهميتها',
          'الآداب العامة في التعامل مع الآخرين وآداب الطريق',
          'آداب التعامل مع القوانين والنظام المجتمعي',
        ],
      },
      {
        id: 'u4_l3',
        title: 'الدرس الثالث: الحفاظ على الملكية العامة والخاصة',
        pageNumber: 57,
        keyTopics: [
          'الفرق بين الملكية العامة والملكية الخاصة',
          'أنواع الممتلكات العامة وواجبات التعامل معها',
          'أهمية الحفاظ على الملكية العامة والخاصة والآثار',
        ],
      },
      {
        id: 'u4_l4',
        title: 'الدرس الرابع: مكافحة الرشوة والغش والاحتكار',
        pageNumber: 60,
        keyTopics: [
          'مفهوم الرشوة والغش والاحتكار وحكمها الشرعي والقانوني',
          'آثار الغش في الاختبارات على التلميذ والمجتمع',
          'وسائل وفوائد مكافحة الرشوة والغش والاحتكار',
        ],
      },
    ],
  },
];

export const DEFAULT_STARTER_EXAM: ExamDocument = {
  id: 'exam_starter_civic_9',
  title: 'اختبار نهاية الفصل الدراسي الأول — التربية الوطنية (الصف التاسع)',
  updatedAt: '2026-11-26T10:00:00.000Z',
  header: {
    country: 'الجمهورية اليمنية',
    ministry: 'وزارة التربية والتعليم',
    directorate: 'مديرية صنعاء القديمة',
    schoolName: 'مدرسة الشيماء',
    examTitle: 'اختبار نهاية الفصل الدراسي الأول',
    subject: 'التربية الوطنية',
    grade: 'التاسع',
    sectionLabel: '(     )',
    modelLabel: '( ١ )',
    academicYear: '١٤٤٨هـ - ٢٠٢٧م',
    studentGender: 'female',
    numeralSystem: 'arabic_indic',
    instructionText: 'أجيبي عن جميع الأسئلة التالية',
    showEmblem: true,
  },
  questions: [
    {
      id: 'q_starter_1',
      type: 'fill_blank',
      promptTitle: 'أكملي الفراغات التالية :-',
      marks: 6,
      items: [
        {
          id: 'i_1_1',
          text: 'مرحلة الشباب هي مرحلة عمرية يتصف فيها الإنسان بالنضج ...................... و ...................... والعقلي.',
          answerText: 'البدني ، النفسي',
        },
        {
          id: 'i_1_2',
          text: 'يطلق ...................... على الإدراك للأشياء والتمييز بينها والاستفادة منها.',
          answerText: 'العقل',
        },
        {
          id: 'i_1_3',
          text: 'المهر هو مبلغ ...................... أو عيني يُقدَّم من الرجل للمرأة بسبب عقد الزوجية.',
          answerText: 'مالي',
        },
      ],
    },
    {
      id: 'q_starter_2',
      type: 'true_false',
      promptTitle: 'ضعي إشارة ( ✓ ) أو ( × ) فيما يأتي :-',
      marks: 8,
      items: [
        {
          id: 'i_2_1',
          text: 'يتميز عطاء الشباب بأنه مستمر لوجود الطاقة الكامنة التي لا تنضب.',
          isTrue: true,
        },
        {
          id: 'i_2_2',
          text: 'الفقر هو عجز الأهل عن الإنفاق على أولادهم.',
          isTrue: true,
        },
        {
          id: 'i_2_3',
          text: 'التدخين السلبي لا يُعرِّض الشخص المجاور للمدخن للأضرار الصحية.',
          isTrue: false,
        },
        {
          id: 'i_2_4',
          text: 'يجب إغلاق المؤسسات التي تشغّل الأطفال فوق قدراتهم وتستغلهم.',
          isTrue: true,
        },
      ],
    },
    {
      id: 'q_starter_3',
      type: 'mcq',
      promptTitle: 'اختاري الإجابة الصحيحة من بين الأقواس :-',
      marks: 6,
      items: [
        {
          id: 'i_3_1',
          text: 'من خصائص مرحلة الشباب التي تتطلب الضبط بالتحلي بالفضائل',
          choices: ['الاندفاع', 'الشيخوخة', 'الانعزال'],
          correctChoiceIndex: 0,
        },
        {
          id: 'i_3_2',
          text: 'من المخاطر التي تؤدي إلى إتلاف الجهاز الهضمي',
          choices: ['الإشعاع الذري', 'الأطعمة السامة', 'الغازات الطيارة'],
          correctChoiceIndex: 1,
        },
        {
          id: 'i_3_3',
          text: 'سفر رب الأسرة من وطنه إلى بلد آخر بغرض تحسين دخل الأسرة يسمى',
          choices: ['المشاركة المجتمعية', 'التكامل', 'الاغتراب'],
          correctChoiceIndex: 2,
        },
      ],
    },
    {
      id: 'q_starter_4',
      type: 'matching',
      promptTitle: 'صلي عبارات المجموعة ( أ ) بما يناسبها من المجموعة ( ب ) فيما يأتي :-',
      marks: 6,
      columnATitle: '( أ )',
      columnBTitle: '( ب )',
      items: [],
      matchingPairs: [
        {
          id: 'mp_1',
          columnA: 'من معالجات المغالاة في المهور',
          columnB: 'إعداد وثيقة تيسير الزواج على نطاق القرية أو المديرية',
        },
        {
          id: 'mp_2',
          columnA: 'من الآثار السلبية لعمل الأطفال',
          columnB: 'انتشار الأمية والإصابة بالأمراض المختلفة',
        },
        {
          id: 'mp_3',
          columnA: 'من إيجابيات ظاهرة الاغتراب',
          columnB: 'تحسين الوضع المعيشي للأسرة ونقل الخبرات',
        },
      ],
    },
    {
      id: 'q_starter_5',
      type: 'essay',
      promptTitle: 'أجيبي عن الأسئلة الآتية :-',
      marks: 4,
      items: [
        {
          id: 'i_5_1',
          text: 'عددي ثلاثة من أضرار مضغ القات على الأسرة والمجتمع.',
          answerText: 'التقتير على الأسرة، ضياع الأوقات، التفكك الأسري، استنزاف المياه الجوفية.',
          answerLines: 2,
        },
        {
          id: 'i_5_2',
          text: 'وضحي دور الشباب في رقي المجتمع.',
          answerText: 'أداة التغيير والتحرر، العنصر الأساس في التنمية، القوة العسكرية للدفاع عن الوطن.',
          answerLines: 2,
        },
      ],
    },
  ],
};

export function createBlankExam(
  preset?: Partial<ExamDocument['header']>
): ExamDocument {
  const now = new Date().toISOString();
  const gender = preset?.studentGender ?? 'male';
  const subject = preset?.subject ?? 'التربية الوطنية';
  const lang: 'ar' | 'en' =
    preset?.language === 'en' || preset?.language === 'ar'
      ? preset.language
      : subject.trim().toLowerCase() === 'english' ||
          subject.includes('الإنجليزية') ||
          subject.includes('الانجليزية')
        ? 'en'
        : 'ar';
  const isEn = lang === 'en';
  const defaultInstruction = isEn
    ? 'Answer all the following questions'
    : gender === 'female'
      ? 'أجيبي عن جميع الأسئلة التالية'
      : 'أجب عن جميع الأسئلة التالية';

  return {
    id: `exam_${Date.now().toString(36)}`,
    title: 'اختبار جديد',
    updatedAt: now,
    header: {
      country:
        preset?.country ??
        (isEn ? 'Republic of Yemen' : 'الجمهورية اليمنية'),
      ministry:
        preset?.ministry ??
        (isEn ? 'Ministry of Education' : 'وزارة التربية والتعليم'),
      directorate:
        preset?.directorate ??
        (isEn ? "Old Sana'a Directorate" : 'مديرية صنعاء القديمة'),
      schoolName:
        preset?.schoolName ??
        (isEn ? 'Al-Shaheed Al-Zubairi School' : 'مدرسة الشهيد الزبيري'),
      examTitle:
        preset?.examTitle ??
        (isEn ? 'First Monthly Exam' : 'اختبار الشهر الأول'),
      subject,
      grade: preset?.grade ?? (isEn ? 'Grade 9' : 'التاسع'),
      sectionLabel: preset?.sectionLabel ?? '(     )',
      modelLabel: preset?.modelLabel ?? (isEn ? '( A )' : '( ١ )'),
      academicYear:
        preset?.academicYear ??
        (isEn ? 'Academic Year 2026 - 2027' : '١٤٤٨هـ - ٢٠٢٧م'),
      studentGender: gender,
      numeralSystem:
        preset?.numeralSystem ?? (isEn ? 'western' : 'arabic_indic'),
      language: preset?.language ?? lang,
      instructionText: preset?.instructionText ?? defaultInstruction,
      showEmblem: preset?.showEmblem ?? true,
      emblemUrl: preset?.emblemUrl,
      emblemAspectRatio: preset?.emblemAspectRatio,
    },
    questions: [],
  };
}
