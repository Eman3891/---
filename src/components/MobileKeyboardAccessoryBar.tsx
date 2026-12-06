import {
  BookOpen,
  Check,
  Feather,
  FlaskConical,
  Sigma,
} from 'lucide-react';

export type ActiveMobileSymbolTool =
  | 'quran'
  | 'ruqaa'
  | 'math'
  | 'science'
  | null;

interface MobileKeyboardAccessoryBarProps {
  bottomOffset: number;
  showSymbolTools: boolean;
  activeTool: ActiveMobileSymbolTool;
  onToggleQuran: () => void;
  onToggleRuqaa: () => void;
  onToggleMath: () => void;
  onToggleScience: () => void;
  onDismissKeyboard: () => void;
}

export function MobileKeyboardAccessoryBar({
  bottomOffset,
  showSymbolTools,
  activeTool,
  onToggleQuran,
  onToggleRuqaa,
  onToggleMath,
  onToggleScience,
  onDismissKeyboard,
}: MobileKeyboardAccessoryBarProps) {
  return (
    <div
      role="toolbar"
      aria-label="أدوات الكتابة السريعة فوق لوحة المفاتيح"
      style={{ bottom: `${bottomOffset}px` }}
      className="no-print lg:hidden fixed inset-x-0 z-40 px-2.5 py-1.5 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-6px_18px_rgba(23,59,86,0.12)] flex items-center justify-between gap-2"
    >
      {showSymbolTools ? (
        <div className="flex items-center gap-1.5 overflow-x-auto min-w-0">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleQuran}
            aria-pressed={activeTool === 'quran'}
            className={`h-9 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeTool === 'quran'
                ? 'bg-[#173B56] text-white'
                : 'bg-[#f7f9fb] border border-slate-200 text-[#173B56]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>آيات</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleRuqaa}
            aria-pressed={activeTool === 'ruqaa'}
            className={`h-9 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeTool === 'ruqaa'
                ? 'bg-[#7A4E12] text-white'
                : 'bg-[#f7f9fb] border border-slate-200 text-[#7A4E12]'
            }`}
          >
            <Feather className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>رقعة</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleMath}
            aria-pressed={activeTool === 'math'}
            className={`h-9 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeTool === 'math'
                ? 'bg-[#269B91] text-white'
                : 'bg-[#f7f9fb] border border-slate-200 text-[#006a63]'
            }`}
          >
            <Sigma className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>رياضيات</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleScience}
            aria-pressed={activeTool === 'science'}
            className={`h-9 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeTool === 'science'
                ? 'bg-[#0D6E6E] text-white'
                : 'bg-[#f7f9fb] border border-slate-200 text-[#0D6E6E]'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>علمية</span>
          </button>
        </div>
      ) : (
        <span className="text-[11px] font-medium text-slate-500 truncate">
          وضع الكتابة المركّز
        </span>
      )}

      <button
        type="button"
        onClick={onDismissKeyboard}
        className="h-9 px-3 rounded-lg bg-[#173B56] hover:bg-[#00253d] text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ms-auto"
      >
        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>تم</span>
      </button>
    </div>
  );
}
