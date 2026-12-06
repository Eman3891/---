import type { NumeralSystem, PageSelectionMode } from '../types/exam';
import { formatNumber } from './examLogic.ts';

export interface PageSelectionInput {
  mode: PageSelectionMode;
  fromPage?: number | string;
  toPage?: number | string;
  customPages?: string;
  maxPages?: number | null;
}

export interface PageSelectionResolution {
  pages: number[] | null;
  error: string | null;
}

export function normalizePageInputText(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[،؛]/g, ',')
    .replace(/[–—−]/g, '-');
}

function parsePositiveInt(value: number | string | undefined): number | null {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 1 ? value : null;
  }
  if (typeof value === 'string') {
    const normalized = normalizePageInputText(value).trim();
    if (!/^\d+$/.test(normalized)) return null;
    const parsed = Number.parseInt(normalized, 10);
    return Number.isInteger(parsed) && parsed >= 1 ? parsed : null;
  }
  return null;
}

export function resolveSelectedPages({
  mode,
  fromPage,
  toPage,
  customPages,
  maxPages,
}: PageSelectionInput): PageSelectionResolution {
  if (mode === 'all') {
    return { pages: null, error: null };
  }

  const maxLimit =
    typeof maxPages === 'number' && Number.isInteger(maxPages) && maxPages >= 1
      ? maxPages
      : null;

  if (mode === 'range') {
    const start = parsePositiveInt(fromPage);
    const end = parsePositiveInt(toPage);

    if (start === null || end === null) {
      return {
        pages: null,
        error: 'يرجى إدخال رقم صفحة البداية والنهاية بشكل صحيح (١ فأكثر).',
      };
    }

    if (start > end) {
      return {
        pages: null,
        error: 'يجب أن تكون صفحة البداية أصغر من أو تساوي صفحة النهاية.',
      };
    }

    if (maxLimit !== null && end > maxLimit) {
      return {
        pages: null,
        error: `نطاق الصفحات يتجاوز عدد صفحات الملف المرفق (${maxLimit}).`,
      };
    }

    if (end - start + 1 > 200) {
      return {
        pages: null,
        error: 'الحد الأقصى للنطاق الواحد هو ٢٠٠ صفحة.',
      };
    }

    const pages: number[] = [];
    for (let p = start; p <= end; p += 1) {
      pages.push(p);
    }
    return { pages, error: null };
  }

  // mode === 'custom'
  const normalized = normalizePageInputText(customPages ?? '').trim();
  if (!normalized) {
    return {
      pages: null,
      error: 'يرجى كتابة أرقام الصفحات المطلوبة، مثل: 3, 5, 8-12.',
    };
  }

  const tokens = normalized
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    return {
      pages: null,
      error: 'يرجى كتابة أرقام الصفحات المطلوبة، مثل: 3, 5, 8-12.',
    };
  }

  const pageSet = new Set<number>();

  for (const token of tokens) {
    if (/^\d+$/.test(token)) {
      const pageNum = Number.parseInt(token, 10);
      if (pageNum < 1) {
        return {
          pages: null,
          error: 'أرقام الصفحات يجب أن تبدأ من ١ فأكثر.',
        };
      }
      if (maxLimit !== null && pageNum > maxLimit) {
        return {
          pages: null,
          error: `الصفحة ${pageNum} تتجاوز إجمالي صفحات الملف المرفق (${maxLimit}).`,
        };
      }
      pageSet.add(pageNum);
      continue;
    }

    const rangeMatch = token.match(/^(\d+)-(\d+)$/);
    if (rangeMatch) {
      const start = Number.parseInt(rangeMatch[1], 10);
      const end = Number.parseInt(rangeMatch[2], 10);
      if (start < 1 || end < 1) {
        return {
          pages: null,
          error: 'أرقام الصفحات في النطاق يجب أن تبدأ من ١ فأكثر.',
        };
      }
      if (start > end) {
        return {
          pages: null,
          error: `النطاق (${token}) غير صحيح؛ يجب أن يسبق الرقم الأصغر الرقم الأكبر.`,
        };
      }
      if (maxLimit !== null && end > maxLimit) {
        return {
          pages: null,
          error: `النطاق (${token}) يتجاوز إجمالي صفحات الملف المرفق (${maxLimit}).`,
        };
      }
      if (end - start + 1 > 200) {
        return {
          pages: null,
          error: 'الحد الأقصى للنطاق الواحد هو ٢٠٠ صفحة.',
        };
      }
      for (let p = start; p <= end; p += 1) {
        pageSet.add(p);
      }
      continue;
    }

    return {
      pages: null,
      error: `صيغة غير صالحة (${token}). استخدم أرقاماً وفواصل أو شرطة للنطاق مثل: 2, 5, 8-10.`,
    };
  }

  if (pageSet.size > 200) {
    return {
      pages: null,
      error: 'الحد الأقصى لعدد الصفحات المختارة هو ٢٠٠ صفحة.',
    };
  }

  const pages = Array.from(pageSet).sort((a, b) => a - b);
  return { pages, error: null };
}

export function formatSelectedPagesPreview(
  pages: number[],
  numeralSystem: NumeralSystem
): string {
  if (pages.length === 0) return '';

  const segments: string[] = [];
  let rangeStart = pages[0];
  let rangeEnd = pages[0];

  for (let i = 1; i < pages.length; i += 1) {
    if (pages[i] === rangeEnd + 1) {
      rangeEnd = pages[i];
    } else {
      segments.push(
        rangeStart === rangeEnd
          ? formatNumber(rangeStart, numeralSystem)
          : `${formatNumber(rangeStart, numeralSystem)}–${formatNumber(rangeEnd, numeralSystem)}`
      );
      rangeStart = pages[i];
      rangeEnd = pages[i];
    }
  }

  segments.push(
    rangeStart === rangeEnd
      ? formatNumber(rangeStart, numeralSystem)
      : `${formatNumber(rangeStart, numeralSystem)}–${formatNumber(rangeEnd, numeralSystem)}`
  );

  return segments.join('، ');
}
