import type { MathSymbolItem } from './mathFormatting';

export interface TajweedSymbolGroup {
  title: string;
  subtitle?: string;
  symbols: MathSymbolItem[];
}

export const QUICK_TAJWEED_SYMBOLS: MathSymbolItem[] = [
  { id: 'tq-sila', display: 'ۖ', insert: ' ۖ ', label: 'صلى (الوصل أولى)' },
  { id: 'tq-qala', display: 'ۗ', insert: ' ۗ ', label: 'قلى (الوقف أولى)' },
  { id: 'tq-lazim', display: 'ۘ', insert: ' ۘ ', label: 'مـ (الوقف اللازم)' },
  { id: 'tq-la', display: 'ۙ', insert: ' ۙ ', label: 'لا (الوقف الممنوع)' },
  { id: 'tq-jeem', display: 'ۚ', insert: ' ۚ ', label: 'ج (الوقف الجائز)' },
  { id: 'tq-muanaqa', display: 'ۛ', insert: ' ۛ ', label: 'تعانق الوقف' },
  { id: 'tq-sakta', display: 'سۜ', insert: '\u06DC', label: 'السكتة اللطيفة (س)' },
  { id: 'tq-sajda', display: '۩', insert: ' ۩ ', label: 'علامة السجدة' },
  { id: 'tq-hizb', display: '۞', insert: '۞ ', label: 'علامة الحزب والربع' },
  { id: 'tq-khanjari', display: 'لٰ', insert: '\u0670', label: 'ألف خنجرية' },
  { id: 'tq-madd', display: 'آ', insert: '\u0653', label: 'علامة المدّ' },
  { id: 'tq-sukoon-q', display: 'نۡ', insert: '\u06E1', label: 'رأس الخاء (سكون المصحف)' },
  { id: 'tq-iqlab-top', display: 'نۢ', insert: '\u06E2', label: 'ميم الإقلاب العلوية' },
  { id: 'tq-zero-round', display: 'ا۟', insert: '\u06DF', label: 'الصفر المستدير' },
];

export const TAJWEED_SYMBOL_GROUPS: TajweedSymbolGroup[] = [
  {
    title: 'علامات الوقف والضبط في المصحف',
    symbols: [
      { id: 'tw-sila', display: 'ۖ', insert: ' ۖ ', label: 'صلى (الوصل أولى)' },
      { id: 'tw-qala', display: 'ۗ', insert: ' ۗ ', label: 'قلى (الوقف أولى)' },
      { id: 'tw-lazim', display: 'ۘ', insert: ' ۘ ', label: 'مـ (الوقف اللازم)' },
      { id: 'tw-la', display: 'ۙ', insert: ' ۙ ', label: 'لا (الوقف الممنوع)' },
      { id: 'tw-jeem', display: 'ۚ', insert: ' ۚ ', label: 'ج (الوقف الجائز)' },
      { id: 'tw-muanaqa', display: 'ۛ', insert: ' ۛ ', label: 'تعانق الوقف' },
      { id: 'tw-sakta', display: 'سۜ', insert: '\u06DC', label: 'السكتة اللطيفة (س)' },
      { id: 'tw-sajda', display: '۩', insert: ' ۩ ', label: 'علامة السجدة' },
      { id: 'tw-hizb', display: '۞', insert: '۞ ', label: 'ربع الحزب' },
      { id: 'tw-ayah', display: '۝', insert: '۝', label: 'فاصلة الآية' },
      {
        id: 'tw-parens',
        display: '﴿ ﴾',
        insert: '﴿  ﴾',
        label: 'قوسا الآية الكريمة',
        wrapSelected: ['﴿ ', ' ﴾'],
        cursorOffset: 2,
      },
    ],
  },
  {
    title: 'علامات المدّ والإقلاب والسكون والصلة (تُدرج بعد الحرف)',
    symbols: [
      { id: 'tm-khanjari', display: 'لٰ', insert: '\u0670', label: 'ألف خنجرية (مد طبيعي)' },
      { id: 'tm-madd', display: 'آ', insert: '\u0653', label: 'علامة المدّ (فرعي/لازم)' },
      { id: 'tm-madd-long', display: 'ـۤ', insert: '\u06E4', label: 'مدة طويلة علوية' },
      { id: 'tm-sukoon-q', display: 'نۡ', insert: '\u06E1', label: 'رأس الخاء (الإظهار والسكون)' },
      { id: 'tm-iqlab-top', display: 'نۢ', insert: '\u06E2', label: 'ميم الإقلاب العلوية' },
      { id: 'tm-iqlab-bot', display: 'نۭ', insert: '\u06ED', label: 'ميم الإقلاب السفلية' },
      { id: 'tm-zero-round', display: 'ا۟', insert: '\u06DF', label: 'الصفر المستدير (لا يُنطق)' },
      { id: 'tm-zero-rect', display: 'ا۠', insert: '\u06E0', label: 'الصفر المستطيل (يثبت وقفاً)' },
      { id: 'tm-waw-small', display: 'هۥ', insert: '\u06E5', label: 'واو الصلة الصغرى' },
      { id: 'tm-yaa-small', display: 'هۦ', insert: '\u06E6', label: 'ياء الصلة الصغرى' },
      { id: 'tm-noon-small', display: 'نۨ', insert: '\u06E8', label: 'نون صغيرة' },
      { id: 'tm-hamza-wasl', display: 'ٱ', insert: '\u0671', label: 'همزة الوصل' },
    ],
  },
  {
    title: 'الحركات والتنوين والشدة (تُدرج بعد الحرف)',
    symbols: [
      { id: 'th-fatha', display: 'بَ', insert: '\u064E', label: 'فتحة' },
      { id: 'th-kasra', display: 'بِ', insert: '\u0650', label: 'كسرة' },
      { id: 'th-damma', display: 'بُ', insert: '\u064F', label: 'ضمة' },
      { id: 'th-sukoon', display: 'بْ', insert: '\u0652', label: 'سكون' },
      { id: 'th-shadda', display: 'بّ', insert: '\u0651', label: 'شدة' },
      { id: 'th-tanween-f', display: 'بً', insert: '\u064B', label: 'تنوين فتح' },
      { id: 'th-tanween-k', display: 'بٍ', insert: '\u064D', label: 'تنوين كسر' },
      { id: 'th-tanween-d', display: 'بٌ', insert: '\u064C', label: 'تنوين ضم' },
      { id: 'th-tatweel', display: 'ـ', insert: '\u0640', label: 'تطويل (كشيدة)' },
    ],
  },
];

export interface RuqaaPresetPhrase {
  id: string;
  text: string;
  label: string;
  wrapAsRuqaa: boolean;
}

export const RUQAA_PRESET_PHRASES: RuqaaPresetPhrase[] = [
  {
    id: 'rq-basmala',
    text: 'بسم الله الرحمن الرحيم',
    label: 'البسملة',
    wrapAsRuqaa: true,
  },
  {
    id: 'rq-ilmi',
    text: 'ربّ زدني علماً',
    label: 'دعاء طلب العلم',
    wrapAsRuqaa: true,
  },
  {
    id: 'rq-noor',
    text: 'العلم نور والجهل ظلام',
    label: 'حكمة في العلم',
    wrapAsRuqaa: true,
  },
  {
    id: 'rq-jadda',
    text: 'من جدّ وجد ومن زرع حصد',
    label: 'حكمة في الاجتهاد',
    wrapAsRuqaa: true,
  },
  {
    id: 'rq-clean',
    text: 'النظافة من الإيمان',
    label: 'عبارة إملاء وخط',
    wrapAsRuqaa: true,
  },
  {
    id: 'rq-prompt',
    text: 'أعد كتابة العبارة الآتية بخط الرقعة مضبوطة بالشكل:',
    label: 'صيغة سؤال خط',
    wrapAsRuqaa: false,
  },
];
