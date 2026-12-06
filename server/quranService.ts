export interface QuranSurahMeta {
  number: number;
  name: string;
  englishName: string;
  numberOfAyahs: number;
  revelationType: string;
}

export interface QuranAyahItem {
  numberInSurah: number;
  text: string;
}

export interface QuranAyahRangeResult {
  surahNumber: number;
  surahName: string;
  englishName: string;
  numberOfAyahs: number;
  ayahs: QuranAyahItem[];
}

const QURAN_API_BASE = 'https://api.alquran.cloud/v1';
const BASMALAH_UTHMANI = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

let cachedSurahs: QuranSurahMeta[] | null = null;
const cachedSurahAyahs = new Map<
  number,
  { meta: QuranSurahMeta; ayahs: QuranAyahItem[] }
>();

function cleanUthmaniAyahText(
  rawText: string,
  surahNumber: number,
  numberInSurah: number
): string {
  let cleaned = rawText.replace(/^\uFEFF/, '').trim();
  // api.alquran.cloud prepends Basmalah to Ayah 1 for all surahs except Al-Fatihah (1) and At-Tawbah (9).
  if (
    surahNumber !== 1 &&
    surahNumber !== 9 &&
    numberInSurah === 1 &&
    cleaned.startsWith(BASMALAH_UTHMANI)
  ) {
    cleaned = cleaned.slice(BASMALAH_UTHMANI.length).trim();
  }
  return cleaned;
}

export async function fetchQuranSurahs(): Promise<QuranSurahMeta[]> {
  if (cachedSurahs) {
    return cachedSurahs;
  }

  const response = await fetch(`${QURAN_API_BASE}/surah`, {
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    throw new Error(`تعذر جلب قائمة السور من خدمة القرآن الكريم (${response.status}).`);
  }

  const json = (await response.json()) as {
    code?: number;
    data?: Array<{
      number: number;
      name: string;
      englishName: string;
      numberOfAyahs: number;
      revelationType: string;
    }>;
  };

  if (!Array.isArray(json.data) || json.data.length === 0) {
    throw new Error('لم ترجع خدمة القرآن الكريم بيانات السور.');
  }

  cachedSurahs = json.data.map((s) => ({
    number: s.number,
    name: s.name,
    englishName: s.englishName,
    numberOfAyahs: s.numberOfAyahs,
    revelationType: s.revelationType,
  }));

  return cachedSurahs;
}

export async function fetchQuranAyahs(
  surahNumber: number,
  fromAyah: number,
  toAyah?: number
): Promise<QuranAyahRangeResult> {
  if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
    throw new Error('رقم السورة يجب أن يكون بين ١ و ١١٤.');
  }

  let cached = cachedSurahAyahs.get(surahNumber);
  if (!cached) {
    const response = await fetch(
      `${QURAN_API_BASE}/surah/${surahNumber}/quran-uthmani`,
      { signal: AbortSignal.timeout(15000) }
    );
    if (!response.ok) {
      throw new Error(
        `تعذر جلب آيات السورة بالرسم العثماني (${response.status}).`
      );
    }

    const json = (await response.json()) as {
      code?: number;
      data?: {
        number: number;
        name: string;
        englishName: string;
        numberOfAyahs: number;
        revelationType: string;
        ayahs?: Array<{
          numberInSurah: number;
          text: string;
        }>;
      };
    };

    const data = json.data;
    if (!data || !Array.isArray(data.ayahs) || data.ayahs.length === 0) {
      throw new Error('تعذر قراءة نص الآيات من المصدر.');
    }

    const meta: QuranSurahMeta = {
      number: data.number,
      name: data.name,
      englishName: data.englishName,
      numberOfAyahs: data.numberOfAyahs,
      revelationType: data.revelationType,
    };

    const ayahs: QuranAyahItem[] = data.ayahs.map((a) => ({
      numberInSurah: a.numberInSurah,
      text: cleanUthmaniAyahText(a.text, data.number, a.numberInSurah),
    }));

    cached = { meta, ayahs };
    cachedSurahAyahs.set(surahNumber, cached);
  }

  const maxAyah = cached.meta.numberOfAyahs;
  const start = Math.max(1, Math.min(maxAyah, Math.floor(fromAyah)));
  const endRaw = toAyah !== undefined ? Math.floor(toAyah) : start;
  const end = Math.max(start, Math.min(maxAyah, endRaw));

  if (end - start + 1 > 30) {
    throw new Error('يمكن إدراج ٣٠ آية كحد أقصى في المرة الواحدة.');
  }

  const ayahs = cached.ayahs.filter(
    (a) => a.numberInSurah >= start && a.numberInSurah <= end
  );

  return {
    surahNumber: cached.meta.number,
    surahName: cached.meta.name,
    englishName: cached.meta.englishName,
    numberOfAyahs: cached.meta.numberOfAyahs,
    ayahs,
  };
}
