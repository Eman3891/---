import { DEFAULT_STARTER_EXAM } from '../data/yemeniPresets';
import type { ExamDocument, ExamHeaderConfig } from '../types/exam';

const STORAGE_KEY_EXAMS = 'mueen_smart_exams_v1';
const STORAGE_KEY_ACTIVE_ID = 'mueen_smart_active_exam_id_v1';
const STORAGE_KEY_SCHOOL_PRESET = 'mueen_smart_school_preset_v1';

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadExams(): ExamDocument[] {
  const storage = getSafeStorage();
  if (!storage) {
    return [DEFAULT_STARTER_EXAM];
  }
  try {
    const raw = storage.getItem(STORAGE_KEY_EXAMS);
    if (!raw) {
      storage.setItem(STORAGE_KEY_EXAMS, JSON.stringify([DEFAULT_STARTER_EXAM]));
      return [DEFAULT_STARTER_EXAM];
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      if (parsed.length === 0) {
        return [];
      }
      const migratedFlag = 'mueen_migrated_academic_year_v1';
      if (!storage.getItem(migratedFlag)) {
        const updated = (parsed as ExamDocument[]).map((exam) =>
          exam.id === DEFAULT_STARTER_EXAM.id &&
          exam.header?.academicYear === '١٤٤٨هـ'
            ? {
                ...exam,
                header: {
                  ...exam.header,
                  academicYear: DEFAULT_STARTER_EXAM.header.academicYear,
                },
              }
            : exam
        );
        storage.setItem(STORAGE_KEY_EXAMS, JSON.stringify(updated));
        storage.setItem(migratedFlag, '1');
        return updated;
      }
      return parsed as ExamDocument[];
    }
  } catch {
    // Fallback to starter exam if local data is malformed
  }
  return [DEFAULT_STARTER_EXAM];
}

export function saveExams(exams: ExamDocument[]): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY_EXAMS, JSON.stringify(exams));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadActiveExamId(exams: ExamDocument[]): string {
  const storage = getSafeStorage();
  if (storage) {
    const storedId = storage.getItem(STORAGE_KEY_ACTIVE_ID);
    if (storedId && exams.some((e) => e.id === storedId)) {
      return storedId;
    }
  }
  return exams[0]?.id ?? DEFAULT_STARTER_EXAM.id;
}

export function saveActiveExamId(examId: string): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY_ACTIVE_ID, examId);
  } catch {
    // Ignore storage errors
  }
}

export function loadSchoolPreset(): Partial<ExamHeaderConfig> | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY_SCHOOL_PRESET);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as Partial<ExamHeaderConfig>;
  } catch {
    return null;
  }
}

export function saveSchoolPreset(preset: ExamHeaderConfig): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY_SCHOOL_PRESET, JSON.stringify(preset));
  } catch {
    // Ignore storage errors
  }
}
