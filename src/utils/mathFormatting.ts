import type { NumeralSystem } from '../types/exam';
import { formatNumber } from './examLogic';

export type MathToken =
  | { type: 'text'; value: string }
  | { type: 'fraction'; numerator: string; denominator: string }
  | { type: 'root'; radicand: string; index?: string }
  | { type: 'limit'; subscript: string }
  | { type: 'integral'; lower: string; upper: string }
  | { type: 'superscript'; value: string }
  | { type: 'subscript'; value: string }
  | { type: 'ruqaa'; value: string };

export interface MathSymbolItem {
  id: string;
  display: string;
  displayEn?: string;
  insert: string;
  insertEn?: string;
  label: string;
  labelEn?: string;
  wrapSelected?: [string, string];
  cursorOffset?: number;
}

export interface MathSymbolCategory {
  id:
    | 'basic'
    | 'powers_roots'
    | 'algebra_sets'
    | 'geometry_units'
    | 'calculus';
  label: string;
  labelEn: string;
  symbols: MathSymbolItem[];
}

export const QUICK_MATH_SYMBOLS: MathSymbolItem[] = [
  { id: 'q-plus', display: '+', insert: '+', label: 'جمع', labelEn: 'Plus' },
  { id: 'q-minus', display: '−', insert: '−', label: 'طرح', labelEn: 'Minus' },
  { id: 'q-mul', display: '×', insert: '×', label: 'ضرب', labelEn: 'Multiply' },
  { id: 'q-div', display: '÷', insert: '÷', label: 'قسمة', labelEn: 'Divide' },
  { id: 'q-eq', display: '=', insert: '=', label: 'يساوي', labelEn: 'Equals' },
  { id: 'q-neq', display: '≠', insert: '≠', label: 'لا يساوي', labelEn: 'Not equal' },
  { id: 'q-le', display: '≤', insert: '≤', label: 'أصغر أو يساوي', labelEn: 'Less or equal' },
  { id: 'q-ge', display: '≥', insert: '≥', label: 'أكبر أو يساوي', labelEn: 'Greater or equal' },
  { id: 'q-int', display: '∫', insert: '∫', label: 'تكامل', labelEn: 'Integral' },
  { id: 'q-pi', display: 'π', insert: 'π', label: 'باي (ط)', labelEn: 'Pi' },
];

export const MATH_SYMBOL_CATEGORIES: MathSymbolCategory[] = [
  {
    id: 'basic',
    label: 'الأساسية',
    labelEn: 'Basic',
    symbols: [
      { id: 'b-plus', display: '+', insert: '+', label: 'جمع', labelEn: 'Plus' },
      { id: 'b-minus', display: '−', insert: '−', label: 'طرح', labelEn: 'Minus' },
      { id: 'b-mul', display: '×', insert: '×', label: 'ضرب', labelEn: 'Multiply' },
      { id: 'b-div', display: '÷', insert: '÷', label: 'قسمة', labelEn: 'Divide' },
      { id: 'b-eq', display: '=', insert: '=', label: 'يساوي', labelEn: 'Equals' },
      { id: 'b-neq', display: '≠', insert: '≠', label: 'لا يساوي', labelEn: 'Not equal' },
      { id: 'b-approx', display: '≈', insert: '≈', label: 'يساوي تقريباً', labelEn: 'Approximately' },
      { id: 'b-lt', display: '<', insert: '<', label: 'أصغر من', labelEn: 'Less than' },
      { id: 'b-gt', display: '>', insert: '>', label: 'أكبر من', labelEn: 'Greater than' },
      { id: 'b-le', display: '≤', insert: '≤', label: 'أصغر أو يساوي', labelEn: 'Less or equal' },
      { id: 'b-ge', display: '≥', insert: '≥', label: 'أكبر أو يساوي', labelEn: 'Greater or equal' },
      { id: 'b-pm', display: '±', insert: '±', label: 'موجب أو سالب', labelEn: 'Plus/minus' },
      { id: 'b-pct', display: '٪', displayEn: '%', insert: '٪', insertEn: '%', label: 'نسبة مئوية', labelEn: 'Percent' },
      { id: 'b-deg', display: '°', insert: '°', label: 'درجة', labelEn: 'Degree' },
      {
        id: 'b-paren',
        display: '( )',
        insert: '()',
        label: 'قوسان',
        labelEn: 'Parentheses',
        wrapSelected: ['(', ')'],
        cursorOffset: 1,
      },
      {
        id: 'b-brack',
        display: '[ ]',
        insert: '[]',
        label: 'قوسان مربعان',
        labelEn: 'Brackets',
        wrapSelected: ['[', ']'],
        cursorOffset: 1,
      },
    ],
  },
  {
    id: 'powers_roots',
    label: 'الكسور والجذور والأسس',
    labelEn: 'Fractions, Roots & Powers',
    symbols: [],
  },
  {
    id: 'calculus',
    label: 'التفاضل والتكامل',
    labelEn: 'Calculus',
    symbols: [
      {
        id: 'c-fx',
        display: 'د(س)',
        displayEn: 'f(x)',
        insert: 'د(س)',
        insertEn: 'f(x)',
        label: 'دالة في س',
        labelEn: 'Function f(x)',
      },
      {
        id: 'c-fpx',
        display: "د'(س)",
        displayEn: "f'(x)",
        insert: "د'(س)",
        insertEn: "f'(x)",
        label: 'المشتقة الأولى للدالة',
        labelEn: "First derivative f'(x)",
      },
      {
        id: 'c-fppx',
        display: "د''(س)",
        displayEn: "f''(x)",
        insert: "د''(س)",
        insertEn: "f''(x)",
        label: 'المشتقة الثانية للدالة',
        labelEn: "Second derivative f''(x)",
      },
      {
        id: 'c-yp',
        display: "ص'",
        displayEn: "y'",
        insert: "ص'",
        insertEn: "y'",
        label: 'المشتقة الأولى صَ',
        labelEn: "y'",
      },
      {
        id: 'c-ypp',
        display: "ص''",
        displayEn: "y''",
        insert: "ص''",
        insertEn: "y''",
        label: 'المشتقة الثانية صً',
        labelEn: "y''",
      },
      {
        id: 'c-dydx',
        display: 'دص/دس',
        displayEn: 'dy/dx',
        insert: '⟦دص/دس⟧',
        insertEn: '⟦dy/dx⟧',
        label: 'المشتقة دص على دس',
        labelEn: 'dy/dx',
      },
      {
        id: 'c-d2ydx2',
        display: 'د²ص/دس²',
        displayEn: 'd²y/dx²',
        insert: '⟦د²ص/دس²⟧',
        insertEn: '⟦d²y/dx²⟧',
        label: 'المشتقة الثانية د²ص على دس²',
        labelEn: 'd²y/dx²',
      },
      {
        id: 'c-ddx',
        display: 'د/دس',
        displayEn: 'd/dx',
        insert: '⟦د/دس⟧',
        insertEn: '⟦d/dx⟧',
        label: 'مؤثر الاشتقاق بالنسبة لـ س',
        labelEn: 'Differential operator d/dx',
      },
      {
        id: 'c-int',
        display: '∫',
        insert: '∫ ',
        label: 'تكامل غير محدود',
        labelEn: 'Indefinite integral',
      },
      {
        id: 'c-dx',
        display: 'دس',
        displayEn: 'dx',
        insert: ' دس',
        insertEn: ' dx',
        label: 'تفاضل المتغير س (دس)',
        labelEn: 'Differential dx',
      },
      {
        id: 'c-oint',
        display: '∮',
        insert: '∮ ',
        label: 'تكامل مغلق',
        labelEn: 'Contour integral',
      },
      {
        id: 'c-lim',
        display: 'نها',
        displayEn: 'lim',
        insert: 'نها ',
        insertEn: 'lim ',
        label: 'نهاية الدالة',
        labelEn: 'Limit',
      },
      {
        id: 'c-to',
        display: '←',
        displayEn: '→',
        insert: ' ← ',
        insertEn: ' → ',
        label: 'تؤول إلى',
        labelEn: 'Approaches',
      },
      {
        id: 'c-inf',
        display: '∞',
        insert: '∞',
        label: 'ما لا نهاية',
        labelEn: 'Infinity',
      },
      {
        id: 'c-pinf',
        display: '+∞',
        insert: '+∞',
        label: 'موجب ما لا نهاية',
        labelEn: '+Infinity',
      },
      {
        id: 'c-ninf',
        display: '−∞',
        insert: '−∞',
        label: 'سالب ما لا نهاية',
        labelEn: '-Infinity',
      },
      {
        id: 'c-partial',
        display: '∂',
        insert: '∂',
        label: 'مشتقة جزئية',
        labelEn: 'Partial derivative',
      },
      {
        id: 'c-deltax',
        display: '∆س',
        displayEn: 'Δx',
        insert: '∆س',
        insertEn: 'Δx',
        label: 'التغير في س',
        labelEn: 'Delta x',
      },
      {
        id: 'c-deltay',
        display: '∆ص',
        displayEn: 'Δy',
        insert: '∆ص',
        insertEn: 'Δy',
        label: 'التغير في ص',
        labelEn: 'Delta y',
      },
      {
        id: 'c-e',
        display: 'هـ',
        displayEn: 'e',
        insert: 'هـ',
        insertEn: 'e',
        label: 'العدد النيبيري (هـ)',
        labelEn: "Euler's number e",
      },
      {
        id: 'c-ln',
        display: 'لو',
        displayEn: 'ln',
        insert: 'لو ',
        insertEn: 'ln ',
        label: 'اللوغاريتم الطبيعي',
        labelEn: 'Natural logarithm',
      },
      {
        id: 'c-sin',
        display: 'جا',
        displayEn: 'sin',
        insert: 'جا ',
        insertEn: 'sin ',
        label: 'جيب الزاوية (جا)',
        labelEn: 'Sine',
      },
      {
        id: 'c-cos',
        display: 'جتا',
        displayEn: 'cos',
        insert: 'جتا ',
        insertEn: 'cos ',
        label: 'جيب التمام (جتا)',
        labelEn: 'Cosine',
      },
      {
        id: 'c-tan',
        display: 'ظا',
        displayEn: 'tan',
        insert: 'ظا ',
        insertEn: 'tan ',
        label: 'ظل الزاوية (ظا)',
        labelEn: 'Tangent',
      },
    ],
  },
  {
    id: 'algebra_sets',
    label: 'الجبر والمجموعات',
    labelEn: 'Algebra & Sets',
    symbols: [
      { id: 'a-in', display: '∈', insert: '∈', label: 'ينتمي إلى', labelEn: 'Element of' },
      { id: 'a-notin', display: '∉', insert: '∉', label: 'لا ينتمي إلى', labelEn: 'Not element of' },
      { id: 'a-sub', display: '⊂', insert: '⊂', label: 'مجموعة جزئية', labelEn: 'Subset' },
      { id: 'a-nsub', display: '⊄', insert: '⊄', label: 'ليست جزئية', labelEn: 'Not subset' },
      { id: 'a-subeq', display: '⊆', insert: '⊆', label: 'جزئية أو تساوي', labelEn: 'Subset or equal' },
      { id: 'a-union', display: '∪', insert: '∪', label: 'اتحاد', labelEn: 'Union' },
      { id: 'a-inter', display: '∩', insert: '∩', label: 'تقاطع', labelEn: 'Intersection' },
      { id: 'a-empty', display: '∅', insert: '∅', label: 'المجموعة الخالية (فاي)', labelEn: 'Empty set' },
      { id: 'a-inf', display: '∞', insert: '∞', label: 'ما لا نهاية', labelEn: 'Infinity' },
      { id: 'a-therefore', display: '∴', insert: '∴', label: 'إذن', labelEn: 'Therefore' },
      { id: 'a-because', display: '∵', insert: '∵', label: 'بما أن', labelEn: 'Because' },
      { id: 'a-implies', display: '⇒', insert: '⇒', label: 'يؤدي إلى', labelEn: 'Implies' },
      { id: 'a-iff', display: '⇔', insert: '⇔', label: 'يكافئ', labelEn: 'If and only if' },
      { id: 'a-pi', display: 'π', insert: 'π', label: 'باي (ط)', labelEn: 'Pi' },
      { id: 'a-delta', display: 'Δ', insert: 'Δ', label: 'دلتا (المميز/التغير)', labelEn: 'Delta' },
      { id: 'a-sum', display: '∑', insert: '∑', label: 'مجموع (سيجما)', labelEn: 'Summation' },
      {
        id: 'a-abs',
        display: '| |',
        insert: '||',
        label: 'قيمة مطلقة',
        labelEn: 'Absolute value',
        wrapSelected: ['|', '|'],
        cursorOffset: 1,
      },
    ],
  },
  {
    id: 'geometry_units',
    label: 'الهندسة والوحدات',
    labelEn: 'Geometry & Units',
    symbols: [
      { id: 'g-angle', display: '∠', insert: '∠', label: 'زاوية', labelEn: 'Angle' },
      { id: 'g-tri', display: '△', insert: '△', label: 'مثلث', labelEn: 'Triangle' },
      { id: 'g-sq', display: '□', insert: '□', label: 'مربع / شكل رباعي', labelEn: 'Square' },
      { id: 'g-circ', display: '○', insert: '○', label: 'دائرة', labelEn: 'Circle' },
      { id: 'g-perp', display: '⊥', insert: '⊥', label: 'عمودي على', labelEn: 'Perpendicular' },
      { id: 'g-par', display: '∥', insert: '∥', label: 'يوازي', labelEn: 'Parallel' },
      { id: 'g-cong', display: '≅', insert: '≅', label: 'يطابق', labelEn: 'Congruent' },
      { id: 'g-sim', display: '∼', insert: '∼', label: 'يشابه', labelEn: 'Similar' },
      { id: 'g-deg', display: '°', insert: '°', label: 'درجة', labelEn: 'Degree' },
      { id: 'g-min', display: '′', insert: '′', label: 'دقيقة زاوية', labelEn: 'Arcminute' },
      { id: 'g-sec', display: '″', insert: '″', label: 'ثانية زاوية', labelEn: 'Arcsecond' },
      { id: 'g-cm2', display: 'سم²', displayEn: 'cm²', insert: 'سم²', insertEn: 'cm²', label: 'سنتيمتر مربع', labelEn: 'cm²' },
      { id: 'g-cm3', display: 'سم³', displayEn: 'cm³', insert: 'سم³', insertEn: 'cm³', label: 'سنتيمتر مكعب', labelEn: 'cm³' },
      { id: 'g-m2', display: 'م²', displayEn: 'm²', insert: 'م²', insertEn: 'm²', label: 'متر مربع', labelEn: 'm²' },
      { id: 'g-ray', display: '→', insert: '→', label: 'شعاع / متجه', labelEn: 'Ray / Vector' },
      { id: 'g-line', display: '↔', insert: '↔', label: 'خط مستقيم', labelEn: 'Line' },
    ],
  },
];

const MATH_TOKEN_REGEX =
  /⟦([^⟦⟧/\n]+)\/([^⟦⟧\n]+)⟧|√(?:\[([^[\]\n]+)\])?⟨([^⟨⟩\n]+)⟩|√(?:\[([^[\]\n]+)\])?\{([^{}\n]+)\}|⟪lim:([^⟪⟫\n]+)⟫|⟪int:([^⟪⟫|\n]*)\|([^⟪⟫|\n]*)⟫|⟪ruqaa:([^⟪⟫\n]+)⟫|\^\{([^{}\n]+)\}|_\{([^{}\n]+)\}/g;

export function parseMathTokens(input: string): MathToken[] {
  if (!input) return [];

  const tokens: MathToken[] = [];
  let lastIndex = 0;
  MATH_TOKEN_REGEX.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = MATH_TOKEN_REGEX.exec(input)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        type: 'text',
        value: input.slice(lastIndex, match.index),
      });
    }

    if (match[1] !== undefined && match[2] !== undefined) {
      tokens.push({
        type: 'fraction',
        numerator: match[1].trim(),
        denominator: match[2].trim(),
      });
    } else if (match[4] !== undefined || match[6] !== undefined) {
      const idxRaw = match[3] ?? match[5];
      const radRaw = match[4] ?? match[6] ?? '';
      tokens.push({
        type: 'root',
        index: idxRaw?.trim() || undefined,
        radicand: radRaw.trim(),
      });
    } else if (match[7] !== undefined) {
      tokens.push({
        type: 'limit',
        subscript: match[7].trim(),
      });
    } else if (match[8] !== undefined || match[9] !== undefined) {
      tokens.push({
        type: 'integral',
        lower: (match[8] ?? '').trim(),
        upper: (match[9] ?? '').trim(),
      });
    } else if (match[10] !== undefined) {
      tokens.push({
        type: 'ruqaa',
        value: match[10],
      });
    } else if (match[11] !== undefined) {
      tokens.push({
        type: 'superscript',
        value: match[11],
      });
    } else if (match[12] !== undefined) {
      tokens.push({
        type: 'subscript',
        value: match[12],
      });
    }

    lastIndex = MATH_TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < input.length) {
    tokens.push({
      type: 'text',
      value: input.slice(lastIndex),
    });
  }

  return tokens;
}

export function hasMathTokens(input: string): boolean {
  return (
    input.includes('⟦') ||
    input.includes('√⟨') ||
    input.includes('√[') ||
    input.includes('√{') ||
    input.includes('⟪') ||
    input.includes('^{') ||
    input.includes('_{')
  );
}

export function localizeBuilderValue(
  raw: string,
  isEnglish: boolean,
  numeralSystem: NumeralSystem
): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const targetSystem: NumeralSystem = isEnglish ? 'western' : numeralSystem;
  return formatNumber(trimmed, targetSystem);
}

export function insertMathAtSelection(
  currentValue: string,
  selectionStart: number | null | undefined,
  selectionEnd: number | null | undefined,
  item: Pick<MathSymbolItem, 'insert' | 'wrapSelected' | 'cursorOffset'>
): { nextValue: string; nextCursor: number } {
  const len = currentValue.length;
  const start =
    typeof selectionStart === 'number'
      ? Math.max(0, Math.min(len, selectionStart))
      : len;
  const end =
    typeof selectionEnd === 'number'
      ? Math.max(start, Math.min(len, selectionEnd))
      : start;

  const selectedText = currentValue.slice(start, end);
  const before = currentValue.slice(0, start);
  const after = currentValue.slice(end);

  if (selectedText && item.wrapSelected) {
    const [prefix, suffix] = item.wrapSelected;
    const wrapped = `${prefix}${selectedText}${suffix}`;
    return {
      nextValue: `${before}${wrapped}${after}`,
      nextCursor: start + wrapped.length,
    };
  }

  const inserted = item.insert;
  const offset =
    typeof item.cursorOffset === 'number' ? item.cursorOffset : inserted.length;

  return {
    nextValue: `${before}${inserted}${after}`,
    nextCursor: start + offset,
  };
}

export function formatFractionToken(
  numerator: string,
  denominator: string,
  isEnglish = false,
  numeralSystem: NumeralSystem = 'arabic_indic'
): string {
  const num =
    localizeBuilderValue(numerator, isEnglish, numeralSystem) ||
    (isEnglish ? 'a' : 'أ');
  const den =
    localizeBuilderValue(denominator, isEnglish, numeralSystem) ||
    (isEnglish ? 'b' : 'ب');
  return `⟦${num}/${den}⟧`;
}

export function formatRootToken(
  radicand: string,
  index?: string,
  isEnglish = false,
  numeralSystem: NumeralSystem = 'arabic_indic'
): string {
  const rad =
    localizeBuilderValue(radicand, isEnglish, numeralSystem) ||
    (isEnglish ? 'x' : 'س');
  const idx = index
    ? localizeBuilderValue(index, isEnglish, numeralSystem)
    : '';
  return idx ? `√[${idx}]⟨${rad}⟩` : `√⟨${rad}⟩`;
}

export function formatPowerToken(
  base: string,
  exponent: string,
  isEnglish = false,
  numeralSystem: NumeralSystem = 'arabic_indic'
): string {
  const b =
    localizeBuilderValue(base, isEnglish, numeralSystem) ||
    (isEnglish ? 'x' : 'س');
  const exp =
    localizeBuilderValue(exponent, isEnglish, numeralSystem) ||
    (isEnglish ? '2' : '٢');
  return `${b}^{${exp}}`;
}

export function formatLimitToken(
  variable: string,
  target: string,
  isEnglish = false,
  numeralSystem: NumeralSystem = 'arabic_indic'
): string {
  const v =
    localizeBuilderValue(variable, isEnglish, numeralSystem) ||
    (isEnglish ? 'x' : 'س');
  const t =
    localizeBuilderValue(target, isEnglish, numeralSystem) ||
    (isEnglish ? '0' : '٠');
  const arrow = isEnglish ? '→' : '←';
  return `⟪lim:${v} ${arrow} ${t}⟫`;
}

export function formatIntegralToken(
  lower: string,
  upper: string,
  isEnglish = false,
  numeralSystem: NumeralSystem = 'arabic_indic'
): string {
  const lo = localizeBuilderValue(lower, isEnglish, numeralSystem);
  const hi = localizeBuilderValue(upper, isEnglish, numeralSystem);
  return `⟪int:${lo}|${hi}⟫`;
}

export function formatRuqaaToken(text: string): string {
  const cleaned = text.replace(/[⟪⟫\r\n]+/g, ' ').trim();
  if (!cleaned) return '';
  return `⟪ruqaa:${cleaned}⟫`;
}
