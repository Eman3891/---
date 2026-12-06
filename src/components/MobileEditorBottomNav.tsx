import { Eye, PenLine } from 'lucide-react';

export type MobileEditorPane = 'editor' | 'preview';

interface MobileEditorBottomNavProps {
  activePane: MobileEditorPane;
  onSelectEditor: () => void;
  onSelectPreview: () => void;
}

export function MobileEditorBottomNav({
  activePane,
  onSelectEditor,
  onSelectPreview,
}: MobileEditorBottomNavProps) {
  return (
    <div className="no-print lg:hidden fixed bottom-3 inset-x-0 z-40 px-4 flex justify-center pointer-events-none">
      <div
        role="tablist"
        aria-label="التبديل بين التحرير والمعاينة"
        className="pointer-events-auto inline-flex items-center p-1 rounded-full bg-[#eef2f6]/95 backdrop-blur-md border border-slate-200/90 shadow-[0_8px_24px_rgba(23,59,86,0.16)]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activePane === 'editor'}
          onClick={onSelectEditor}
          className={`min-h-[44px] px-6 rounded-full inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91] ${
            activePane === 'editor'
              ? 'bg-white text-[#173B56] shadow-[0_2px_8px_rgba(23,59,86,0.12)]'
              : 'text-slate-600 hover:text-[#173B56]'
          }`}
        >
          <PenLine
            className={`w-4 h-4 shrink-0 ${
              activePane === 'editor' ? 'text-[#269B91]' : 'text-slate-500'
            }`}
            aria-hidden="true"
          />
          <span>تحرير</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activePane === 'preview'}
          onClick={onSelectPreview}
          className={`min-h-[44px] px-6 rounded-full inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269B91] ${
            activePane === 'preview'
              ? 'bg-white text-[#173B56] shadow-[0_2px_8px_rgba(23,59,86,0.12)]'
              : 'text-slate-600 hover:text-[#173B56]'
          }`}
        >
          <Eye
            className={`w-4 h-4 shrink-0 ${
              activePane === 'preview' ? 'text-[#269B91]' : 'text-slate-500'
            }`}
            aria-hidden="true"
          />
          <span>معاينة</span>
        </button>
      </div>
    </div>
  );
}
