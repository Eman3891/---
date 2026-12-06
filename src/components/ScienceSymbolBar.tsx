import { Atom, ChevronDown, ChevronUp, Dna, FlaskConical, Plus, X } from 'lucide-react';
import { useState } from 'react';
import type { NumeralSystem } from '../types/exam';
import type { MathSymbolItem } from '../utils/mathFormatting';
import {
  formatScienceFormulaToken,
  QUICK_SCIENCE_SYMBOLS,
  SCIENCE_SYMBOL_CATEGORIES,
  type ScienceCategoryId,
} from '../utils/scienceFormatting';
import { MathText } from './MathText';

interface ScienceSymbolBarProps {
  activeFieldLabel: string | null;
  numeralSystem: NumeralSystem;
  onInsertSymbol: (
    item: Pick<MathSymbolItem, 'insert' | 'wrapSelected' | 'cursorOffset'>
  ) => void;
  onClose: () => void;
}

const CATEGORY_ICONS: Record<ScienceCategoryId, typeof FlaskConical> = {
  chemistry: FlaskConical,
  physics: Atom,
  biology: Dna,
};

export function ScienceSymbolBar({
  activeFieldLabel,
  numeralSystem,
  onInsertSymbol,
  onClose,
}: ScienceSymbolBarProps) {
  const [activeCategory, setActiveCategory] =
    useState<ScienceCategoryId>('chemistry');
  const [isMinimized, setIsMinimized] = useState(false);

  // Formula / Isotope / Unit exponent builder
  const [formulaBase, setFormulaBase] = useState('');
  const [formulaSub, setFormulaSub] = useState('');
  const [formulaSup, setFormulaSup] = useState('');

  const currentCategory =
    SCIENCE_SYMBOL_CATEGORIES.find((cat) => cat.id === activeCategory) ??
    SCIENCE_SYMBOL_CATEGORIES[0];

  const previewFormula = formatScienceFormulaToken(
    formulaBase || (activeCategory === 'physics' ? 'م/ث' : 'SO'),
    formulaSub || (activeCategory === 'physics' ? '' : '4'),
    formulaSup || (activeCategory === 'physics' ? '2' : '2-')
  );

  function handleInsertFormula() {
    if (!formulaBase.trim() && !formulaSub.trim() && !formulaSup.trim()) return;
    const token = formatScienceFormulaToken(formulaBase, formulaSub, formulaSup);
    onInsertSymbol({ insert: token });
    setFormulaBase('');
    setFormulaSub('');
    setFormulaSup('');
  }

  return (
    <div
      dir="rtl"
      className="rounded-xl bg-white sm:bg-[#f7f9fb] p-2.5 sm:p-3 space-y-2 sm:space-y-2.5 transition-all duration-150"
      aria-label="لوحة إدراج الرموز العلمية للكيمياء والفيزياء والأحياء"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-2 pb-2 border-b border-slate-200/80">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 text-xs">
          <span className="font-bold text-[#173B56] shrink-0 text-xs sm:text-sm">
            شريط الرموز العلمية
          </span>
          <span className="text-slate-300 shrink-0 hidden xs:inline" aria-hidden="true">
            ·
          </span>
          {activeFieldLabel ? (
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#269B91]/10 text-[#006a63] font-bold text-[11px] sm:text-xs truncate max-w-[140px] xs:max-w-[220px] sm:max-w-[360px]"
              title={`الحقل المستهدف: ${activeFieldLabel}`}
            >
              <span className="truncate">الهدف: {activeFieldLabel}</span>
            </span>
          ) : (
            <span className="text-slate-500 text-[11px] sm:text-xs truncate hidden xs:inline">
              اضغط داخل أي حقل للإدراج فيه مباشرة
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setIsMinimized((prev) => !prev)}
            title={isMinimized ? 'توسيع اللوحة الكاملة' : 'طي اللوحة (الرموز السريعة فقط)'}
            aria-label={isMinimized ? 'توسيع اللوحة' : 'طي اللوحة'}
            className="hidden lg:inline-flex h-7 px-2 items-center gap-1 rounded-lg border border-slate-200 bg-white text-[#173B56] hover:border-[#269B91] text-[11px] font-bold transition-colors cursor-pointer"
          >
            <span>{isMinimized ? 'توسيع' : 'طي'}</span>
            {isMinimized ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#269B91]" aria-hidden="true" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-[#269B91]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
            aria-label="إغلاق لوحة الرموز العلمية"
            className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-[#ba1a1a] hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Quick Strip */}
      <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto pb-1 scrollbar-hidden">
        <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap shrink-0 me-0.5">
          سريع:
        </span>
        {QUICK_SCIENCE_SYMBOLS.map((sym) => (
          <button
            key={sym.id}
            type="button"
            title={sym.label}
            aria-label={`إدراج ${sym.label} (${sym.display})`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsertSymbol(sym)}
            className="h-8 min-w-[36px] px-2 rounded-lg border border-slate-200 bg-white hover:border-[#269B91] hover:bg-[#269B91]/10 text-xs sm:text-sm font-bold text-[#173B56] transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {sym.display}
          </button>
        ))}
      </div>

      <div className={isMinimized ? 'hidden lg:block space-y-2 sm:space-y-2.5' : 'space-y-2 sm:space-y-2.5'}>
          {/* Subject Category Tabs */}
          <div
            role="tablist"
            aria-label="أقسام الرموز العلمية"
            className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded-lg"
          >
            {SCIENCE_SYMBOL_CATEGORIES.map((cat) => {
              const isActive = cat.id === activeCategory;
              const Icon = CATEGORY_ICONS[cat.id];
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`h-8 px-2.5 rounded-md text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all duration-150 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#173B56] shadow-xs'
                      : 'text-slate-600 hover:text-[#173B56]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0 text-[#269B91]" aria-hidden="true" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* Groups inside Selected Science Subject */}
          <div className="space-y-2.5 max-h-[42vh] overflow-y-auto pe-0.5">
            {currentCategory.groups.map((group) => (
              <div key={group.title} className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#173B56]">
                  {group.title}
                </p>
                <div className="grid grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-1.5">
                  {group.symbols.map((sym) => (
                    <button
                      key={sym.id}
                      type="button"
                      title={sym.label}
                      aria-label={`إدراج ${sym.label}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onInsertSymbol(sym)}
                      className="min-h-[40px] px-1.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-[#269B91] hover:bg-[#269B91]/10 flex flex-col items-center justify-center gap-0.5 transition-all duration-150 active:scale-95 cursor-pointer"
                    >
                      <span className="text-xs sm:text-sm font-bold text-[#173B56] leading-tight whitespace-nowrap">
                        {sym.display}
                      </span>
                      <span className="text-[10px] text-slate-500 leading-tight truncate max-w-full">
                        {sym.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {/* Quick Chemical Formula / Subscript & Charge Builder */}
            <div className="p-2 sm:p-2.5 rounded-lg border border-slate-200 bg-white flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="text-xs font-bold text-[#173B56] shrink-0">
                منشئ الصيغة / الأس:
              </span>
              <input
                type="text"
                dir="auto"
                value={formulaBase}
                onChange={(e) => setFormulaBase(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleInsertFormula();
                  }
                }}
                placeholder={activeCategory === 'physics' ? 'الرمز (م/ث)' : 'العنصر (SO)'}
                aria-label="الرمز أو العنصر"
                className="flex-1 min-w-[75px] max-w-[115px] h-8 px-2 rounded-lg border border-slate-200 bg-[#f7f9fb] text-xs text-center text-[#191c1e] focus:outline-none focus:border-[#269B91] focus:bg-white"
              />
              <input
                type="text"
                dir="ltr"
                value={formulaSub}
                onChange={(e) => setFormulaSub(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleInsertFormula();
                  }
                }}
                placeholder="سفلي (4)"
                aria-label="الرقم السفلي"
                className="w-20 h-8 px-2 rounded-lg border border-slate-200 bg-[#f7f9fb] text-xs text-center text-[#191c1e] focus:outline-none focus:border-[#269B91] focus:bg-white"
              />
              <input
                type="text"
                dir="ltr"
                value={formulaSup}
                onChange={(e) => setFormulaSup(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleInsertFormula();
                  }
                }}
                placeholder="علوي/شحنة (2-)"
                aria-label="الأس أو الشحنة"
                className="w-28 h-8 px-2 rounded-lg border border-slate-200 bg-[#f7f9fb] text-xs text-center text-[#191c1e] focus:outline-none focus:border-[#269B91] focus:bg-white"
              />
              <div
                className="h-8 min-w-[48px] px-2 rounded-lg border border-slate-200/80 bg-[#f7f9fb] inline-flex items-center justify-center text-sm font-bold text-[#173B56] shrink-0"
                title="معاينة الصيغة"
              >
                <MathText
                  text={previewFormula}
                  isEnglish={false}
                  numeralSystem={numeralSystem}
                />
              </div>
              <button
                type="button"
                disabled={!formulaBase.trim() && !formulaSub.trim() && !formulaSup.trim()}
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleInsertFormula}
                className="ms-auto h-8 px-2.5 sm:px-3 inline-flex items-center gap-1 rounded-lg bg-[#269B91] hover:bg-[#006a63] text-white text-[11px] sm:text-xs font-bold transition-all duration-150 active:scale-95 disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إدراج</span>
              </button>
            </div>
          </div>
      </div>
    </div>
  );
}
