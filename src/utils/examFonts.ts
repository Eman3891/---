import type { ExamFontFamily, ExamHeaderFontFamily } from '../types/exam';

export interface ExamFontOption {
  id: ExamFontFamily;
  label: string;
  shortLabel: string;
  desc: string;
  sampleText: string;
  bodyCss: string;
  headingCss: string;
  ltrBodyCss: string;
  ltrHeadingCss: string;
  docxArabicFont: string;
  docxEnglishFont: string;
}

export const DEFAULT_EXAM_FONT_FAMILY: ExamFontFamily = 'noto_naskh';

export const FORMAL_EXAM_FONT_OPTIONS: readonly ExamFontOption[] = [
  {
    id: 'noto_naskh',
    label: 'نوتو نسخ الوزاري (الافتراضي)',
    shortLabel: 'نوتو نسخ',
    desc: 'خط نسخ متزن للوثائق والاختبارات الوزارية',
    sampleText: 'بسم الله · س١',
    bodyCss: '"Noto Naskh Arabic", "Amiri", serif',
    headingCss: '"Noto Naskh Arabic", "Amiri", serif',
    ltrBodyCss: '"Georgia", "Times New Roman", "Noto Naskh Arabic", serif',
    ltrHeadingCss: '"Georgia", "Times New Roman", "Noto Naskh Arabic", serif',
    docxArabicFont: 'Simplified Arabic',
    docxEnglishFont: 'Georgia',
  },
  {
    id: 'tajawal',
    label: 'تجوال الرسمي',
    shortLabel: 'تجوال',
    desc: 'خط طباعي واضح ومعتمد للاختبارات الحديثة',
    sampleText: 'بسم الله · س١',
    bodyCss: '"Tajawal", "Cairo", sans-serif',
    headingCss: '"Cairo", "Tajawal", sans-serif',
    ltrBodyCss: '"Segoe UI", system-ui, -apple-system, Arial, sans-serif',
    ltrHeadingCss: '"Segoe UI", system-ui, -apple-system, Arial, sans-serif',
    docxArabicFont: 'Arial',
    docxEnglishFont: 'Calibri',
  },
  {
    id: 'amiri',
    label: 'الأميري (نسخ رسمي كلاسيكي)',
    shortLabel: 'الأميري',
    desc: 'خط النسخ الطباعي الرسمي والكتب المدرسية',
    sampleText: 'بسم الله · س١',
    bodyCss: '"Amiri", "Traditional Arabic", serif',
    headingCss: '"Amiri", "Traditional Arabic", serif',
    ltrBodyCss: '"Amiri", "Times New Roman", Georgia, serif',
    ltrHeadingCss: '"Amiri", "Times New Roman", Georgia, serif',
    docxArabicFont: 'Traditional Arabic',
    docxEnglishFont: 'Times New Roman',
  },
  {
    id: 'cairo',
    label: 'القاهرة الرسمي (هندسي واضح)',
    shortLabel: 'القاهرة',
    desc: 'خط متناسق بارز العناوين وسهل القراءة',
    sampleText: 'بسم الله · س١',
    bodyCss: '"Cairo", "Tajawal", sans-serif',
    headingCss: '"Cairo", "Tajawal", sans-serif',
    ltrBodyCss: '"Cairo", "Segoe UI", Arial, sans-serif',
    ltrHeadingCss: '"Cairo", "Segoe UI", Arial, sans-serif',
    docxArabicFont: 'Cairo',
    docxEnglishFont: 'Arial',
  },
  {
    id: 'ibm_plex',
    label: 'آي بي إم بلكس (مطبعي مؤسسي)',
    shortLabel: 'IBM Plex',
    desc: 'خط رسمي منضبط للجداول والأرقام والنصوص',
    sampleText: 'بسم الله · س١',
    bodyCss: '"IBM Plex Sans Arabic", "Tajawal", sans-serif',
    headingCss: '"IBM Plex Sans Arabic", "Cairo", sans-serif',
    ltrBodyCss: '"IBM Plex Sans Arabic", "Segoe UI", Arial, sans-serif',
    ltrHeadingCss: '"IBM Plex Sans Arabic", "Segoe UI", Arial, sans-serif',
    docxArabicFont: 'IBM Plex Sans Arabic',
    docxEnglishFont: 'Calibri',
  },
  {
    id: 'noto_sans',
    label: 'نوتو سانس العربي (رسمي بسيط)',
    shortLabel: 'نوتو سانس',
    desc: 'خط رسمي بسيط ومباشر عالي الوضوح عند الطباعة',
    sampleText: 'بسم الله · س١',
    bodyCss: '"Noto Sans Arabic", "Tajawal", sans-serif',
    headingCss: '"Noto Sans Arabic", "Cairo", sans-serif',
    ltrBodyCss: '"Noto Sans Arabic", "Segoe UI", Arial, sans-serif',
    ltrHeadingCss: '"Noto Sans Arabic", "Segoe UI", Arial, sans-serif',
    docxArabicFont: 'Tahoma',
    docxEnglishFont: 'Arial',
  },
] as const;

export function getExamFontOption(fontId?: ExamFontFamily): ExamFontOption {
  const targetId = fontId ?? DEFAULT_EXAM_FONT_FAMILY;
  return (
    FORMAL_EXAM_FONT_OPTIONS.find((font) => font.id === targetId) ??
    FORMAL_EXAM_FONT_OPTIONS[0]
  );
}

export function getExamFontCssVars(
  fontId?: ExamFontFamily
): Record<string, string> {
  const font = getExamFontOption(fontId);
  return {
    '--exam-font-body': font.bodyCss,
    '--exam-font-heading': font.headingCss,
    '--exam-font-ltr-body': font.ltrBodyCss,
    '--exam-font-ltr-heading': font.ltrHeadingCss,
  };
}

export interface ExamHeaderFontOption {
  id: ExamHeaderFontFamily;
  label: string;
  shortLabel: string;
  desc: string;
  sampleText: string;
  fontCss: string;
  docxFont: string;
}

export const HEADER_FONT_OPTIONS: readonly ExamHeaderFontOption[] = [
  {
    id: 'default',
    label: 'مطابق لخط الورقة (تلقائي)',
    shortLabel: 'خط الورقة',
    desc: 'يعتمد نفس الخط المختار في إعداد الصفحة للورقة بأكملها',
    sampleText: 'الجمهورية اليمنية · وزارة التربية والتعليم',
    fontCss: '',
    docxFont: '',
  },
  {
    id: 'ruqaa',
    label: 'خط الرقعة المدرسي (عارف رقعة)',
    shortLabel: 'رقعة مدرسي',
    desc: 'الخط التراثي الأصيل لترويسات المدارس والشهادات الرسمية',
    sampleText: 'الجمهورية اليمنية · وزارة التربية والتعليم',
    fontCss: '"Aref Ruqaa", "Amiri", serif',
    docxFont: 'Aref Ruqaa',
  },
  {
    id: 'cairo',
    label: 'خط القاهرة (هندسي بارز وعصري)',
    shortLabel: 'القاهرة',
    desc: 'خط عصري عالي الوضوح للعناوين والترويسات الرسمية البارزة',
    sampleText: 'الجمهورية اليمنية · وزارة التربية والتعليم',
    fontCss: '"Cairo", "Tajawal", sans-serif',
    docxFont: 'Cairo',
  },
  {
    id: 'amiri',
    label: 'خط الأميري (نسخ مطبعي كلاسيكي فخم)',
    shortLabel: 'الأميري',
    desc: 'طابع النسخ الأميري الفخم للمخاطبات والكتب المعتمدة',
    sampleText: 'الجمهورية اليمنية · وزارة التربية والتعليم',
    fontCss: '"Amiri", "Traditional Arabic", serif',
    docxFont: 'Traditional Arabic',
  },
  {
    id: 'noto_naskh',
    label: 'نوتو نسخ الوزاري (رسمي متزن)',
    shortLabel: 'نوتو نسخ',
    desc: 'خط النسخ الوزاري المعتمد والمريح للقراءة في الوثائق',
    sampleText: 'الجمهورية اليمنية · وزارة التربية والتعليم',
    fontCss: '"Noto Naskh Arabic", "Amiri", serif',
    docxFont: 'Simplified Arabic',
  },
  {
    id: 'tajawal',
    label: 'خط تجوال (أنيق وسلس)',
    shortLabel: 'تجوال',
    desc: 'خط حديث متناسق ومتقن للمؤسسات التعليمية المعاصرة',
    sampleText: 'الجمهورية اليمنية · وزارة التربية والتعليم',
    fontCss: '"Tajawal", "Cairo", sans-serif',
    docxFont: 'Arial',
  },
  {
    id: 'ibm_plex',
    label: 'آي بي إم بلكس (مؤسسي حكومي دقيق)',
    shortLabel: 'IBM Plex',
    desc: 'خط رسمي حكومي منضبط للجداول والبيانات والعناوين',
    sampleText: 'الجمهورية اليمنية · وزارة التربية والتعليم',
    fontCss: '"IBM Plex Sans Arabic", "Tajawal", sans-serif',
    docxFont: 'IBM Plex Sans Arabic',
  },
  {
    id: 'noto_kufi',
    label: 'نوتو كوفي العربي (كوفي هندسي فخم)',
    shortLabel: 'نوتو كوفي',
    desc: 'طراز كوفي هندسي فخم ومميز للترويسات والعناوين العليا',
    sampleText: 'الجمهورية اليمنية · وزارة التربية والتعليم',
    fontCss: '"Noto Kufi Arabic", "Cairo", sans-serif',
    docxFont: 'Tahoma',
  },
] as const;

export function getHeaderFontOption(
  fontId?: ExamHeaderFontFamily
): ExamHeaderFontOption {
  const targetId = fontId ?? 'default';
  return (
    HEADER_FONT_OPTIONS.find((font) => font.id === targetId) ??
    HEADER_FONT_OPTIONS[0]
  );
}

export function getEffectiveHeaderFontCss(
  headerFontId: ExamHeaderFontFamily | undefined,
  pageFontId: ExamFontFamily | undefined,
  isEnglish: boolean
): string {
  const option = getHeaderFontOption(headerFontId);
  if (option.id !== 'default' && option.fontCss) {
    return option.fontCss;
  }
  const pageOption = getExamFontOption(pageFontId);
  return isEnglish ? pageOption.ltrHeadingCss : pageOption.headingCss;
}

