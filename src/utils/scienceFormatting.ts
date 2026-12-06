import type { MathSymbolItem } from './mathFormatting';

export type ScienceCategoryId = 'chemistry' | 'physics' | 'biology';

export interface ScienceSymbolGroup {
  title: string;
  symbols: MathSymbolItem[];
}

export interface ScienceCategory {
  id: ScienceCategoryId;
  label: string;
  groups: ScienceSymbolGroup[];
}

const UNICODE_SUBSCRIPTS: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
};

const UNICODE_SUPERSCRIPTS: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
  i: 'ⁱ',
};

export function toSubscriptText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const allConvertible = [...trimmed].every((ch) => ch in UNICODE_SUBSCRIPTS);
  if (allConvertible) {
    return [...trimmed].map((ch) => UNICODE_SUBSCRIPTS[ch]).join('');
  }
  return `_{${trimmed}}`;
}

export function toSuperscriptText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const allConvertible = [...trimmed].every((ch) => ch in UNICODE_SUPERSCRIPTS);
  if (allConvertible) {
    return [...trimmed].map((ch) => UNICODE_SUPERSCRIPTS[ch]).join('');
  }
  return `^{${trimmed}}`;
}

export function formatScienceFormulaToken(
  base: string,
  subscript: string,
  superscript: string
): string {
  const b = base.trim();
  const sub = toSubscriptText(subscript);
  const sup = toSuperscriptText(superscript);
  return `${b}${sub}${sup}`;
}

export const QUICK_SCIENCE_SYMBOLS: MathSymbolItem[] = [
  { id: 'sq-arr-r', display: '→', insert: ' → ', label: 'سهم تفاعل' },
  { id: 'sq-arr-l', display: '←', insert: ' ← ', label: 'سهم عكسي' },
  { id: 'sq-eq', display: '⇌', insert: ' ⇌ ', label: 'اتزان كيميائي' },
  { id: 'sq-gas', display: '↑', insert: '↑', label: 'تصاعد غاز' },
  { id: 'sq-ppt', display: '↓', insert: '↓', label: 'تكوّن راسب' },
  { id: 'sq-delta', display: '∆', insert: '∆', label: 'حرارة / تغير' },
  { id: 'sq-degc', display: '°م', insert: '°م', label: 'درجة مئوية' },
  { id: 'sq-lambda', display: 'λ', insert: 'λ', label: 'الطول الموجي' },
  { id: 'sq-ohm', display: 'Ω', insert: 'Ω', label: 'أوم (المقاومة)' },
  { id: 'sq-male', display: '♂', insert: '♂', label: 'ذكر (وراثة)' },
  { id: 'sq-female', display: '♀', insert: '♀', label: 'أنثى (وراثة)' },
  { id: 'sq-h2o', display: 'H₂O', insert: 'H₂O', label: 'الماء' },
  { id: 'sq-co2', display: 'CO₂', insert: 'CO₂', label: 'ثاني أكسيد الكربون' },
  { id: 'sq-atp', display: 'ATP', insert: 'ATP', label: 'أدينوسين ثلاثي الفوسفات' },
];

export const SCIENCE_SYMBOL_CATEGORIES: ScienceCategory[] = [
  {
    id: 'chemistry',
    label: 'الكيمياء',
    groups: [
      {
        title: 'أسهم التفاعل وحالات المادة',
        symbols: [
          { id: 'ch-arr-r', display: '→', insert: ' → ', label: 'ينتج (تفاعل أمامي)' },
          { id: 'ch-arr-l', display: '←', insert: ' ← ', label: 'تفاعل عكسي' },
          { id: 'ch-rev', display: '⇌', insert: ' ⇌ ', label: 'تفاعل انعكاسي / اتزان' },
          { id: 'ch-gas', display: '↑', insert: '↑', label: 'تصاعد غاز' },
          { id: 'ch-ppt', display: '↓', insert: '↓', label: 'تكوّن راسب' },
          { id: 'ch-heat', display: '∆', insert: '∆', label: 'تسخين / حرارة' },
          { id: 'ch-cat', display: 'عامل حفاز', insert: ' (عامل حفاز) ', label: 'شرط عامل حفاز' },
          { id: 'ch-solid-ar', display: '(ص)', insert: '(ص)', label: 'حالة صلبة' },
          { id: 'ch-liq-ar', display: '(س)', insert: '(س)', label: 'حالة سائلة' },
          { id: 'ch-gas-ar', display: '(غ)', insert: '(غ)', label: 'حالة غازية' },
          { id: 'ch-aq-ar', display: '(مح)', insert: '(مح)', label: 'محلول مائي' },
          { id: 'ch-s', display: '(s)', insert: '(s)', label: 'صلب (s)' },
          { id: 'ch-l', display: '(l)', insert: '(l)', label: 'سائل (l)' },
          { id: 'ch-g', display: '(g)', insert: '(g)', label: 'غاز (g)' },
          { id: 'ch-aq', display: '(aq)', insert: '(aq)', label: 'محلول مائي (aq)' },
        ],
      },
      {
        title: 'الشحنات والأرقام السفلية والصيغ الشائعة',
        symbols: [
          { id: 'ch-sub2', display: '₂', insert: '₂', label: 'ذرتان (أسفل)' },
          { id: 'ch-sub3', display: '₃', insert: '₃', label: '٣ ذرات (أسفل)' },
          { id: 'ch-sub4', display: '₄', insert: '₄', label: '٤ ذرات (أسفل)' },
          { id: 'ch-p1', display: '⁺', insert: '⁺', label: 'شحنة موجبة (+1)' },
          { id: 'ch-m1', display: '⁻', insert: '⁻', label: 'شحنة سالبة (-1)' },
          { id: 'ch-p2', display: '²⁺', insert: '²⁺', label: 'ثنائي موجب (+2)' },
          { id: 'ch-m2', display: '²⁻', insert: '²⁻', label: 'ثنائي سالب (-2)' },
          { id: 'ch-p3', display: '³⁺', insert: '³⁺', label: 'ثلاثي موجب (+3)' },
          { id: 'ch-h2o', display: 'H₂O', insert: 'H₂O', label: 'الماء' },
          { id: 'ch-co2', display: 'CO₂', insert: 'CO₂', label: 'ثاني أكسيد الكربون' },
          { id: 'ch-o2', display: 'O₂', insert: 'O₂', label: 'غاز الأكسجين' },
          { id: 'ch-h2', display: 'H₂', insert: 'H₂', label: 'غاز الهيدروجين' },
          { id: 'ch-n2', display: 'N₂', insert: 'N₂', label: 'غاز النيتروجين' },
          { id: 'ch-nh3', display: 'NH₃', insert: 'NH₃', label: 'الأمونيا (النشادر)' },
          { id: 'ch-hcl', display: 'HCl', insert: 'HCl', label: 'حمض الهيدروكلوريك' },
          { id: 'ch-h2so4', display: 'H₂SO₄', insert: 'H₂SO₄', label: 'حمض الكبريتيك' },
          { id: 'ch-hno3', display: 'HNO₃', insert: 'HNO₃', label: 'حمض النيتريك' },
          { id: 'ch-naoh', display: 'NaOH', insert: 'NaOH', label: 'هيدروكسيد الصوديوم' },
          { id: 'ch-nacl', display: 'NaCl', insert: 'NaCl', label: 'كلوريد الصوديوم' },
          { id: 'ch-caco3', display: 'CaCO₃', insert: 'CaCO₃', label: 'كربونات الكالسيوم' },
          { id: 'ch-oh', display: 'OH⁻', insert: 'OH⁻', label: 'أيون الهيدروكسيل' },
          { id: 'ch-hplus', display: 'H⁺', insert: 'H⁺', label: 'أيون الهيدروجين' },
          { id: 'ch-so4', display: 'SO₄²⁻', insert: 'SO₄²⁻', label: 'أيون الكبريتات' },
          { id: 'ch-no3', display: 'NO₃⁻', insert: 'NO₃⁻', label: 'أيون النترات' },
          { id: 'ch-nh4', display: 'NH₄⁺', insert: 'NH₄⁺', label: 'أيون الأمونيوم' },
          { id: 'ch-ph', display: 'pH', insert: 'pH', label: 'الرقم الهيدروجيني' },
          { id: 'ch-dh', display: '∆H', insert: '∆H', label: 'المحتوى الحراري' },
        ],
      },
    ],
  },
  {
    id: 'physics',
    label: 'الفيزياء',
    groups: [
      {
        title: 'الكميات والرموز الفيزيائية',
        symbols: [
          { id: 'ph-f', display: 'ق', insert: 'ق', label: 'القوة' },
          { id: 'ph-m', display: 'ك', insert: 'ك', label: 'الكتلة' },
          { id: 'ph-v', display: 'ع', insert: 'ع', label: 'السرعة' },
          { id: 'ph-v0', display: 'ع₀', insert: 'ع₀', label: 'السرعة الابتدائية' },
          { id: 'ph-a', display: 'ت', insert: 'ت', label: 'التسارع / شدة التيار' },
          { id: 'ph-g', display: 'جـ', insert: 'جـ', label: 'تسارع الجاذبية' },
          { id: 'ph-d', display: 'ف', insert: 'ف', label: 'المسافة / الإزاحة' },
          { id: 'ph-t', display: 'ز', insert: 'ز', label: 'الزمن' },
          { id: 'ph-w', display: 'ش', insert: 'ش', label: 'الشغل / الشحنة' },
          { id: 'ph-e', display: 'ط', insert: 'ط', label: 'الطاقة' },
          { id: 'ph-ke', display: 'ط ح', insert: 'ط ح', label: 'الطاقة الحركية' },
          { id: 'ph-pe', display: 'ط و', insert: 'ط و', label: 'طاقة الوضع' },
          { id: 'ph-p', display: 'قد', insert: 'قد', label: 'القدرة' },
          { id: 'ph-pr', display: 'ض', insert: 'ض', label: 'الضغط' },
          { id: 'ph-dens', display: 'ث', insert: 'ث', label: 'الكثافة' },
          { id: 'ph-res', display: 'م', insert: 'م', label: 'المقاومة الكهربائية' },
          { id: 'ph-volt', display: 'ج', insert: 'ج', label: 'فرق الجهد' },
          { id: 'ph-freq', display: 'د', insert: 'د', label: 'التردد' },
          { id: 'ph-vec', display: '→', insert: '→', label: 'اتجاه / متجه' },
          { id: 'ph-prop', display: '∝', insert: '∝', label: 'يتناسب مع' },
        ],
      },
      {
        title: 'الحروف اليونانية ووحدات القياس',
        symbols: [
          { id: 'ph-lam', display: 'λ', insert: 'λ', label: 'الطول الموجي (لمدا)' },
          { id: 'ph-omg', display: 'ω', insert: 'ω', label: 'السرعة الزاوية (أوميجا)' },
          { id: 'ph-th', display: 'θ', insert: 'θ', label: 'الزاوية (ثيتا)' },
          { id: 'ph-phi', display: 'φ', insert: 'φ', label: 'الفيض المغناطيسي (فاي)' },
          { id: 'ph-rho', display: 'ρ', insert: 'ρ', label: 'الكثافة / المقاومة النوعية' },
          { id: 'ph-mu', display: 'μ', insert: 'μ', label: 'مايكرو / معامل الاحتكاك' },
          { id: 'ph-alp', display: 'α', insert: 'α', label: 'أشعة ألفا' },
          { id: 'ph-bet', display: 'β', insert: 'β', label: 'أشعة بيتا' },
          { id: 'ph-gam', display: 'γ', insert: 'γ', label: 'أشعة جاما' },
          { id: 'ph-ohm', display: 'Ω', insert: 'Ω', label: 'أوم (وحدة المقاومة)' },
          { id: 'ph-del', display: '∆', insert: '∆', label: 'مقدار التغير (دلتا)' },
          { id: 'ph-ms', display: 'م/ث', insert: 'م/ث', label: 'متر لكل ثانية' },
          { id: 'ph-ms2', display: 'م/ث²', insert: 'م/ث²', label: 'متر لكل ثانية مربعة' },
          { id: 'ph-kmh', display: 'كم/س', insert: 'كم/س', label: 'كيلومتر لكل ساعة' },
          { id: 'ph-kgm3', display: 'كجم/م³', insert: 'كجم/م³', label: 'كيلوجرام لكل متر مكعب' },
          { id: 'ph-n', display: 'نيوتن', insert: 'نيوتن', label: 'وحدة القوة' },
          { id: 'ph-j', display: 'جول', insert: 'جول', label: 'وحدة الطاقة والشغل' },
          { id: 'ph-wunit', display: 'واط', insert: 'واط', label: 'وحدة القدرة' },
          { id: 'ph-pa', display: 'باسكال', insert: 'باسكال', label: 'وحدة الضغط' },
          { id: 'ph-amp', display: 'أمبير', insert: 'أمبير', label: 'وحدة شدة التيار' },
          { id: 'ph-vunit', display: 'فولت', insert: 'فولت', label: 'وحدة فرق الجهد' },
          { id: 'ph-hz', display: 'هرتز', insert: 'هرتز', label: 'وحدة التردد' },
          { id: 'ph-c', display: '°م', insert: '°م', label: 'درجة سيلسيوس' },
          { id: 'ph-k', display: 'كلفن', insert: 'كلفن', label: 'درجة الحرارة المطلقة' },
        ],
      },
    ],
  },
  {
    id: 'biology',
    label: 'الأحياء',
    groups: [
      {
        title: 'رموز الوراثة والانقسام الخلوي',
        symbols: [
          { id: 'bi-male', display: '♂', insert: '♂', label: 'ذكر' },
          { id: 'bi-female', display: '♀', insert: '♀', label: 'أنثى' },
          { id: 'bi-cross', display: '×', insert: ' × ', label: 'تزاوج / تهجين' },
          { id: 'bi-p', display: 'P', insert: 'P', label: 'الآباء (الجيل الأبوي)' },
          { id: 'bi-g', display: 'G', insert: 'G', label: 'الأمشاج (الجاميتات)' },
          { id: 'bi-f1', display: 'F₁', insert: 'F₁', label: 'الجيل الأول' },
          { id: 'bi-f2', display: 'F₂', insert: 'F₂', label: 'الجيل الثاني' },
          { id: 'bi-n', display: 'ن (n)', insert: '1n', label: 'أحادي المجموعة الصبغية' },
          { id: 'bi-2n', display: '٢ن (2n)', insert: '2n', label: 'ثنائي المجموعة الصبغية' },
          { id: 'bi-xx', display: 'XX', insert: 'XX', label: 'التركيب الصبغي للأنثى' },
          { id: 'bi-xy', display: 'XY', insert: 'XY', label: 'التركيب الصبغي للذكر' },
          { id: 'bi-dom', display: 'AA', insert: 'AA', label: 'صفة سائدة نقية' },
          { id: 'bi-het', display: 'Aa', insert: 'Aa', label: 'صفة سائدة هجينة' },
          { id: 'bi-rec', display: 'aa', insert: 'aa', label: 'صفة متنحية' },
        ],
      },
      {
        title: 'المركبات والعمليات والقياسات الحيوية',
        symbols: [
          { id: 'bi-dna', display: 'DNA', insert: 'DNA', label: 'الحمض النووي الريبوزي منقوص الأكسجين' },
          { id: 'bi-rna', display: 'RNA', insert: 'RNA', label: 'الحمض النووي الريبوزي' },
          { id: 'bi-mrna', display: 'mRNA', insert: 'mRNA', label: 'الريبوزي الرسول' },
          { id: 'bi-trna', display: 'tRNA', insert: 'tRNA', label: 'الريبوزي الناقل' },
          { id: 'bi-atp', display: 'ATP', insert: 'ATP', label: 'أدينوسين ثلاثي الفوسفات' },
          { id: 'bi-adp', display: 'ADP', insert: 'ADP', label: 'أدينوسين ثنائي الفوسفات' },
          { id: 'bi-nadph', display: 'NADPH', insert: 'NADPH', label: 'مركب الطاقة الاختزالية' },
          { id: 'bi-gluc', display: 'C₆H₁₂O₆', insert: 'C₆H₁₂O₆', label: 'سكر الجلوكوز' },
          { id: 'bi-o2', display: 'O₂', insert: 'O₂', label: 'الأكسجين' },
          { id: 'bi-co2', display: 'CO₂', insert: 'CO₂', label: 'ثاني أكسيد الكربون' },
          { id: 'bi-h2o', display: 'H₂O', insert: 'H₂O', label: 'الماء' },
          { id: 'bi-arr', display: '→', insert: ' → ', label: 'مسار عملية حيوية / نسخ' },
          { id: 'bi-eq', display: '⇄', insert: ' ⇄ ', label: 'تفاعل حيوي عكوس' },
          { id: 'bi-ph', display: 'pH', insert: 'pH', label: 'الأس الهيدروجيني' },
          { id: 'bi-um', display: 'μm', insert: 'μm', label: 'مايكرومتر' },
          { id: 'bi-nm', display: 'nm', insert: 'nm', label: 'نانومتر' },
          { id: 'bi-temp', display: '°م', insert: '°م', label: 'درجة الحرارة' },
        ],
      },
    ],
  },
];
