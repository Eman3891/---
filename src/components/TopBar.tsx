export type AppView = 'home' | 'editor' | 'library' | 'saved' | 'preview';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  savedCount: number;
}

export function TopBar({
  activeView,
  onNavigate,
  savedCount,
}: TopBarProps) {

  return (
    <header className="no-print lg:sticky lg:top-0 z-40 w-full bg-white/95 backdrop-blur-sm border-b border-slate-200 shadow-[0_1px_4px_rgba(23,59,86,0.05)]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-3 md:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          aria-label="مُعين — مساعد المعلم الذكي"
          className="flex items-center hover:opacity-90 transition-opacity shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91] rounded-lg"
        >
          <img
            src="/assets/aistudio/Code_Generated_Image_ee419734.png"
            alt="مُعين — مساعد المعلم الذكي"
            className="h-9 md:h-11 w-auto object-contain"
          />
        </button>

        {/* Zone 2 (Desktop): Concise single-line navigation links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-7"
        >
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91] ${
              activeView === 'home'
                ? 'border-[#269B91] text-[#173B56] font-bold'
                : 'border-transparent text-slate-600 hover:text-[#173B56]'
            }`}
          >
            الرئيسية
          </button>

          <button
            type="button"
            disabled
            aria-disabled="true"
            title="قريباً — غير مفعّل حالياً"
            className="py-2 text-sm font-medium border-b-2 border-transparent text-slate-400 cursor-not-allowed whitespace-nowrap shrink-0"
          >
            المكتبة (قريباً)
          </button>

          <button
            type="button"
            onClick={() => onNavigate('saved')}
            className={`py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91] ${
              activeView === 'saved'
                ? 'border-[#269B91] text-[#173B56] font-bold'
                : 'border-transparent text-slate-600 hover:text-[#173B56]'
            }`}
          >
            المسودات ({savedCount})
          </button>
        </nav>
      </div>

      {/* Mobile Navigation Strip (under 15% sticky height cap) */}
      <nav
        aria-label="تنقل الجوال"
        className="md:hidden border-t border-slate-100 px-2 flex items-center justify-around bg-white"
      >
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className={`py-2 px-2 text-xs border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeView === 'home'
              ? 'border-[#269B91] text-[#173B56] font-bold'
              : 'border-transparent text-slate-600'
          }`}
        >
          الرئيسية
        </button>
        <button
          type="button"
          disabled
          aria-disabled="true"
          title="قريباً — غير مفعّل حالياً"
          className="py-2 px-2 text-xs border-b-2 border-transparent text-slate-400 cursor-not-allowed whitespace-nowrap shrink-0"
        >
          المكتبة (قريباً)
        </button>
        <button
          type="button"
          onClick={() => onNavigate('saved')}
          className={`py-2 px-2 text-xs border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
            activeView === 'saved'
              ? 'border-[#269B91] text-[#173B56] font-bold'
              : 'border-transparent text-slate-600'
          }`}
        >
          المسودات ({savedCount})
        </button>
      </nav>
    </header>
  );
}
