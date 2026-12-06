import {
  BookMarked,
  ChevronDown,
  ChevronUp,
  Feather,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { MathSymbolItem } from '../utils/mathFormatting';
import { formatRuqaaToken } from '../utils/mathFormatting';
import {
  QUICK_TAJWEED_SYMBOLS,
  RUQAA_PRESET_PHRASES,
  TAJWEED_SYMBOL_GROUPS,
} from '../utils/tajweedFormatting';

interface RuqaaTajweedBarProps {
  activeFieldLabel: string | null;
  hasQuestions: boolean;
  onInsertSymbol: (
    item: Pick<MathSymbolItem, 'insert' | 'wrapSelected' | 'cursorOffset'>
  ) => void;
  onClose: () => void;
}

type ActiveTab = 'tajweed' | 'ruqaa';

export function RuqaaTajweedBar({
  activeFieldLabel,
  hasQuestions,
  onInsertSymbol,
  onClose,
}: RuqaaTajweedBarProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('tajweed');
  const [isMinimized, setIsMinimized] = useState(false);
  const [ruqaaDraft, setRuqaaDraft] = useState('');

  const ruqaaPreviewText = ruqaaDraft.trim() || 'بسم الله الرحمن الرحيم';

  function handleInsertRuqaaDraft() {
    const token = formatRuqaaToken(ruqaaDraft);
    if (!token) return;
    onInsertSymbol({ insert: `${token} ` });
    setRuqaaDraft('');
  }

  return (
    <div
      dir="rtl"
      className="rounded-xl bg-white sm:bg-[#f7f9fb] p-2.5 sm:p-3 space-y-2 sm:space-y-2.5 transition-all duration-150"
      aria-label="لوحة إدراج خط الرقعة وعلامات التجويد القرآني"
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-2 pb-2 border-b border-slate-200/80">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 text-xs">
          <span className="font-bold text-[#173B56] shrink-0 text-xs sm:text-sm">
            خط الرقعة وعلامات التجويد
          </span>
          <span
            className="text-slate-300 shrink-0 hidden xs:inline"
            aria-hidden="true"
          >
            ·
          </span>
          {activeFieldLabel ? (
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#7A4E12]/10 text-[#7A4E12] font-bold text-[11px] sm:text-xs truncate max-w-[140px] xs:max-w-[220px] sm:max-w-[340px]"
              title={`الحقل المستهدف: ${activeFieldLabel}`}
            >
              <span className="truncate">الهدف: {activeFieldLabel}</span>
            </span>
          ) : (
            <span className="text-slate-500 text-[11px] sm:text-xs truncate hidden xs:inline">
              {hasQuestions
                ? 'اضغط داخل أي حقل للإدراج فيه مباشرة'
                : 'أضف سؤالاً أولاً ثم ابدأ بالإدراج'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setIsMinimized((prev) => !prev)}
            title={
              isMinimized
                ? 'توسيع اللوحة الكاملة'
                : 'طي اللوحة (الشريط السريع فقط)'
            }
            aria-label={isMinimized ? 'توسيع اللوحة' : 'طي اللوحة'}
            className="hidden lg:inline-flex h-7 px-2 items-center gap-1 rounded-lg border border-slate-200 bg-white text-[#173B56] hover:border-[#7A4E12] text-[11px] font-bold transition-colors cursor-pointer"
          >
            <span>{isMinimized ? 'توسيع' : 'طي'}</span>
            {isMinimized ? (
              <ChevronDown
                className="w-3.5 h-3.5 text-[#7A4E12]"
                aria-hidden="true"
              />
            ) : (
              <ChevronUp
                className="w-3.5 h-3.5 text-[#7A4E12]"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
            aria-label="إغلاق لوحة خط الرقعة وعلامات التجويد"
            className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-[#ba1a1a] hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Quick Access Strip */}
      <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto pb-1 scrollbar-hidden">
        <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap shrink-0 me-0.5">
          سريع:
        </span>

        <button
          type="button"
          disabled={!hasQuestions}
          title="تحويل النص المحدد إلى خط الرقعة أو إدراج قالب خط الرقعة"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() =>
            onInsertSymbol({
              insert: '⟪ruqaa:اكتب النص هنا⟫',
              wrapSelected: ['⟪ruqaa:', '⟫'],
              cursorOffset: 7,
            })
          }
          className="h-8 px-2.5 rounded-lg border border-[#7A4E12]/35 bg-[#7A4E12]/10 hover:bg-[#7A4E12] hover:text-white text-xs font-bold text-[#7A4E12] inline-flex items-center gap-1 transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0 disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
        >
          <Feather className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="font-ruqaa text-sm leading-none">خط الرقعة</span>
        </button>

        {QUICK_TAJWEED_SYMBOLS.map((sym) => (
          <button
            key={sym.id}
            type="button"
            disabled={!hasQuestions}
            title={sym.label}
            aria-label={`إدراج ${sym.label}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsertSymbol(sym)}
            className="h-8 min-w-[36px] px-2 rounded-lg border border-slate-200 bg-white hover:border-[#7A4E12] hover:bg-[#7A4E12]/10 font-quran text-base text-[#173B56] transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0 disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
          >
            {sym.display}
          </button>
        ))}
      </div>

      <div className={isMinimized ? 'hidden lg:block space-y-2 sm:space-y-2.5' : 'space-y-2 sm:space-y-2.5'}>
          {/* Category Tabs */}
          <div
            role="tablist"
            aria-label="أقسام خط الرقعة وعلامات التجويد"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'tajweed'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setActiveTab('tajweed')}
              className={`h-8 px-2.5 rounded-md text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all duration-150 whitespace-nowrap cursor-pointer ${
                activeTab === 'tajweed'
                  ? 'bg-white text-[#173B56] shadow-xs'
                  : 'text-slate-600 hover:text-[#173B56]'
              }`}
            >
              <BookMarked
                className="w-3.5 h-3.5 shrink-0 text-[#7A4E12]"
                aria-hidden="true"
              />
              <span>علامات التجويد والوقف</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ruqaa'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setActiveTab('ruqaa')}
              className={`h-8 px-2.5 rounded-md text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all duration-150 whitespace-nowrap cursor-pointer ${
                activeTab === 'ruqaa'
                  ? 'bg-white text-[#173B56] shadow-xs'
                  : 'text-slate-600 hover:text-[#173B56]'
              }`}
            >
              <Feather
                className="w-3.5 h-3.5 shrink-0 text-[#7A4E12]"
                aria-hidden="true"
              />
              <span>كتابة بخط الرقعة</span>
            </button>
          </div>

          {/* Tab Body */}
          <div className="space-y-3 max-h-[42vh] overflow-y-auto pe-0.5">
            {activeTab === 'tajweed' ? (
              TAJWEED_SYMBOL_GROUPS.map((group) => (
                <div key={group.title} className="space-y-1.5">
                  <p className="text-[11px] font-bold text-[#173B56]">
                    {group.title}
                  </p>
                  <div className="grid grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-1.5">
                    {group.symbols.map((sym) => (
                      <button
                        key={sym.id}
                        type="button"
                        disabled={!hasQuestions}
                        title={sym.label}
                        aria-label={`إدراج ${sym.label}`}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onInsertSymbol(sym)}
                        className="min-h-[46px] px-1.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-[#7A4E12] hover:bg-[#7A4E12]/10 flex flex-col items-center justify-center gap-0.5 transition-all duration-150 active:scale-95 disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
                      >
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-quran text-lg font-normal text-[#173B56] leading-tight whitespace-nowrap"
                        >
                          {sym.display}
                        </span>
                        <span className="text-[10px] text-slate-500 leading-tight truncate max-w-full">
                          {sym.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <div className="space-y-3">
                {/* Ruq'ah Text Composer */}
                <div className="p-2.5 sm:p-3 rounded-lg border border-slate-200 bg-white space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#173B56]">
                      منشئ النص بخط الرقعة
                    </span>
                    <button
                      type="button"
                      disabled={!hasQuestions}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() =>
                        onInsertSymbol({
                          insert: '⟪ruqaa:اكتب النص هنا⟫',
                          wrapSelected: ['⟪ruqaa:', '⟫'],
                          cursorOffset: 7,
                        })
                      }
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[#7A4E12]/30 bg-[#7A4E12]/8 hover:bg-[#7A4E12]/15 text-[11px] font-bold text-[#7A4E12] disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                      <span>تحويل النص المحدد للرقعة</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      dir="rtl"
                      value={ruqaaDraft}
                      onChange={(e) => setRuqaaDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleInsertRuqaaDraft();
                        }
                      }}
                      placeholder="اكتب الكلمة أو العبارة المطلوب عرضها بخط الرقعة..."
                      aria-label="نص بخط الرقعة"
                      className="flex-1 min-w-[180px] h-9 px-3 rounded-lg border border-slate-200 bg-[#f7f9fb] text-xs text-[#191c1e] focus:outline-none focus:border-[#7A4E12] focus:bg-white"
                    />
                    <button
                      type="button"
                      disabled={!hasQuestions || !ruqaaDraft.trim()}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={handleInsertRuqaaDraft}
                      className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg bg-[#7A4E12] hover:bg-[#5E3B0C] text-white text-xs font-bold transition-all duration-150 active:scale-95 disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>إدراج بخط الرقعة</span>
                    </button>
                  </div>

                  {/* Live Ruq'ah Calligraphy Preview */}
                  <div className="rounded-lg border border-slate-200/80 bg-[#f7f9fb] px-3 py-2.5 text-center">
                    <span className="block text-[10px] text-slate-500 mb-0.5">
                      معاينة خط الرقعة
                    </span>
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-ruqaa text-xl text-[#173B56] leading-[1.9]"
                    >
                      {ruqaaPreviewText}
                    </p>
                  </div>
                </div>

                {/* Ready-made Ruq'ah Calligraphy Presets */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-[#173B56]">
                    عبارات ونماذج جاهزة لأسئلة الخط والإملاء
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {RUQAA_PRESET_PHRASES.map((phrase) => (
                      <button
                        key={phrase.id}
                        type="button"
                        disabled={!hasQuestions}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() =>
                          onInsertSymbol({
                            insert: phrase.wrapAsRuqaa
                              ? `${formatRuqaaToken(phrase.text)} `
                              : `${phrase.text} `,
                          })
                        }
                        className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:border-[#7A4E12] hover:bg-[#7A4E12]/10 text-start transition-all duration-150 active:scale-[0.99] disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
                      >
                        <span className="block text-[10px] font-bold text-[#7A4E12]">
                          {phrase.label}
                        </span>
                        <span
                          dir="rtl"
                          lang="ar"
                          className={`block text-[#173B56] mt-0.5 ${
                            phrase.wrapAsRuqaa
                              ? 'font-ruqaa text-base leading-[1.8]'
                              : 'text-xs font-bold'
                          }`}
                        >
                          {phrase.text}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
      </div>
    </div>
  );
}
