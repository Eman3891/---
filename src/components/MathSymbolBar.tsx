import { ChevronDown, ChevronUp, Plus, X } from 'lucide-react';
import { useState } from 'react';
import type { NumeralSystem } from '../types/exam';
import { formatNumber } from '../utils/examLogic';
import {
  formatFractionToken,
  formatIntegralToken,
  formatLimitToken,
  formatPowerToken,
  formatRootToken,
  MATH_SYMBOL_CATEGORIES,
  type MathSymbolCategory,
  type MathSymbolItem,
  QUICK_MATH_SYMBOLS,
} from '../utils/mathFormatting';
import { MathText } from './MathText';

interface MathSymbolBarProps {
  activeFieldLabel: string | null;
  isEnglish: boolean;
  numeralSystem: NumeralSystem;
  onInsertSymbol: (
    item: Pick<MathSymbolItem, 'insert' | 'wrapSelected' | 'cursorOffset'>
  ) => void;
  onClose: () => void;
}

export function MathSymbolBar({
  activeFieldLabel,
  isEnglish,
  numeralSystem,
  onInsertSymbol,
  onClose,
}: MathSymbolBarProps) {
  const [activeCategory, setActiveCategory] =
    useState<MathSymbolCategory['id']>('powers_roots');
  const [isMinimized, setIsMinimized] = useState(false);

  // Fraction Builder state
  const [numerator, setNumerator] = useState('');
  const [denominator, setDenominator] = useState('');

  // Extendable Root Builder state
  const [rootIndex, setRootIndex] = useState('');
  const [radicand, setRadicand] = useState('');

  // Power / Exponent Builder state
  const [powerBase, setPowerBase] = useState('');
  const [powerExponent, setPowerExponent] = useState('');

  // Calculus Limit Builder state
  const [limitVar, setLimitVar] = useState('');
  const [limitTarget, setLimitTarget] = useState('');

  // Calculus Definite Integral Builder state
  const [intLower, setIntLower] = useState('');
  const [intUpper, setIntUpper] = useState('');

  const currentCategory =
    MATH_SYMBOL_CATEGORIES.find((cat) => cat.id === activeCategory) ??
    MATH_SYMBOL_CATEGORIES[0];

  const effectiveNumeral: NumeralSystem = isEnglish ? 'western' : numeralSystem;

  function normalizeBuilderInput(
    el: HTMLInputElement,
    rawValue: string
  ): string {
    if (effectiveNumeral !== 'arabic_indic' || !/[0-9]/.test(rawValue)) {
      return rawValue;
    }
    const selStart = el.selectionStart;
    const selEnd = el.selectionEnd;
    const converted = formatNumber(rawValue, 'arabic_indic');
    if (typeof selStart === 'number' && typeof selEnd === 'number') {
      window.requestAnimationFrame(() => {
        if (document.activeElement === el) {
          try {
            el.setSelectionRange(selStart, selEnd);
          } catch {
            // Ignore if selection range not supported
          }
        }
      });
    }
    return converted;
  }

  function resolveItemForLang(sym: MathSymbolItem): MathSymbolItem {
    if (!isEnglish) return sym;
    return {
      ...sym,
      display: sym.displayEn ?? sym.display,
      insert: sym.insertEn ?? sym.insert,
      label: sym.labelEn ?? sym.label,
    };
  }

  function handleInsertFraction() {
    if (!numerator.trim() && !denominator.trim()) return;
    const token = formatFractionToken(
      numerator,
      denominator,
      isEnglish,
      effectiveNumeral
    );
    onInsertSymbol({ insert: token });
    setNumerator('');
    setDenominator('');
  }

  function handleInsertRoot() {
    if (!radicand.trim()) return;
    const token = formatRootToken(
      radicand,
      rootIndex,
      isEnglish,
      effectiveNumeral
    );
    onInsertSymbol({ insert: token });
    setRadicand('');
    setRootIndex('');
  }

  function handleInsertPower() {
    if (!powerBase.trim() && !powerExponent.trim()) return;
    const token = formatPowerToken(
      powerBase,
      powerExponent,
      isEnglish,
      effectiveNumeral
    );
    onInsertSymbol({ insert: token });
    setPowerBase('');
    setPowerExponent('');
  }

  function handleInsertLimit() {
    if (!limitVar.trim() && !limitTarget.trim()) return;
    const token = formatLimitToken(
      limitVar,
      limitTarget,
      isEnglish,
      effectiveNumeral
    );
    onInsertSymbol({ insert: `${token} ` });
    setLimitVar('');
    setLimitTarget('');
  }

  function handleInsertIntegral() {
    if (!intLower.trim() && !intUpper.trim()) {
      onInsertSymbol({ insert: '∫ ' });
      return;
    }
    const token = formatIntegralToken(
      intLower,
      intUpper,
      isEnglish,
      effectiveNumeral
    );
    onInsertSymbol({ insert: `${token} ` });
    setIntLower('');
    setIntUpper('');
  }

  const previewFractionToken = formatFractionToken(
    numerator || (isEnglish ? '3' : '٣'),
    denominator || (isEnglish ? '4' : '٤'),
    isEnglish,
    effectiveNumeral
  );

  const previewRootToken = formatRootToken(
    radicand || (isEnglish ? '25 + x' : '٢٥ + س'),
    rootIndex,
    isEnglish,
    effectiveNumeral
  );

  const previewPowerToken = formatPowerToken(
    powerBase || (isEnglish ? 'x' : 'س'),
    powerExponent || (isEnglish ? '2' : '٢'),
    isEnglish,
    effectiveNumeral
  );

  const previewLimitToken = formatLimitToken(
    limitVar || (isEnglish ? 'x' : 'س'),
    limitTarget || (isEnglish ? '0' : '٠'),
    isEnglish,
    effectiveNumeral
  );

  const previewIntegralToken = formatIntegralToken(
    intLower || (isEnglish ? '0' : '٠'),
    intUpper || (isEnglish ? '2' : '٢'),
    isEnglish,
    effectiveNumeral
  );

  return (
    <div
      dir={isEnglish ? 'ltr' : 'rtl'}
      className="rounded-xl bg-white sm:bg-[#f7f9fb] p-2.5 sm:p-3 space-y-2 sm:space-y-2.5 transition-all duration-150"
      aria-label={
        isEnglish
          ? 'Mathematical symbols and builders bar'
          : 'لوحة إدراج الرموز الرياضية'
      }
    >
      {/* Top Bar: Active Target Indicator + Minimize/Expand + Close */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-2 pb-2 border-b border-slate-200/80">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 text-xs">
          <span className="font-bold text-[#173B56] shrink-0 text-xs sm:text-sm">
            {isEnglish ? 'Math Symbols' : 'شريط الرموز الرياضية'}
          </span>
          <span className="text-slate-300 shrink-0 hidden xs:inline" aria-hidden="true">
            ·
          </span>
          {activeFieldLabel ? (
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#269B91]/10 text-[#006a63] font-bold text-[11px] sm:text-xs truncate max-w-[140px] xs:max-w-[220px] sm:max-w-[360px]"
              title={
                isEnglish
                  ? `Active target field: ${activeFieldLabel}`
                  : `الحقل المستهدف: ${activeFieldLabel}`
              }
            >
              <span className="truncate">
                {isEnglish
                  ? `Target: ${activeFieldLabel}`
                  : `الهدف: ${activeFieldLabel}`}
              </span>
            </span>
          ) : (
            <span className="text-slate-500 text-[11px] sm:text-xs truncate hidden xs:inline">
              {isEnglish
                ? 'Click in any field or insert directly'
                : 'اضغط داخل أي حقل للإدراج فيه مباشرة'}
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
                ? isEnglish
                  ? 'Expand full panel'
                  : 'توسيع اللوحة الكاملة'
                : isEnglish
                  ? 'Minimize panel'
                  : 'طي اللوحة (الرموز السريعة فقط)'
            }
            aria-label={
              isMinimized
                ? isEnglish
                  ? 'Expand panel'
                  : 'توسيع اللوحة'
                : isEnglish
                  ? 'Minimize panel'
                  : 'طي اللوحة'
            }
            className="hidden lg:inline-flex h-7 px-2 items-center gap-1 rounded-lg border border-slate-200 bg-white text-[#173B56] hover:border-[#269B91] text-[11px] font-bold transition-colors cursor-pointer"
          >
            <span>
              {isMinimized
                ? isEnglish
                  ? 'Expand'
                  : 'توسيع'
                : isEnglish
                  ? 'Minimize'
                  : 'طي'}
            </span>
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
            aria-label={
              isEnglish ? 'Close math panel' : 'إغلاق لوحة الرموز الرياضية'
            }
            className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-[#ba1a1a] hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Quick Access Strip */}
      <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto pb-1 scrollbar-hidden">
        <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap shrink-0 me-0.5">
          {isEnglish ? 'Quick:' : 'سريع:'}
        </span>
        {QUICK_MATH_SYMBOLS.map((rawSym) => {
          const sym = resolveItemForLang(rawSym);
          return (
            <button
              key={sym.id}
              type="button"
              title={sym.label}
              aria-label={
                isEnglish
                  ? `Insert ${sym.label} (${sym.display})`
                  : `إدراج ${sym.label} (${sym.display})`
              }
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onInsertSymbol(sym)}
              className="h-8 min-w-[34px] sm:min-w-[36px] px-2 rounded-lg border border-slate-200 bg-white hover:border-[#269B91] hover:bg-[#269B91]/10 text-sm font-bold text-[#173B56] transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {!isEnglish && (sym.display === '∫' || sym.display === '∮') ? (
                <span className="inline-block" style={{ transform: 'scaleX(-1)' }}>
                  {sym.display}
                </span>
              ) : (
                sym.display
              )}
            </button>
          );
        })}
      </div>

      <div className={isMinimized ? 'hidden lg:block space-y-2 sm:space-y-2.5' : 'space-y-2 sm:space-y-2.5'}>
          {/* Category Tabs */}
          <div
            role="tablist"
            aria-label={
              isEnglish ? 'Math symbol categories' : 'فئات الرموز الرياضية'
            }
            className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto scrollbar-hidden"
          >
            {MATH_SYMBOL_CATEGORIES.map((cat) => {
              const isActive = cat.id === activeCategory;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`h-7.5 sm:h-8 px-2.5 sm:px-3 rounded-md text-[11px] sm:text-xs font-bold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#173B56] shadow-xs'
                      : 'text-slate-600 hover:text-[#173B56]'
                  }`}
                >
                  {isEnglish ? cat.labelEn : cat.label}
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          {activeCategory === 'powers_roots' ? (
            <div className="space-y-2 sm:space-y-2.5 pt-0.5">
              {/* 1. Fraction Builder */}
              <div className="p-2 sm:p-2.5 rounded-lg border border-slate-200 bg-white flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="text-xs font-bold text-[#173B56] min-w-[70px] sm:min-w-[82px] shrink-0">
                  {isEnglish ? 'Fraction:' : 'منشئ الكسر:'}
                </span>
            <input
              type="text"
              dir={isEnglish ? 'ltr' : 'rtl'}
              value={numerator}
              onChange={(e) =>
                setNumerator(normalizeBuilderInput(e.currentTarget, e.target.value))
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleInsertFraction();
                }
              }}
              placeholder={isEnglish ? 'Numerator (3)' : 'البسط (٣)'}
              aria-label={isEnglish ? 'Numerator' : 'بسط الكسر'}
              className="flex-1 min-w-[55px] max-w-[110px] h-8 px-2 rounded-lg border border-slate-200 bg-[#f7f9fb] text-xs text-center text-[#191c1e] focus:outline-none focus:border-[#269B91] focus:bg-white"
            />
            <span className="text-sm font-bold text-slate-400 shrink-0" aria-hidden="true">
              ÷
            </span>
            <input
              type="text"
              dir={isEnglish ? 'ltr' : 'rtl'}
              value={denominator}
              onChange={(e) =>
                setDenominator(
                  normalizeBuilderInput(e.currentTarget, e.target.value)
                )
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleInsertFraction();
                }
              }}
              placeholder={isEnglish ? 'Denominator (4)' : 'المقام (٤)'}
              aria-label={isEnglish ? 'Denominator' : 'مقام الكسر'}
              className="flex-1 min-w-[55px] max-w-[110px] h-8 px-2 rounded-lg border border-slate-200 bg-[#f7f9fb] text-xs text-center text-[#191c1e] focus:outline-none focus:border-[#269B91] focus:bg-white"
            />
            <div
              className="h-8 min-w-[40px] px-2 rounded-lg border border-slate-200/80 bg-[#f7f9fb] inline-flex items-center justify-center text-sm font-bold text-[#173B56] shrink-0"
              title={isEnglish ? 'Live fraction preview' : 'معاينة الكسر'}
            >
              <MathText
                text={previewFractionToken}
                isEnglish={isEnglish}
                numeralSystem={effectiveNumeral}
              />
            </div>
            <button
              type="button"
              disabled={!numerator.trim() && !denominator.trim()}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleInsertFraction}
              className="ms-auto h-8 px-2.5 sm:px-3 inline-flex items-center gap-1 rounded-lg bg-[#269B91] hover:bg-[#006a63] text-white text-[11px] sm:text-xs font-bold transition-all duration-150 active:scale-95 disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEnglish ? 'Insert' : 'إدراج كسر'}</span>
            </button>
          </div>

          {/* 2. Extendable Root Builder */}
          <div className="p-2 sm:p-2.5 rounded-lg border border-slate-200 bg-white flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="text-xs font-bold text-[#173B56] min-w-[70px] sm:min-w-[82px] shrink-0">
              {isEnglish ? 'Root:' : 'منشئ الجذر:'}
            </span>
            <input
              type="text"
              dir={isEnglish ? 'ltr' : 'rtl'}
              value={rootIndex}
              onChange={(e) =>
                setRootIndex(normalizeBuilderInput(e.currentTarget, e.target.value))
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleInsertRoot();
                }
              }}
              placeholder={isEnglish ? 'Index (opt.)' : 'الدرجة (اختياري)'}
              aria-label={
                isEnglish
                  ? 'Root index (optional, e.g. 3 for cube root)'
                  : 'درجة الجذر (اختياري مثل ٣ للتكعيبي)'
              }
              className="w-20 sm:w-24 h-8 px-2 rounded-lg border border-slate-200 bg-[#f7f9fb] text-xs text-center text-[#191c1e] focus:outline-none focus:border-[#269B91] focus:bg-white"
            />
            <input
              type="text"
              dir={isEnglish ? 'ltr' : 'rtl'}
              value={radicand}
              onChange={(e) =>
                setRadicand(normalizeBuilderInput(e.currentTarget, e.target.value))
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleInsertRoot();
                }
              }}
              placeholder={
                isEnglish ? 'Under root (25 + x)' : 'ما تحت الجذر (٢٥ + س)'
              }
              aria-label={isEnglish ? 'Value under root' : 'ما تحت الجذر'}
              className="flex-1 min-w-[90px] h-8 px-2 rounded-lg border border-slate-200 bg-[#f7f9fb] text-xs text-[#191c1e] focus:outline-none focus:border-[#269B91] focus:bg-white"
            />
            <div
              className="h-8 min-w-[44px] px-2 rounded-lg border border-slate-200/80 bg-[#f7f9fb] inline-flex items-center justify-center text-sm font-bold text-[#173B56] shrink-0"
              title={
                isEnglish ? 'Live extendable root preview' : 'معاينة الجذر الممتد'
              }
            >
              <MathText
                text={previewRootToken}
                isEnglish={isEnglish}
                numeralSystem={effectiveNumeral}
              />
            </div>
            <button
              type="button"
              disabled={!radicand.trim()}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleInsertRoot}
              className="ms-auto h-8 px-2.5 sm:px-3 inline-flex items-center gap-1 rounded-lg bg-[#269B91] hover:bg-[#006a63] text-white text-[11px] sm:text-xs font-bold transition-all duration-150 active:scale-95 disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEnglish ? 'Insert' : 'إدراج جذر'}</span>
            </button>
          </div>

          {/* 3. Exponent / Power Builder */}
          <div className="p-2 sm:p-2.5 rounded-lg border border-slate-200 bg-white flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="text-xs font-bold text-[#173B56] min-w-[70px] sm:min-w-[82px] shrink-0">
              {isEnglish ? 'Exponent:' : 'منشئ الأس:'}
            </span>
            <input
              type="text"
              dir={isEnglish ? 'ltr' : 'rtl'}
              value={powerBase}
              onChange={(e) =>
                setPowerBase(normalizeBuilderInput(e.currentTarget, e.target.value))
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleInsertPower();
                }
              }}
              placeholder={isEnglish ? 'Base (x)' : 'الأساس (س)'}
              aria-label={isEnglish ? 'Base' : 'الأساس'}
              className="flex-1 min-w-[55px] max-w-[110px] h-8 px-2 rounded-lg border border-slate-200 bg-[#f7f9fb] text-xs text-center text-[#191c1e] focus:outline-none focus:border-[#269B91] focus:bg-white"
            />
            <span className="text-xs font-bold text-slate-400 shrink-0" aria-hidden="true">
              ^
            </span>
            <input
              type="text"
              dir={isEnglish ? 'ltr' : 'rtl'}
              value={powerExponent}
              onChange={(e) =>
                setPowerExponent(
                  normalizeBuilderInput(e.currentTarget, e.target.value)
                )
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleInsertPower();
                }
              }}
              placeholder={isEnglish ? 'Power (2)' : 'الأس (٢)'}
              aria-label={isEnglish ? 'Exponent' : 'الأس'}
              className="flex-1 min-w-[55px] max-w-[110px] h-8 px-2 rounded-lg border border-slate-200 bg-[#f7f9fb] text-xs text-center text-[#191c1e] focus:outline-none focus:border-[#269B91] focus:bg-white"
            />
            <div
              className="h-8 min-w-[40px] px-2 rounded-lg border border-slate-200/80 bg-[#f7f9fb] inline-flex items-center justify-center text-sm font-bold text-[#173B56] shrink-0"
              title={isEnglish ? 'Live power preview' : 'معاينة الأس'}
            >
              <MathText
                text={previewPowerToken}
                isEnglish={isEnglish}
                numeralSystem={effectiveNumeral}
              />
            </div>
            <button
              type="button"
              disabled={!powerBase.trim() && !powerExponent.trim()}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleInsertPower}
              className="ms-auto h-8 px-2.5 sm:px-3 inline-flex items-center gap-1 rounded-lg bg-[#269B91] hover:bg-[#006a63] text-white text-[11px] sm:text-xs font-bold transition-all duration-150 active:scale-95 disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEnglish ? 'Insert' : 'إدراج أس'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2 sm:space-y-2.5">
          <div className="grid grid-cols-6 xs:grid-cols-7 sm:grid-cols-8 md:grid-cols-9 lg:grid-cols-10 gap-1 sm:gap-1.5">
            {currentCategory.symbols.map((rawSym) => {
              const sym = resolveItemForLang(rawSym);
              return (
                <button
                  key={sym.id}
                  type="button"
                  title={sym.label}
                  aria-label={
                    isEnglish ? `Insert ${sym.label}` : `إدراج ${sym.label}`
                  }
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onInsertSymbol(sym)}
                  className="h-8 sm:h-9 px-1 rounded-lg border border-slate-200 bg-white hover:border-[#269B91] hover:bg-[#269B91]/10 text-xs sm:text-sm font-bold text-[#173B56] flex items-center justify-center transition-all duration-150 active:scale-95 cursor-pointer"
                >
                  {!isEnglish && (sym.display === '∫' || sym.display === '∮') ? (
                    <span
                      className="inline-block"
                      style={{ transform: 'scaleX(-1)' }}
                    >
                      {sym.display}
                    </span>
                  ) : (
                    sym.display
                  )}
                </button>
              );
            })}
          </div>

          {activeCategory === 'calculus' && (
            <div className="space-y-2 pt-2 border-t border-slate-200/80">
              {/* Limit Builder (نها س ← أ / lim x → a) */}
              <div className="p-2 sm:p-2.5 rounded-lg border border-slate-200 bg-white flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="text-xs font-bold text-[#173B56] min-w-[70px] sm:min-w-[82px] shrink-0">
                  {isEnglish ? 'Limit:' : 'منشئ النهاية:'}
                </span>
                <input
                  type="text"
                  dir={isEnglish ? 'ltr' : 'rtl'}
                  value={limitVar}
                  onChange={(e) =>
                    setLimitVar(
                      normalizeBuilderInput(e.currentTarget, e.target.value)
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleInsertLimit();
                    }
                  }}
                  placeholder={isEnglish ? 'Var (x)' : 'المتغير (س)'}
                  aria-label={isEnglish ? 'Limit variable' : 'متغير النهاية'}
                  className="w-18 sm:w-22 h-8 px-2 rounded-lg border border-slate-200 bg-[#f7f9fb] text-xs text-center text-[#191c1e] focus:outline-none focus:border-[#269B91] focus:bg-white"
                />
                <span className="text-xs font-bold text-slate-500 shrink-0" aria-hidden="true">
                  {isEnglish ? '→' : '←'}
                </span>
                <input
                  type="text"
                  dir={isEnglish ? 'ltr' : 'rtl'}
                  value={limitTarget}
                  onChange={(e) =>
                    setLimitTarget(
                      normalizeBuilderInput(e.currentTarget, e.target.value)
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleInsertLimit();
                    }
                  }}
                  placeholder={isEnglish ? 'Target (0 / ∞)' : 'يؤول إلى (٠ / ∞)'}
                  aria-label={
                    isEnglish ? 'Limit target value' : 'القيمة التي يؤول إليها'
                  }
                  className="flex-1 min-w-[70px] max-w-[130px] h-8 px-2 rounded-lg border border-slate-200 bg-[#f7f9fb] text-xs text-center text-[#191c1e] focus:outline-none focus:border-[#269B91] focus:bg-white"
                />
                <div
                  className="h-8 min-w-[44px] px-2 rounded-lg border border-slate-200/80 bg-[#f7f9fb] inline-flex items-center justify-center text-xs font-bold text-[#173B56] shrink-0"
                  title={isEnglish ? 'Live limit preview' : 'معاينة النهاية'}
                >
                  <MathText
                    text={previewLimitToken}
                    isEnglish={isEnglish}
                    numeralSystem={effectiveNumeral}
                  />
                </div>
                <button
                  type="button"
                  disabled={!limitVar.trim() && !limitTarget.trim()}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleInsertLimit}
                  className="ms-auto h-8 px-2.5 sm:px-3 inline-flex items-center gap-1 rounded-lg bg-[#269B91] hover:bg-[#006a63] text-white text-[11px] sm:text-xs font-bold transition-all duration-150 active:scale-95 disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEnglish ? 'Insert' : 'إدراج نهاية'}</span>
                </button>
              </div>

              {/* Definite Integral Builder */}
              <div className="p-2 sm:p-2.5 rounded-lg border border-slate-200 bg-white flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="text-xs font-bold text-[#173B56] min-w-[70px] sm:min-w-[82px] shrink-0">
                  {isEnglish ? 'Integral:' : 'تكامل محدود:'}
                </span>
                <input
                  type="text"
                  dir={isEnglish ? 'ltr' : 'rtl'}
                  value={intLower}
                  onChange={(e) =>
                    setIntLower(
                      normalizeBuilderInput(e.currentTarget, e.target.value)
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleInsertIntegral();
                    }
                  }}
                  placeholder={isEnglish ? 'Lower (0)' : 'من الأسفل (٠)'}
                  aria-label={isEnglish ? 'Lower bound' : 'الحد السفلي للتكامل'}
                  className="flex-1 min-w-[55px] max-w-[110px] h-8 px-2 rounded-lg border border-slate-200 bg-[#f7f9fb] text-xs text-center text-[#191c1e] focus:outline-none focus:border-[#269B91] focus:bg-white"
                />
                <span className="text-xs font-bold text-slate-400 shrink-0" aria-hidden="true">
                  {isEnglish ? 'to' : 'إلى'}
                </span>
                <input
                  type="text"
                  dir={isEnglish ? 'ltr' : 'rtl'}
                  value={intUpper}
                  onChange={(e) =>
                    setIntUpper(
                      normalizeBuilderInput(e.currentTarget, e.target.value)
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleInsertIntegral();
                    }
                  }}
                  placeholder={isEnglish ? 'Upper (2 / π)' : 'إلى الأعلى (٢ / π)'}
                  aria-label={isEnglish ? 'Upper bound' : 'الحد العلوي للتكامل'}
                  className="flex-1 min-w-[55px] max-w-[110px] h-8 px-2 rounded-lg border border-slate-200 bg-[#f7f9fb] text-xs text-center text-[#191c1e] focus:outline-none focus:border-[#269B91] focus:bg-white"
                />
                <div
                  className="h-8 min-w-[40px] px-2 rounded-lg border border-slate-200/80 bg-[#f7f9fb] inline-flex items-center justify-center text-sm font-bold text-[#173B56] shrink-0"
                  title={
                    isEnglish ? 'Live integral preview' : 'معاينة التكامل المحدود'
                  }
                >
                  <MathText
                    text={previewIntegralToken}
                    isEnglish={isEnglish}
                    numeralSystem={effectiveNumeral}
                  />
                </div>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleInsertIntegral}
                  className="ms-auto h-8 px-2.5 sm:px-3 inline-flex items-center gap-1 rounded-lg bg-[#269B91] hover:bg-[#006a63] text-white text-[11px] sm:text-xs font-bold transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEnglish ? 'Insert' : 'إدراج تكامل'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
}
