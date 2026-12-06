import type { ExamPageLayoutMode } from '../types/exam';

interface PageLayoutControlProps {
  value: ExamPageLayoutMode;
  onChange: (mode: ExamPageLayoutMode) => void;
  compact?: boolean;
}

export function PageLayoutControl({
  value,
  onChange,
  compact = false,
}: PageLayoutControlProps) {
  return (
    <div
      role="group"
      aria-label="توزيع صفحات الاختبار"
      className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0"
    >
      <button
        type="button"
        onClick={() => onChange('single_page')}
        aria-pressed={value === 'single_page'}
        className={`font-bold rounded-md transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'h-7 px-2.5 text-[11px]' : 'h-8 px-3 text-xs'
        } ${
          value === 'single_page'
            ? 'bg-white text-[#173B56] shadow-sm'
            : 'text-slate-600 hover:text-[#173B56]'
        }`}
      >
        صفحة واحدة
      </button>
      <button
        type="button"
        onClick={() => onChange('two_pages')}
        aria-pressed={value === 'two_pages'}
        className={`font-bold rounded-md transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'h-7 px-2.5 text-[11px]' : 'h-8 px-3 text-xs'
        } ${
          value === 'two_pages'
            ? 'bg-white text-[#173B56] shadow-sm'
            : 'text-slate-600 hover:text-[#173B56]'
        }`}
      >
        صفحتان
      </button>
    </div>
  );
}
