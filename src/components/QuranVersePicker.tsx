import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Loader2,
  Minus,
  Plus,
  PlusCircle,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { NumeralSystem } from '../types/exam';
import { formatNumber } from '../utils/examLogic';

export interface QuranSurahMeta {
  number: number;
  name: string;
  englishName: string;
  numberOfAyahs: number;
  revelationType: string;
}

interface QuranAyahItem {
  numberInSurah: number;
  text: string;
}

interface QuranVersePickerProps {
  activeFieldLabel: string | null;
  hasQuestions: boolean;
  numeralSystem: NumeralSystem;
  onInsertVerse: (formattedText: string) => void;
  onCreateVerseQuestion: (promptTitle: string, verseText: string) => void;
  onClose: () => void;
}

const BASMALAH_UTHMANI = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
let clientCachedSurahs: QuranSurahMeta[] | null = null;

function normalizeArabicForSearch(value: string): string {
  return value
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function cleanSurahTitleForCitation(rawName: string): string {
  const withoutTashkeel = rawName
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/ٱ/g, 'ا')
    .trim();
  return withoutTashkeel.replace(/^سورة\s+/u, '').trim() || withoutTashkeel;
}

export function QuranVersePicker({
  activeFieldLabel,
  hasQuestions,
  numeralSystem,
  onInsertVerse,
  onCreateVerseQuestion,
  onClose,
}: QuranVersePickerProps) {
  const [surahs, setSurahs] = useState<QuranSurahMeta[]>(
    () => clientCachedSurahs ?? []
  );
  const [loadingSurahs, setLoadingSurahs] = useState(!clientCachedSurahs);
  const [surahQuery, setSurahQuery] = useState('');
  const [selectedSurahNum, setSelectedSurahNum] = useState<number>(1);
  const [fromAyah, setFromAyah] = useState<number>(1);
  const [toAyah, setToAyah] = useState<number>(1);
  const [useRange, setUseRange] = useState(false);
  const [includeAyahNumbers, setIncludeAyahNumbers] = useState(true);
  const [includeCitation, setIncludeCitation] = useState(true);
  const [includeBasmalah, setIncludeBasmalah] = useState(false);

  const [fetchedAyahs, setFetchedAyahs] = useState<QuranAyahItem[]>([]);
  const [fetchedSurahName, setFetchedSurahName] = useState<string>('');
  const [loadingAyahs, setLoadingAyahs] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fetchNonce, setFetchNonce] = useState(0);
  const [isMinimized, setIsMinimized] = useState(false);

  useEffect(() => {
    if (clientCachedSurahs && clientCachedSurahs.length > 0) {
      setSurahs(clientCachedSurahs);
      setLoadingSurahs(false);
      return;
    }

    let cancelled = false;
    setLoadingSurahs(true);
    fetch('/api/quran/surahs')
      .then(async (res) => {
        const data = (await res.json()) as {
          surahs?: QuranSurahMeta[];
          error?: string;
        };
        if (!res.ok || !Array.isArray(data.surahs)) {
          throw new Error(data.error || 'تعذر تحميل قائمة السور القرآنية.');
        }
        return data.surahs;
      })
      .then((list) => {
        if (cancelled) return;
        clientCachedSurahs = list;
        setSurahs(list);
        setLoadingSurahs(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadingSurahs(false);
        setErrorMessage(
          err instanceof Error ? err.message : 'تعذر تحميل قائمة السور القرآنية.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedSurah = useMemo(
    () => surahs.find((s) => s.number === selectedSurahNum) ?? null,
    [surahs, selectedSurahNum]
  );

  const maxAyahs = selectedSurah?.numberOfAyahs ?? 286;

  const filteredSurahs = useMemo(() => {
    const q = normalizeArabicForSearch(surahQuery);
    if (!q) return surahs;
    return surahs.filter((s) => {
      const normalizedName = normalizeArabicForSearch(s.name);
      const cleanTitle = cleanSurahTitleForCitation(s.name);
      return (
        normalizedName.includes(q) ||
        normalizeArabicForSearch(cleanTitle).includes(q) ||
        s.englishName.toLowerCase().includes(q) ||
        String(s.number) === q ||
        formatNumber(s.number, 'arabic_indic') === q
      );
    });
  }, [surahs, surahQuery]);

  useEffect(() => {
    if (filteredSurahs.length === 1 && filteredSurahs[0].number !== selectedSurahNum) {
      const only = filteredSurahs[0];
      setSelectedSurahNum(only.number);
      setFromAyah(1);
      setToAyah(1);
    }
  }, [filteredSurahs, selectedSurahNum]);

  function handleSelectSurah(nextNum: number) {
    const target = surahs.find((s) => s.number === nextNum);
    const max = target?.numberOfAyahs ?? 286;
    setSelectedSurahNum(nextNum);
    setFromAyah((prev) => Math.max(1, Math.min(max, prev)));
    setToAyah((prev) => Math.max(1, Math.min(max, prev)));
    if (nextNum === 1 || nextNum === 9) {
      setIncludeBasmalah(false);
    }
  }

  const effectiveFrom = Math.max(1, Math.min(maxAyahs, fromAyah));
  const effectiveTo = useRange
    ? Math.max(effectiveFrom, Math.min(maxAyahs, Math.min(effectiveFrom + 29, toAyah)))
    : effectiveFrom;

  useEffect(() => {
    const controller = new AbortController();
    setLoadingAyahs(true);
    setErrorMessage(null);

    const params = new URLSearchParams({
      surah: String(selectedSurahNum),
      from: String(effectiveFrom),
      to: String(effectiveTo),
    });

    fetch(`/api/quran/ayahs?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          surahName?: string;
          ayahs?: QuranAyahItem[];
          error?: string;
        };
        if (!res.ok || !Array.isArray(data.ayahs)) {
          throw new Error(data.error || 'تعذر جلب الآية الكريمة.');
        }
        return data;
      })
      .then((data) => {
        setFetchedAyahs(data.ayahs ?? []);
        setFetchedSurahName(data.surahName ?? selectedSurah?.name ?? '');
        setLoadingAyahs(false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setLoadingAyahs(false);
        setFetchedAyahs([]);
        setErrorMessage(
          err instanceof Error ? err.message : 'تعذر جلب نص الآية الكريمة.'
        );
      });

    return () => controller.abort();
  }, [selectedSurahNum, effectiveFrom, effectiveTo, fetchNonce, selectedSurah?.name]);

  const formattedVerse = useMemo(() => {
    if (fetchedAyahs.length === 0) return '';

    const joinedAyahs = fetchedAyahs
      .map((ayah) =>
        includeAyahNumbers
          ? `${ayah.text} ﴿${formatNumber(ayah.numberInSurah, 'arabic_indic')}﴾`.replace(
              `﴿${formatNumber(ayah.numberInSurah, 'arabic_indic')}﴾`,
              `۝${formatNumber(ayah.numberInSurah, 'arabic_indic')}`
            )
          : ayah.text
      )
      .join(' ');

    const shouldPrependBasmalah =
      includeBasmalah && selectedSurahNum !== 1 && selectedSurahNum !== 9;
    const bodyText = shouldPrependBasmalah
      ? `${BASMALAH_UTHMANI} ${joinedAyahs}`
      : joinedAyahs;

    const wrapped = `﴿ ${bodyText} ﴾`;
    if (!includeCitation) return wrapped;

    const rawSurahLabel = selectedSurah?.name || fetchedSurahName;
    const surahTitle = cleanSurahTitleForCitation(rawSurahLabel);
    const ayahRef =
      effectiveTo > effectiveFrom
        ? `${formatNumber(effectiveFrom, numeralSystem)}-${formatNumber(effectiveTo, numeralSystem)}`
        : formatNumber(effectiveFrom, numeralSystem);

    return surahTitle ? `${wrapped} [${surahTitle}: ${ayahRef}]` : wrapped;
  }, [
    fetchedAyahs,
    fetchedSurahName,
    selectedSurah,
    selectedSurahNum,
    includeAyahNumbers,
    includeCitation,
    includeBasmalah,
    effectiveFrom,
    effectiveTo,
    numeralSystem,
  ]);

  return (
    <div
      dir="rtl"
      className="rounded-xl bg-white sm:bg-[#f7f9fb] p-3 sm:p-4 space-y-3"
      aria-label="إدراج آيات قرآنية بالرسم العثماني"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 text-[#006a63] shrink-0" aria-hidden="true" />
          <span className="font-bold text-xs sm:text-sm text-[#173B56] truncate">
            آيات قرآنية بالرسم العثماني
          </span>
          {activeFieldLabel && (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-[#269B91]/10 text-[#006a63] font-bold text-[11px] truncate max-w-[240px]">
              الهدف: {activeFieldLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setIsMinimized((prev) => !prev)}
            title={isMinimized ? 'توسيع نافذة الآيات' : 'طي نافذة الآيات'}
            aria-label={isMinimized ? 'توسيع النافذة' : 'طي النافذة'}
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
            aria-label="إغلاق نافذة الآيات القرآنية"
            className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-[#ba1a1a] hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {isMinimized && (
        <div className="hidden lg:flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="min-w-0 text-xs text-[#173B56] font-bold truncate">
            {selectedSurah
              ? `${cleanSurahTitleForCitation(selectedSurah.name)} · آية ${formatNumber(effectiveFrom, numeralSystem)}${effectiveTo > effectiveFrom ? `-${formatNumber(effectiveTo, numeralSystem)}` : ''}`
              : 'الآية المحددة جاهزة للإدراج'}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={!formattedVerse || loadingAyahs}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (!formattedVerse) return;
                onCreateVerseQuestion('قال الله تعالى :-', formattedVerse);
              }}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#173B56]/25 bg-white hover:border-[#173B56] text-[11px] font-bold text-[#173B56] disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5 text-[#269B91]" aria-hidden="true" />
              <span>كسؤال</span>
            </button>
            <button
              type="button"
              disabled={!formattedVerse || loadingAyahs || !hasQuestions}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (!formattedVerse) return;
                onInsertVerse(formattedVerse);
              }}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#006a63] hover:bg-[#173B56] text-white text-[11px] font-bold disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>إدراج</span>
            </button>
          </div>
        </div>
      )}

      <div className={isMinimized ? 'hidden lg:block space-y-3' : 'space-y-3'}>

      {/* Surah & Ayah Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
        {/* Surah Search + Dropdown */}
        <div className="sm:col-span-6 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="quran-surah-select"
              className="text-xs font-bold text-[#173B56]"
            >
              اسم السورة
            </label>
            <div className="relative w-36 sm:w-44">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute start-2 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={surahQuery}
                onChange={(e) => setSurahQuery(e.target.value)}
                placeholder="ابحث عن سورة..."
                aria-label="البحث عن اسم السورة"
                className="w-full h-7 ps-7 pe-2 rounded-md border border-slate-200 bg-white text-[11px] text-[#191c1e] focus:outline-none focus:border-[#269B91]"
              />
            </div>
          </div>

          <select
            id="quran-surah-select"
            value={selectedSurahNum}
            disabled={loadingSurahs}
            onChange={(e) => handleSelectSurah(Number(e.target.value))}
            className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#173B56] focus:outline-none focus:border-[#269B91]"
          >
            {loadingSurahs ? (
              <option value={1}>جاري تحميل السور...</option>
            ) : filteredSurahs.length === 0 ? (
              <option value={selectedSurahNum}>لا توجد سورة مطابقة</option>
            ) : (
              filteredSurahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {formatNumber(s.number, numeralSystem)}. {cleanSurahTitleForCitation(s.name)} (
                  {formatNumber(s.numberOfAyahs, numeralSystem)} آية)
                </option>
              ))
            )}
          </select>
        </div>

        {/* From Ayah */}
        <div className={useRange ? 'sm:col-span-3 space-y-1.5' : 'sm:col-span-6 space-y-1.5'}>
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="quran-from-ayah"
              className="text-xs font-bold text-[#173B56]"
            >
              {useRange ? 'من الآية' : 'رقم الآية'}
            </label>
            {!useRange && (
              <span className="text-[11px] text-slate-500 tabular-nums">
                (١ - {formatNumber(maxAyahs, numeralSystem)})
              </span>
            )}
          </div>
          <div className="inline-flex w-full h-9 items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => {
                const next = Math.max(1, effectiveFrom - 1);
                setFromAyah(next);
                if (effectiveTo < next) setToAyah(next);
              }}
              disabled={effectiveFrom <= 1}
              aria-label="الآية السابقة"
              className="w-8 h-full inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <input
              id="quran-from-ayah"
              type="number"
              min={1}
              max={maxAyahs}
              value={fromAyah}
              onChange={(e) => {
                const val = Number.parseInt(e.target.value, 10);
                if (!Number.isNaN(val)) {
                  const clamped = Math.max(1, Math.min(maxAyahs, val));
                  setFromAyah(clamped);
                  if (toAyah < clamped) setToAyah(clamped);
                }
              }}
              className="w-full h-full text-center text-sm font-bold text-[#173B56] border-x border-slate-100 tabular-nums focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                const next = Math.min(maxAyahs, effectiveFrom + 1);
                setFromAyah(next);
                if (toAyah < next) setToAyah(next);
              }}
              disabled={effectiveFrom >= maxAyahs}
              aria-label="الآية التالية"
              className="w-8 h-full inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* To Ayah (when range enabled) */}
        {useRange && (
          <div className="sm:col-span-3 space-y-1.5">
            <label
              htmlFor="quran-to-ayah"
              className="block text-xs font-bold text-[#173B56]"
            >
              إلى الآية
            </label>
            <div className="inline-flex w-full h-9 items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => setToAyah(Math.max(effectiveFrom, effectiveTo - 1))}
                disabled={effectiveTo <= effectiveFrom}
                aria-label="تقليل نهاية الآيات"
                className="w-8 h-full inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <input
                id="quran-to-ayah"
                type="number"
                min={effectiveFrom}
                max={Math.min(maxAyahs, effectiveFrom + 29)}
                value={effectiveTo}
                onChange={(e) => {
                  const val = Number.parseInt(e.target.value, 10);
                  if (!Number.isNaN(val)) {
                    setToAyah(
                      Math.max(
                        effectiveFrom,
                        Math.min(maxAyahs, Math.min(effectiveFrom + 29, val))
                      )
                    );
                  }
                }}
                className="w-full h-full text-center text-sm font-bold text-[#173B56] border-x border-slate-100 tabular-nums focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  setToAyah(
                    Math.min(maxAyahs, Math.min(effectiveFrom + 29, effectiveTo + 1))
                  )
                }
                disabled={effectiveTo >= Math.min(maxAyahs, effectiveFrom + 29)}
                aria-label="زيادة نهاية الآيات"
                className="w-8 h-full inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Formatting Checkboxes */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#173B56]">
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={useRange}
            onChange={(e) => {
              const checked = e.target.checked;
              setUseRange(checked);
              if (checked && toAyah < effectiveFrom) {
                setToAyah(effectiveFrom);
              }
            }}
            className="w-3.5 h-3.5 rounded accent-[#269B91]"
          />
          <span className="font-medium">عدة آيات متتالية</span>
        </label>

        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={includeAyahNumbers}
            onChange={(e) => setIncludeAyahNumbers(e.target.checked)}
            className="w-3.5 h-3.5 rounded accent-[#269B91]"
          />
          <span className="font-medium">إظهار أرقام الآيات ۝</span>
        </label>

        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={includeCitation}
            onChange={(e) => setIncludeCitation(e.target.checked)}
            className="w-3.5 h-3.5 rounded accent-[#269B91]"
          />
          <span className="font-medium">إضافة اسم السورة ورقم الآية</span>
        </label>

        {selectedSurahNum !== 1 && selectedSurahNum !== 9 && (
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeBasmalah}
              onChange={(e) => setIncludeBasmalah(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-[#269B91]"
            />
            <span className="font-medium">تضمين البسملة</span>
          </label>
        )}
      </div>

      {/* Live Uthmani Preview */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 min-h-[76px] flex items-center justify-center">
        {loadingAyahs ? (
          <div className="inline-flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#269B91]" aria-hidden="true" />
            <span>جاري جلب الآية بالرسم العثماني...</span>
          </div>
        ) : errorMessage ? (
          <div className="flex flex-wrap items-center justify-between gap-2 w-full text-xs text-[#ba1a1a]">
            <div className="inline-flex items-center gap-1.5 font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setFetchNonce((n) => n + 1)}
              className="px-2.5 py-1 rounded-md border border-red-200 bg-red-50 hover:bg-red-100 font-bold cursor-pointer"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : (
          <p
            dir="rtl"
            lang="ar"
            className="font-quran text-lg sm:text-xl text-center text-[#111827] leading-[2.1] max-h-40 overflow-y-auto px-1"
          >
            {formattedVerse}
          </p>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <button
          type="button"
          disabled={!formattedVerse || loadingAyahs}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (!formattedVerse) return;
            onCreateVerseQuestion('قال الله تعالى :-', formattedVerse);
          }}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#173B56]/25 bg-white hover:border-[#173B56] hover:bg-slate-50 text-xs font-bold text-[#173B56] disabled:opacity-45 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <PlusCircle className="w-3.5 h-3.5 text-[#269B91]" aria-hidden="true" />
          <span>إضافة كسؤال جديد</span>
        </button>

        <button
          type="button"
          disabled={!formattedVerse || loadingAyahs || !hasQuestions}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (!formattedVerse) return;
            onInsertVerse(formattedVerse);
          }}
          title={
            hasQuestions
              ? 'إدراج الآية عند موضع المؤشر داخل السؤال المحدد'
              : 'أضف سؤالاً أولاً أو استخدم "إضافة كسؤال جديد"'
          }
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#006a63] hover:bg-[#173B56] text-white text-xs font-bold disabled:opacity-45 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>إدراج في الحقل المحدد</span>
        </button>
      </div>
      </div>
    </div>
  );
}
