import { BookOpen, Check, Copy, X } from 'lucide-react';
import { useState } from 'react';
import { CIVIC_ED_CURRICULUM } from '../data/yemeniPresets';

interface CurriculumDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function CurriculumDrawer({ open, onClose }: CurriculumDrawerProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  async function copyTopic(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="curriculum-drawer-title"
      className="no-print fixed inset-0 z-40 flex justify-end bg-[#00253d]/30 backdrop-blur-[2px]"
    >
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl border-r border-slate-200 flex flex-col"
        dir="rtl"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#269B91]/10 text-[#006a63] flex items-center justify-center">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="curriculum-drawer-title"
                className="font-display text-base font-bold text-[#173B56]"
              >
                دليل منهج التربية الوطنية (تاسع)
              </h2>
              <p className="text-xs text-slate-500">
                مرجع سريع لعناوين الوحدات والدروس أثناء كتابة الأسئلة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق دليل المنهج"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#173B56] hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {CIVIC_ED_CURRICULUM.map((unit) => (
            <div key={unit.id} className="space-y-3">
              <div className="border-b border-slate-200 pb-2">
                <span className="text-xs font-medium text-[#006a63]">
                  {unit.semester}
                </span>
                <h3 className="font-display text-sm font-bold text-[#173B56] mt-0.5">
                  {unit.title}
                </h3>
              </div>

              <div className="space-y-2.5">
                {unit.lessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="p-3.5 rounded-xl bg-[#f7f9fb] border border-slate-200/80 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#173B56]">
                        {lesson.title}
                      </span>
                      <span className="text-xs text-slate-500 tabular-nums shrink-0">
                        ص {lesson.pageNumber}
                      </span>
                    </div>

                    <ul className="space-y-1 text-xs text-slate-600 pr-3 list-disc">
                      {lesson.keyTopics.map((topic, idx) => {
                        const topicId = `${lesson.id}_${idx}`;
                        return (
                          <li key={topicId} className="leading-relaxed">
                            <div className="flex items-start justify-between gap-2">
                              <span>{topic}</span>
                              <button
                                type="button"
                                onClick={() => copyTopic(topicId, topic)}
                                title="نسخ المحور"
                                aria-label={`نسخ ${topic}`}
                                className="p-1 rounded text-slate-400 hover:text-[#006a63] hover:bg-white shrink-0 cursor-pointer"
                              >
                                {copiedId === topicId ? (
                                  <Check
                                    className="w-3.5 h-3.5 text-[#269B91]"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
