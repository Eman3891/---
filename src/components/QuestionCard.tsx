import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Columns2,
  Copy,
  Minus,
  Plus,
  RefreshCw,
  Rows2,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  type CSSProperties,
  type DragEvent,
  type MouseEvent,
  type SyntheticEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import type {
  ExamLanguage,
  ExamQuestion,
  ImageAlignment,
  MatchingPair,
  NumeralSystem,
  QuestionImageItem,
  SubQuestionItem,
  SubQuestionPlacement,
} from '../types/exam';
import {
  createId,
  formatNumber,
  getQuestionTypeLabel,
  isDefaultQuestionExampleText,
} from '../utils/examLogic';
import { compressQuestionImageFile } from '../utils/imageCompression';
import {
  insertMathAtSelection,
  type MathSymbolItem,
} from '../utils/mathFormatting';
import { ensureElementInView } from '../utils/scrollHelpers';

export interface MathInsertTarget {
  questionId: string;
  targetLabel: string;
  insertSymbol: (
    item: Pick<MathSymbolItem, 'insert' | 'wrapSelected' | 'cursorOffset'>
  ) => void;
}

interface QuestionCardProps {
  question: ExamQuestion;
  index: number;
  totalQuestions: number;
  numeralSystem: NumeralSystem;
  examLanguage?: ExamLanguage;
  isHighlighted?: boolean;
  onChange: (updated: ExamQuestion) => void;
  onMove: (direction: 'up' | 'down') => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onActivate?: () => void;
  onRegisterMathTarget?: (target: MathInsertTarget) => void;
  onRegisterFallbackInserter?: (
    questionId: string,
    inserter:
      | ((
          item: Pick<MathSymbolItem, 'insert' | 'wrapSelected' | 'cursorOffset'>
        ) => void)
      | null
  ) => void;
}

export function QuestionCard({
  question,
  index,
  totalQuestions,
  numeralSystem,
  examLanguage = 'ar',
  isHighlighted = false,
  onChange,
  onMove,
  onDuplicate,
  onDelete,
  onActivate,
  onRegisterMathTarget,
  onRegisterFallbackInserter,
}: QuestionCardProps) {
  const isEnglish = examLanguage === 'en';
  const effectiveNumeral = isEnglish ? 'western' : numeralSystem;
  const qLabel = `${isEnglish ? 'Q' : 'س'}${formatNumber(index + 1, effectiveNumeral)}`;
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [imageDragActive, setImageDragActive] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const fieldRefs = useRef<
    Record<string, HTMLInputElement | HTMLTextAreaElement | null>
  >({});
  const lastSelectionRef = useRef<{
    key: string;
    start: number;
    end: number;
  } | null>(null);
  const autoSelectedKeyRef = useRef<string | null>(null);
  const pendingFocusKeyRef = useRef<string | null>(null);
  const latestInsertRef = useRef<
    (
      symbolItem: Pick<
        MathSymbolItem,
        'insert' | 'wrapSelected' | 'cursorOffset'
      >,
      explicitKey?: string
    ) => void
  >(() => {});

  useEffect(() => {
    const pendingKey = pendingFocusKeyRef.current;
    if (!pendingKey) return;
    pendingFocusKeyRef.current = null;
    const el = fieldRefs.current[pendingKey];
    if (!el) return;
    window.requestAnimationFrame(() => {
      const isDesktop = window.innerWidth >= 1024;
      ensureElementInView(el, {
        topMargin: isDesktop ? 140 : 16,
        bottomMargin: isDesktop ? 24 : 96,
      });
      el.focus({ preventScroll: true });
    });
  });

  useEffect(() => {
    onRegisterFallbackInserter?.(question.id, (symbolItem) =>
      latestInsertRef.current(symbolItem)
    );
    return () => {
      onRegisterFallbackInserter?.(question.id, null);
    };
  }, [question.id, onRegisterFallbackInserter]);

  function normalizeQuestionDigits(
    el: HTMLInputElement | HTMLTextAreaElement,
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

  function trackFieldSelection(
    key: string,
    label: string,
    el: HTMLInputElement | HTMLTextAreaElement
  ) {
    const len = el.value.length;
    lastSelectionRef.current = {
      key,
      start: el.selectionStart ?? len,
      end: el.selectionEnd ?? len,
    };
    onRegisterMathTarget?.({
      questionId: question.id,
      targetLabel: `${qLabel} · ${label}`,
      insertSymbol: (symbolItem) => latestInsertRef.current(symbolItem, key),
    });
  }

  function getFieldBinding(
    key: string,
    label: string,
    autoSelectDefault = false
  ) {
    return {
      ref: (el: HTMLInputElement | HTMLTextAreaElement | null) => {
        fieldRefs.current[key] = el;
      },
      onFocus: (
        e: SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>
      ) => {
        const el = e.currentTarget;
        if (autoSelectDefault && isDefaultQuestionExampleText(el.value)) {
          autoSelectedKeyRef.current = key;
          const selectWholeField = () => {
            if (
              document.activeElement === el &&
              isDefaultQuestionExampleText(el.value)
            ) {
              try {
                el.select();
                el.setSelectionRange(0, el.value.length);
                trackFieldSelection(key, label, el);
              } catch {
                // Ignore if selection unsupported
              }
            }
          };
          selectWholeField();
          window.requestAnimationFrame(selectWholeField);
          return;
        }
        autoSelectedKeyRef.current = null;
        trackFieldSelection(key, label, el);
      },
      onMouseUp: (
        e: MouseEvent<HTMLInputElement | HTMLTextAreaElement>
      ) => {
        if (autoSelectedKeyRef.current === key) {
          const el = e.currentTarget;
          if (isDefaultQuestionExampleText(el.value)) {
            e.preventDefault();
            try {
              el.select();
              el.setSelectionRange(0, el.value.length);
              trackFieldSelection(key, label, el);
            } catch {
              // Ignore if selection unsupported
            }
          }
        }
      },
      onKeyDown: () => {
        if (autoSelectedKeyRef.current === key) {
          autoSelectedKeyRef.current = null;
        }
      },
      onBlur: () => {
        if (autoSelectedKeyRef.current === key) {
          autoSelectedKeyRef.current = null;
        }
      },
      onSelect: (
        e: SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>
      ) => trackFieldSelection(key, label, e.currentTarget),
      onKeyUp: (
        e: SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>
      ) => trackFieldSelection(key, label, e.currentTarget),
      onClick: (
        e: SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>
      ) => {
        const el = e.currentTarget;
        if (autoSelectedKeyRef.current === key) {
          autoSelectedKeyRef.current = null;
          if (isDefaultQuestionExampleText(el.value)) {
            window.setTimeout(() => {
              if (
                document.activeElement === el &&
                isDefaultQuestionExampleText(el.value)
              ) {
                try {
                  el.select();
                  el.setSelectionRange(0, el.value.length);
                  trackFieldSelection(key, label, el);
                } catch {
                  // Ignore if selection unsupported
                }
              }
            }, 0);
            return;
          }
        }
        trackFieldSelection(key, label, el);
      },
    };
  }

  function resolveFieldAccess(
    fieldKey: string
  ): { value: string; apply: (nextVal: string) => void } | null {
    if (fieldKey === 'prompt') {
      return {
        value: question.promptTitle,
        apply: (nextVal) => onChange({ ...question, promptTitle: nextVal }),
      };
    }
    if (fieldKey === 'colA') {
      return {
        value: question.columnATitle ?? (isEnglish ? '( A )' : '( أ )'),
        apply: (nextVal) => onChange({ ...question, columnATitle: nextVal }),
      };
    }
    if (fieldKey === 'colB') {
      return {
        value: question.columnBTitle ?? (isEnglish ? '( B )' : '( ب )'),
        apply: (nextVal) => onChange({ ...question, columnBTitle: nextVal }),
      };
    }
    if (fieldKey.startsWith('pairA:')) {
      const pairId = fieldKey.slice('pairA:'.length);
      const pair = (question.matchingPairs ?? []).find((p) => p.id === pairId);
      if (!pair) return null;
      return {
        value: pair.columnA,
        apply: (nextVal) => updatePair(pairId, { columnA: nextVal }),
      };
    }
    if (fieldKey.startsWith('pairB:')) {
      const pairId = fieldKey.slice('pairB:'.length);
      const pair = (question.matchingPairs ?? []).find((p) => p.id === pairId);
      if (!pair) return null;
      return {
        value: pair.columnB,
        apply: (nextVal) => updatePair(pairId, { columnB: nextVal }),
      };
    }
    if (fieldKey.startsWith('imgCaption:')) {
      const imgId = fieldKey.slice('imgCaption:'.length);
      const img = (question.images ?? []).find((im) => im.id === imgId);
      if (!img) return null;
      return {
        value: img.caption ?? '',
        apply: (nextVal) => updateImage(imgId, { caption: nextVal }),
      };
    }
    if (fieldKey.startsWith('imgAnswer:')) {
      const imgId = fieldKey.slice('imgAnswer:'.length);
      const img = (question.images ?? []).find((im) => im.id === imgId);
      if (!img) return null;
      return {
        value: img.answerText ?? '',
        apply: (nextVal) => updateImage(imgId, { answerText: nextVal }),
      };
    }
    if (fieldKey === 'primarySubText') {
      return {
        value: question.items[0]?.text ?? '',
        apply: (nextVal) => handlePrimarySubQuestionChange({ text: nextVal }),
      };
    }
    if (fieldKey === 'primarySubAnswer') {
      return {
        value: question.items[0]?.answerText ?? '',
        apply: (nextVal) =>
          handlePrimarySubQuestionChange({ answerText: nextVal }),
      };
    }
    if (fieldKey.startsWith('itemText:')) {
      const itemId = fieldKey.slice('itemText:'.length);
      const item = question.items.find((it) => it.id === itemId);
      if (!item) return null;
      return {
        value: item.text,
        apply: (nextVal) => updateItem(itemId, { text: nextVal }),
      };
    }
    if (fieldKey.startsWith('itemAnswer:')) {
      const itemId = fieldKey.slice('itemAnswer:'.length);
      const item = question.items.find((it) => it.id === itemId);
      if (!item) return null;
      return {
        value: item.answerText ?? '',
        apply: (nextVal) => updateItem(itemId, { answerText: nextVal }),
      };
    }
    if (fieldKey.startsWith('choice:')) {
      const parts = fieldKey.split(':');
      const itemId = parts[1];
      const cIdx = Number(parts[2]);
      const item = question.items.find((it) => it.id === itemId);
      if (!item || Number.isNaN(cIdx)) return null;
      return {
        value: item.choices?.[cIdx] ?? '',
        apply: (nextVal) => {
          const nextChoices = [...(item.choices ?? [])];
          nextChoices[cIdx] = nextVal;
          updateItem(itemId, { choices: nextChoices });
        },
      };
    }
    if (fieldKey.startsWith('compCol:')) {
      const colIdx = Number(fieldKey.slice('compCol:'.length));
      const cols = question.comparisonColumns ?? ['الخيار الأول', 'الخيار الثاني'];
      if (Number.isNaN(colIdx) || colIdx < 0 || colIdx >= cols.length) return null;
      return {
        value: cols[colIdx] ?? '',
        apply: (nextVal) => {
          const nextCols = [...cols];
          nextCols[colIdx] = nextVal;
          onChange({ ...question, comparisonColumns: nextCols });
        },
      };
    }
    if (fieldKey.startsWith('compCrit:')) {
      const rowId = fieldKey.slice('compCrit:'.length);
      const row = (question.comparisonRows ?? []).find((r) => r.id === rowId);
      if (!row) return null;
      return {
        value: row.criterion,
        apply: (nextVal) => {
          const nextRows = (question.comparisonRows ?? []).map((r) =>
            r.id === rowId ? { ...r, criterion: nextVal } : r
          );
          onChange({ ...question, comparisonRows: nextRows });
        },
      };
    }
    if (fieldKey.startsWith('compVal:')) {
      const parts = fieldKey.split(':');
      const rowId = parts[1];
      const colIdx = Number(parts[2]);
      const row = (question.comparisonRows ?? []).find((r) => r.id === rowId);
      if (!row || Number.isNaN(colIdx)) return null;
      return {
        value: row.values[colIdx] ?? '',
        apply: (nextVal) => {
          const nextRows = (question.comparisonRows ?? []).map((r) => {
            if (r.id !== rowId) return r;
            const nextVals = [...r.values];
            nextVals[colIdx] = nextVal;
            return { ...r, values: nextVals };
          });
          onChange({ ...question, comparisonRows: nextRows });
        },
      };
    }
    return null;
  }

  function handleInsertMathSymbol(
    symbolItem: Pick<MathSymbolItem, 'insert' | 'wrapSelected' | 'cursorOffset'>,
    explicitKey?: string
  ) {
    const fallbackKey =
      (question.type === 'matching' || question.type === 'text_image_matching') &&
      question.matchingPairs?.[0]
        ? `pairA:${question.matchingPairs[0].id}`
        : question.type === 'comparison_table' && question.comparisonRows?.[0]
          ? `compCrit:${question.comparisonRows[0].id}`
          : question.type === 'image_question'
            ? question.items.length <= 1
              ? 'primarySubText'
              : `itemText:${question.items[0]?.id ?? ''}`
            : question.items[0]
              ? `itemText:${question.items[0].id}`
              : 'prompt';

    const targetKey =
      (explicitKey && resolveFieldAccess(explicitKey) ? explicitKey : null) ??
      (resolveFieldAccess(fallbackKey) ? fallbackKey : 'prompt');

    const access = resolveFieldAccess(targetKey);
    if (!access) return;

    const targetEl = fieldRefs.current[targetKey] ?? null;
    const isFocusedNow =
      targetEl !== null && document.activeElement === targetEl;
    const savedSel =
      lastSelectionRef.current?.key === targetKey
        ? lastSelectionRef.current
        : null;

    const selStart = isFocusedNow
      ? targetEl.selectionStart
      : (savedSel?.start ?? access.value.length);
    const selEnd = isFocusedNow
      ? targetEl.selectionEnd
      : (savedSel?.end ?? access.value.length);

    const { nextValue, nextCursor } = insertMathAtSelection(
      access.value,
      selStart,
      selEnd,
      symbolItem
    );

    const normalizedValue =
      effectiveNumeral === 'arabic_indic'
        ? formatNumber(nextValue, 'arabic_indic')
        : nextValue;

    access.apply(normalizedValue);
    lastSelectionRef.current = {
      key: targetKey,
      start: nextCursor,
      end: nextCursor,
    };

    window.requestAnimationFrame(() => {
      const el = fieldRefs.current[targetKey];
      if (!el) return;
      el.focus();
      try {
        el.setSelectionRange(nextCursor, nextCursor);
      } catch {
        // Ignore if input type does not support selection range
      }
    });
  }

  latestInsertRef.current = handleInsertMathSymbol;

  function updateItem(itemId: string, patch: Partial<SubQuestionItem>) {
    onChange({
      ...question,
      items: question.items.map((item) =>
        item.id === itemId ? { ...item, ...patch } : item
      ),
    });
  }

  function removeItem(itemId: string) {
    onChange({
      ...question,
      items: question.items.filter((item) => item.id !== itemId),
    });
  }

  function addItem() {
    let newItem: SubQuestionItem;
    if (question.type === 'mcq') {
      newItem = {
        id: createId('item'),
        text: '',
        choices: isEnglish
          ? ['Option A', 'Option B', 'Option C']
          : ['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث'],
        correctChoiceIndex: 0,
      };
    } else if (question.type === 'true_false') {
      newItem = {
        id: createId('item'),
        text: '',
        isTrue: true,
      };
    } else if (question.type === 'essay') {
      newItem = {
        id: createId('item'),
        text: '',
        answerText: '',
        answerLines: 2,
      };
    } else {
      newItem = {
        id: createId('item'),
        text: '',
        answerText: '',
      };
    }

    pendingFocusKeyRef.current =
      question.type === 'image_question' && question.items.length === 0
        ? 'primarySubText'
        : `itemText:${newItem.id}`;

    onChange({
      ...question,
      items: [...question.items, newItem],
    });
  }

  function updatePair(pairId: string, patch: Partial<MatchingPair>) {
    onChange({
      ...question,
      matchingPairs: (question.matchingPairs ?? []).map((pair) =>
        pair.id === pairId ? { ...pair, ...patch } : pair
      ),
    });
  }

  function addPair() {
    const newPair: MatchingPair = {
      id: createId('pair'),
      columnA: '',
      columnB: '',
    };
    pendingFocusKeyRef.current = `pairA:${newPair.id}`;
    onChange({
      ...question,
      matchingPairs: [...(question.matchingPairs ?? []), newPair],
    });
  }

  function removePair(pairId: string) {
    onChange({
      ...question,
      matchingPairs: (question.matchingPairs ?? []).filter(
        (pair) => pair.id !== pairId
      ),
    });
  }

  async function handleAddImageFiles(fileList: FileList | File[] | null) {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter((f) =>
      f.type.startsWith('image/')
    );
    if (files.length === 0) {
      setImageError('يرجى اختيار ملف صورة صالح (PNG / JPG / WEBP).');
      return;
    }

    setImageError(null);
    setImageUploading(true);
    try {
      const existing = question.images?.[0];
      const unifiedSize =
        question.imageSizePercent ?? existing?.sizePercent ?? 50;
      const compressed = await compressQuestionImageFile(files[0]);

      const nextImage: QuestionImageItem = {
        id: existing?.id ?? createId('img'),
        dataUrl: compressed.dataUrl,
        aspectRatio: compressed.aspectRatio,
        sizePercent: unifiedSize,
        caption: existing?.caption ?? '',
        answerText: existing?.answerText ?? '',
      };

      onChange({
        ...question,
        imageSizePercent: unifiedSize,
        images: [nextImage],
      });
    } catch {
      setImageError('تعذر معالجة الصورة. يرجى تجربة صورة أخرى.');
    } finally {
      setImageUploading(false);
    }
  }

  function handleImageDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setImageDragActive(false);
    void handleAddImageFiles(e.dataTransfer.files);
  }

  function updateImage(imgId: string, patch: Partial<QuestionImageItem>) {
    onChange({
      ...question,
      images: (question.images ?? []).map((img) =>
        img.id === imgId ? { ...img, ...patch } : img
      ),
    });
  }

  function handleUnifiedImageSizeChange(nextSize: number) {
    const clamped = Math.max(20, Math.min(100, nextSize));
    onChange({
      ...question,
      imageSizePercent: clamped,
      images: (question.images ?? []).map((img) => ({
        ...img,
        sizePercent: clamped,
      })),
    });
  }

  function handlePrimarySubQuestionChange(
    patch: Partial<Pick<SubQuestionItem, 'text' | 'answerText'>>
  ) {
    if (question.items.length === 0) {
      onChange({
        ...question,
        items: [
          {
            id: createId('item'),
            text: patch.text ?? '',
            answerText: patch.answerText ?? '',
          },
        ],
      });
      return;
    }

    const firstId = question.items[0].id;
    onChange({
      ...question,
      items: question.items.map((item) =>
        item.id === firstId ? { ...item, ...patch } : item
      ),
    });
  }

  function removeImage(imgId: string) {
    onChange({
      ...question,
      images: (question.images ?? []).filter((img) => img.id !== imgId),
    });
  }

  return (
    <article
      aria-label={`تحرير ${qLabel}`}
      data-editor-question-id={question.id}
      onFocusCapture={onActivate}
      onPointerDownCapture={onActivate}
      className={`bg-white rounded-2xl border p-5 space-y-4 transition-all duration-200 ${
        isHighlighted
          ? 'border-[#269B91] ring-2 ring-[#269B91]/20 shadow-[0_4px_16px_rgba(38,155,145,0.12)]'
          : 'border-slate-200 shadow-[0_2px_8px_rgba(23,59,86,0.04)]'
      }`}
    >
      {/* Card Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <span className="font-display text-base font-bold text-[#173B56] tabular-nums">
            {qLabel}
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="text-xs font-medium text-slate-600">
            {getQuestionTypeLabel(question.type)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#173B56]">
            <span>الدرجة:</span>
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...question,
                    marks: Math.max(0.5, Math.round((question.marks - 0.5) * 10) / 10),
                  })
                }
                disabled={question.marks <= 0.5}
                aria-label={`إنقاص درجة ${qLabel}`}
                className="w-7 h-8 inline-flex items-center justify-center text-slate-600 hover:bg-[#f7f9fb] hover:text-[#173B56] disabled:opacity-35 disabled:pointer-events-none transition-all duration-150 active:scale-95 cursor-pointer"
              >
                <Minus className="w-3 h-3" aria-hidden="true" />
              </button>
              <input
                type="number"
                min={0.5}
                max={100}
                step={0.5}
                value={question.marks}
                onChange={(e) => {
                  const parsed = Number(e.target.value);
                  onChange({
                    ...question,
                    marks: Number.isNaN(parsed) ? 0 : Math.max(0, parsed),
                  });
                }}
                aria-label={`درجة ${qLabel}`}
                className="w-12 h-8 px-1 border-x border-slate-100 text-center text-sm font-bold text-[#173B56] tabular-nums focus:outline-none focus:bg-[#f7f9fb]"
              />
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...question,
                    marks: Math.min(100, Math.round((question.marks + 0.5) * 10) / 10),
                  })
                }
                disabled={question.marks >= 100}
                aria-label={`زيادة درجة ${qLabel}`}
                className="w-7 h-8 inline-flex items-center justify-center text-slate-600 hover:bg-[#f7f9fb] hover:text-[#269B91] disabled:opacity-35 disabled:pointer-events-none transition-all duration-150 active:scale-95 cursor-pointer"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onMove('up')}
            disabled={index === 0}
            aria-label={`تحريك ${qLabel} لأعلى`}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-[#173B56] hover:bg-slate-100 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ArrowUp className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onMove('down')}
            disabled={index === totalQuestions - 1}
            aria-label={`تحريك ${qLabel} لأسفل`}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-[#173B56] hover:bg-slate-100 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ArrowDown className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            aria-label={`تكرار ${qLabel}`}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-[#173B56] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Copy className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`حذف ${qLabel}`}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#ba1a1a] hover:bg-red-50 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Question Prompt Title */}
      <div>
        <label
          htmlFor={`prompt-${question.id}`}
          className="block text-xs font-bold text-[#173B56] mb-1.5"
        >
          عنوان رأس السؤال
        </label>
        <input
          id={`prompt-${question.id}`}
          type="text"
          dir={isEnglish ? 'ltr' : 'rtl'}
          value={question.promptTitle}
          onChange={(e) =>
            onChange({
              ...question,
              promptTitle: normalizeQuestionDigits(
                e.currentTarget,
                e.target.value
              ),
            })
          }
          {...getFieldBinding('prompt', 'عنوان رأس السؤال')}
          placeholder={
            isEnglish
              ? 'e.g. Answer the following questions :-'
              : 'مثال: أجب عن الأسئلة الآتية :-'
          }
          className="w-full h-10 px-3.5 rounded-lg border border-slate-200 text-sm font-bold text-[#191c1e] focus:outline-none focus:border-[#269B91] focus:ring-2 focus:ring-[#269B91]/15"
        />
      </div>

      {/* Matching Pairs or Text-Image Matching Editor */}
      {question.type === 'matching' || question.type === 'text_image_matching' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor={`col-a-${question.id}`}
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                عنوان العمود الأول
              </label>
              <input
                id={`col-a-${question.id}`}
                type="text"
                dir={isEnglish ? 'ltr' : 'rtl'}
                value={question.columnATitle ?? (isEnglish ? '( A )' : '( أ )')}
                onChange={(e) =>
                  onChange({
                    ...question,
                    columnATitle: normalizeQuestionDigits(
                      e.currentTarget,
                      e.target.value
                    ),
                  })
                }
                {...getFieldBinding('colA', 'عنوان العمود الأول')}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs font-bold text-[#173B56] focus:outline-none focus:border-[#269B91]"
              />
            </div>
            <div>
              <label
                htmlFor={`col-b-${question.id}`}
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                عنوان العمود الثاني
              </label>
              <input
                id={`col-b-${question.id}`}
                type="text"
                dir={isEnglish ? 'ltr' : 'rtl'}
                value={question.columnBTitle ?? (isEnglish ? '( B )' : '( ب )')}
                onChange={(e) =>
                  onChange({
                    ...question,
                    columnBTitle: normalizeQuestionDigits(
                      e.currentTarget,
                      e.target.value
                    ),
                  })
                }
                {...getFieldBinding('colB', 'عنوان العمود الثاني')}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs font-bold text-[#173B56] focus:outline-none focus:border-[#269B91]"
              />
            </div>
          </div>

          <div className="space-y-3">
            {(question.matchingPairs ?? []).map((pair, pIdx) => (
              <div
                key={pair.id}
                className="bg-slate-50/80 p-3 rounded-xl border border-slate-100 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 tabular-nums">
                    الزوج رقم {formatNumber(pIdx + 1, effectiveNumeral)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removePair(pair.id)}
                    aria-label={`حذف زوج المزاوجة ${pIdx + 1}`}
                    className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#ba1a1a] hover:bg-red-50 shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      النص / العبارة
                    </label>
                    <input
                      type="text"
                      dir={isEnglish ? 'ltr' : 'rtl'}
                      value={pair.columnA}
                      onChange={(e) =>
                        updatePair(pair.id, {
                          columnA: normalizeQuestionDigits(
                            e.currentTarget,
                            e.target.value
                          ),
                        })
                      }
                      {...getFieldBinding(
                        `pairA:${pair.id}`,
                        `العبارة - صف ${formatNumber(pIdx + 1, effectiveNumeral)}`,
                        true
                      )}
                      data-question-primary-input={pIdx === 0 ? 'true' : undefined}
                      placeholder={isEnglish ? 'Text item' : 'اكتب النص هنا...'}
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:border-[#269B91]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      {question.type === 'text_image_matching' ? 'صورة المقابل (ارفع صورة)' : 'المقابل'}
                    </label>
                    {question.type === 'text_image_matching' ? (
                      <div className="flex items-center gap-2">
                        {pair.columnB ? (
                          <div className="relative inline-flex items-center gap-2 bg-white p-1 rounded-lg border border-slate-200">
                            <img
                              src={pair.columnB}
                              alt="معاينة الصورة"
                              className="w-10 h-10 object-contain rounded"
                            />
                            <button
                              type="button"
                              onClick={() => updatePair(pair.id, { columnB: '' })}
                              className="text-[11px] text-red-600 font-bold hover:underline px-1"
                            >
                              تغيير
                            </button>
                          </div>
                        ) : (
                          <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-dashed border-slate-300 bg-white hover:border-[#269B91] text-xs font-bold text-[#173B56] cursor-pointer transition-colors">
                            <UploadCloud className="w-4 h-4 text-[#269B91]" />
                            <span>رفع صورة</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                try {
                                  const compressed = await compressQuestionImageFile(file);
                                  updatePair(pair.id, { columnB: compressed.dataUrl });
                                } catch {
                                  // ignore
                                }
                              }}
                            />
                          </label>
                        )}
                      </div>
                    ) : (
                      <input
                        type="text"
                        dir={isEnglish ? 'ltr' : 'rtl'}
                        value={pair.columnB}
                        onChange={(e) =>
                          updatePair(pair.id, {
                            columnB: normalizeQuestionDigits(
                              e.currentTarget,
                              e.target.value
                            ),
                          })
                        }
                        {...getFieldBinding(
                          `pairB:${pair.id}`,
                          `المقابل - صف ${formatNumber(pIdx + 1, effectiveNumeral)}`,
                          true
                        )}
                        placeholder={isEnglish ? 'Matching answer' : 'المقابل في العمود (ب)'}
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:border-[#269B91]"
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addPair}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#006a63] hover:text-[#173B56] py-1.5 px-2.5 rounded-lg hover:bg-[#269B91]/10 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>إضافة زوج جديد</span>
          </button>
        </div>
      ) : question.type === 'comparison_table' ? (
        /* Comparison Table Editor */
        <div className="space-y-4">
          {/* Criterion Column Title */}
          <div className="max-w-xs">
            <label
              htmlFor={`criterion-title-${question.id}`}
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              عنوان عمود وجه المقارنة
            </label>
            <input
              id={`criterion-title-${question.id}`}
              type="text"
              dir={isEnglish ? 'ltr' : 'rtl'}
              value={question.columnATitle ?? (isEnglish ? 'Criterion' : 'وجه المقارنة')}
              onChange={(e) =>
                onChange({
                  ...question,
                  columnATitle: normalizeQuestionDigits(
                    e.currentTarget,
                    e.target.value
                  ),
                })
              }
              className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs font-bold text-[#173B56] focus:outline-none focus:border-[#269B91]"
            />
          </div>

          {/* Comparison Columns Manager */}
          <div className="space-y-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#173B56]">
                أعمدة المقارنة ({question.comparisonColumns?.length ?? 2})
              </span>
              <button
                type="button"
                onClick={() => {
                  const cols = question.comparisonColumns ?? ['الخيار الأول', 'الخيار الثاني'];
                  const nextColIndex = cols.length;
                  const nextCols = [...cols, isEnglish ? `Option ${cols.length + 1}` : `الخيار ${cols.length + 1}`];
                  const nextRows = (question.comparisonRows ?? []).map((row) => ({
                    ...row,
                    values: [...row.values, ''],
                  }));
                  pendingFocusKeyRef.current = `compCol:${nextColIndex}`;
                  onChange({
                    ...question,
                    comparisonColumns: nextCols,
                    comparisonRows: nextRows,
                  });
                }}
                className="inline-flex items-center gap-1 h-7 px-2 rounded-md bg-[#269B91]/10 hover:bg-[#269B91]/20 text-[#006a63] text-xs font-bold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إضافة عمود مقارنة</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {(question.comparisonColumns ?? ['الخيار الأول', 'الخيار الثاني']).map((colName, cIdx) => (
                <div key={cIdx} className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-slate-200">
                  <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                    {cIdx + 1}
                  </span>
                  <input
                    type="text"
                    dir={isEnglish ? 'ltr' : 'rtl'}
                    value={colName}
                    onChange={(e) => {
                      const val = normalizeQuestionDigits(e.currentTarget, e.target.value);
                      const cols = [...(question.comparisonColumns ?? ['الخيار الأول', 'الخيار الثاني'])];
                      cols[cIdx] = val;
                      onChange({ ...question, comparisonColumns: cols });
                    }}
                    {...getFieldBinding(
                      `compCol:${cIdx}`,
                      `عمود المقارنة ${formatNumber(cIdx + 1, effectiveNumeral)}`,
                      true
                    )}
                    placeholder={isEnglish ? 'Column name' : 'اسم العمود'}
                    aria-label={`اسم عمود المقارنة رقم ${cIdx + 1}`}
                    className="flex-1 h-8 px-2 rounded border border-slate-200 text-xs font-bold text-[#173B56] focus:outline-none focus:border-[#269B91]"
                  />
                  {(question.comparisonColumns?.length ?? 2) > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const cols = [...(question.comparisonColumns ?? [])];
                        cols.splice(cIdx, 1);
                        const rows = (question.comparisonRows ?? []).map((row) => {
                          const nextVals = [...row.values];
                          nextVals.splice(cIdx, 1);
                          return { ...row, values: nextVals };
                        });
                        onChange({ ...question, comparisonColumns: cols, comparisonRows: rows });
                      }}
                      aria-label={`حذف عمود المقارنة ${cIdx + 1}`}
                      className="w-7 h-7 inline-flex items-center justify-center rounded text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Comparison Rows (Criteria & Values) */}
          <div className="space-y-3">
            <span className="block text-xs font-bold text-[#173B56]">
              صفوف جدول المقارنة (وجوه المقارنة)
            </span>
            {(question.comparisonRows ?? []).map((row, rIdx) => {
              const numCols = question.comparisonColumns?.length ?? 2;
              return (
                <div
                  key={row.id}
                  className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-500 w-5 text-center tabular-nums shrink-0">
                      {formatNumber(rIdx + 1, effectiveNumeral)}
                    </span>
                    <input
                      type="text"
                      dir={isEnglish ? 'ltr' : 'rtl'}
                      value={row.criterion}
                      onChange={(e) => {
                        const val = normalizeQuestionDigits(e.currentTarget, e.target.value);
                        const rows = [...(question.comparisonRows ?? [])];
                        rows[rIdx] = { ...row, criterion: val };
                        onChange({ ...question, comparisonRows: rows });
                      }}
                      {...getFieldBinding(
                        `compCrit:${row.id}`,
                        `وجه المقارنة ${formatNumber(rIdx + 1, effectiveNumeral)}`,
                        true
                      )}
                      data-question-primary-input={rIdx === 0 ? 'true' : undefined}
                      placeholder={isEnglish ? 'Comparison criterion (e.g. Definition)' : 'وجه المقارنة (مثال: التعريف)'}
                      aria-label={`وجه المقارنة رقم ${rIdx + 1}`}
                      className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-sm font-bold text-[#173B56] focus:outline-none focus:border-[#269B91]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const rows = (question.comparisonRows ?? []).filter((r) => r.id !== row.id);
                        onChange({ ...question, comparisonRows: rows });
                      }}
                      aria-label={`حذف وجه المقارنة ${rIdx + 1}`}
                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Values for each column */}
                  <div
                    className="grid gap-2 ps-7"
                    style={{
                      gridTemplateColumns: `repeat(${Math.min(numCols, 3)}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: numCols }).map((_, colIdx) => {
                      const colTitle = (question.comparisonColumns ?? [])[colIdx] ?? `العمود ${colIdx + 1}`;
                      const val = row.values[colIdx] ?? '';
                      return (
                        <div key={colIdx} className="space-y-1">
                          <span className="block text-[10px] font-bold text-slate-500 truncate">
                            {colTitle}
                          </span>
                          <input
                            type="text"
                            dir={isEnglish ? 'ltr' : 'rtl'}
                            value={val}
                            onChange={(e) => {
                              const text = normalizeQuestionDigits(e.currentTarget, e.target.value);
                              const rows = [...(question.comparisonRows ?? [])];
                              const nextVals = [...row.values];
                              nextVals[colIdx] = text;
                              rows[rIdx] = { ...row, values: nextVals };
                              onChange({ ...question, comparisonRows: rows });
                            }}
                            {...getFieldBinding(
                              `compVal:${row.id}:${colIdx}`,
                              `${colTitle} - صف ${formatNumber(rIdx + 1, effectiveNumeral)}`,
                              true
                            )}
                            placeholder={isEnglish ? 'Value...' : 'القيمة...'}
                            aria-label={`قيمة ${colTitle} للصف ${rIdx + 1}`}
                            className="w-full h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-[#269B91]"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => {
                const numCols = question.comparisonColumns?.length ?? 2;
                const rows = question.comparisonRows ?? [];
                const nextRow = {
                  id: createId('row'),
                  criterion: '',
                  values: Array(numCols).fill(''),
                };
                pendingFocusKeyRef.current = `compCrit:${nextRow.id}`;
                onChange({ ...question, comparisonRows: [...rows, nextRow] });
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#006a63] hover:text-[#173B56] py-1.5 px-2.5 rounded-lg hover:bg-[#269B91]/10 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>إضافة وجه مقارنة جديد</span>
            </button>
          </div>
        </div>
      ) : question.type === 'image_question' ? (
        /* Single-Image Question Editor: Upload 1 image, size slider, alignment icons, sub-question text & placement */
        <div className="space-y-4">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              void handleAddImageFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />

          {(() => {
            const singleImg = question.images?.[0];
            const unifiedSize = Math.max(
              20,
              Math.min(
                100,
                question.imageSizePercent ?? singleImg?.sizePercent ?? 50
              )
            );
            const alignment: ImageAlignment =
              question.imageAlignment ?? 'center';
            const placement: SubQuestionPlacement =
              question.subQuestionPlacement ?? 'below';

            return (
              <>
                {!singleImg ? (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => imageInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        imageInputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setImageDragActive(true);
                    }}
                    onDragLeave={() => setImageDragActive(false)}
                    onDrop={handleImageDrop}
                    className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors cursor-pointer ${
                      imageDragActive
                        ? 'border-[#269B91] bg-[#269B91]/5'
                        : 'border-slate-300 bg-[#f7f9fb] hover:border-[#269B91]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
                      <UploadCloud
                        className="w-6 h-6 text-[#269B91] shrink-0"
                        aria-hidden="true"
                      />
                      <div className="text-center sm:text-start">
                        <p className="text-xs sm:text-sm font-bold text-[#173B56]">
                          {imageUploading
                            ? 'جاري تجهيز وضغط الصورة...'
                            : 'اضغط لإدراج صورة السؤال'}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          يمكنك سحب الصورة وإفلاتها هنا (PNG · JPG · WEBP) ثم التحكم في حجمها ومحاذاتها
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setImageDragActive(true);
                    }}
                    onDragLeave={() => setImageDragActive(false)}
                    onDrop={handleImageDrop}
                    className={`p-3.5 rounded-xl border space-y-3 transition-colors ${
                      imageDragActive
                        ? 'border-[#269B91] bg-[#269B91]/5'
                        : 'bg-slate-50/80 border-slate-200/80'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#173B56]">
                        صورة السؤال
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => imageInputRef.current?.click()}
                          className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white text-[11px] font-bold text-[#173B56] hover:border-[#269B91] hover:text-[#006a63] cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" aria-hidden="true" />
                          <span>استبدال الصورة</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeImage(singleImg.id)}
                          aria-label="حذف الصورة"
                          className="h-7 px-2 inline-flex items-center gap-1 rounded-md text-[11px] font-bold text-slate-500 hover:text-[#ba1a1a] hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>حذف</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                      <div className="w-24 h-20 rounded-lg border border-slate-200 bg-white p-1 flex items-center justify-center overflow-hidden shrink-0">
                        <img
                          src={singleImg.dataUrl}
                          alt={singleImg.caption || 'صورة السؤال'}
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>

                      <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                        <input
                          type="text"
                          dir={isEnglish ? 'ltr' : 'rtl'}
                          value={singleImg.caption ?? ''}
                          onChange={(e) =>
                            updateImage(singleImg.id, {
                              caption: normalizeQuestionDigits(
                                e.currentTarget,
                                e.target.value
                              ),
                            })
                          }
                          {...getFieldBinding(
                            `imgCaption:${singleImg.id}`,
                            'تسمية تحت الصورة'
                          )}
                          placeholder={
                            isEnglish
                              ? 'Caption under image (optional)'
                              : 'تسمية تحت الصورة (اختياري)'
                          }
                          aria-label="تسمية تحت الصورة"
                          className="w-full h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs text-[#191c1e] focus:outline-none focus:border-[#269B91]"
                        />
                        <input
                          type="text"
                          dir={isEnglish ? 'ltr' : 'rtl'}
                          value={singleImg.answerText ?? ''}
                          onChange={(e) =>
                            updateImage(singleImg.id, {
                              answerText: normalizeQuestionDigits(
                                e.currentTarget,
                                e.target.value
                              ),
                            })
                          }
                          {...getFieldBinding(
                            `imgAnswer:${singleImg.id}`,
                            'الإجابة النموذجية للصورة'
                          )}
                          placeholder="الإجابة لنموذج المعلم (اختياري)"
                          aria-label="الإجابة النموذجية للصورة"
                          className="w-full h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 focus:outline-none focus:border-[#269B91]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {imageError && (
                  <p className="text-xs font-bold text-[#ba1a1a]">{imageError}</p>
                )}

                {/* Image Controls: Size Slider + Quick Presets + Alignment Icons + Sub-Question Placement */}
                <div className="p-3.5 rounded-xl bg-[#f7f9fb] border border-slate-200 space-y-3">
                  {/* Live Synchronized Size Slider */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold text-[#173B56]">
                          حجم الصورة في الورقة
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-bold text-[#006a63] tabular-nums">
                          {formatNumber(unifiedSize, effectiveNumeral)}٪
                        </span>
                      </div>

                      <div
                        role="group"
                        aria-label="أحجام سريعة للصورة"
                        className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-white border border-slate-200"
                      >
                        {[25, 50, 75, 100].map((presetPct) => {
                          const isCurrent = unifiedSize === presetPct;
                          return (
                            <button
                              key={presetPct}
                              type="button"
                              aria-pressed={isCurrent}
                              onClick={() => handleUnifiedImageSizeChange(presetPct)}
                              className={`h-6 px-2 rounded-md text-[11px] font-bold tabular-nums transition-all duration-150 active:scale-95 cursor-pointer ${
                                isCurrent
                                  ? 'bg-[#269B91] text-white'
                                  : 'text-slate-600 hover:text-[#173B56] hover:bg-slate-100'
                              }`}
                            >
                              {formatNumber(presetPct, effectiveNumeral)}٪
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                        {formatNumber(20, effectiveNumeral)}٪
                      </span>
                      <input
                        type="range"
                        dir={isEnglish ? 'ltr' : 'rtl'}
                        min={20}
                        max={100}
                        step={1}
                        value={unifiedSize}
                        style={
                          {
                            '--slider-pct': `${Math.round(((unifiedSize - 20) / 80) * 100)}%`,
                          } as CSSProperties
                        }
                        onChange={(e) =>
                          handleUnifiedImageSizeChange(Number(e.target.value))
                        }
                        aria-label={`شريط تغيير حجم الصورة (${formatNumber(unifiedSize, effectiveNumeral)}٪)`}
                        className="mueen-range-slider flex-1 w-full cursor-pointer"
                      />
                      <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                        {formatNumber(100, effectiveNumeral)}٪
                      </span>
                    </div>
                  </div>

                  {/* Alignment + Sub-question Placement */}
                  <div className="pt-2.5 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#173B56]">
                        محاذاة الصورة:
                      </span>
                      <div
                        role="group"
                        aria-label="محاذاة الصورة"
                        className="inline-flex items-center p-0.5 rounded-lg bg-white border border-slate-200 gap-0.5"
                      >
                        {(
                          [
                            {
                              value: 'right',
                              label: 'يمين',
                              icon: AlignRight,
                            },
                            {
                              value: 'center',
                              label: 'توسيط',
                              icon: AlignCenter,
                            },
                            {
                              value: 'left',
                              label: 'يسار',
                              icon: AlignLeft,
                            },
                          ] as const
                        ).map(({ value, label, icon: AlignIcon }) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() =>
                              onChange({ ...question, imageAlignment: value })
                            }
                            aria-label={`محاذاة ${label}`}
                            aria-pressed={alignment === value}
                            title={label}
                            className={`h-7 px-2.5 inline-flex items-center gap-1 rounded-md text-[11px] font-bold transition-all duration-150 active:scale-[0.97] cursor-pointer ${
                              alignment === value
                                ? 'bg-[#173B56] text-white'
                                : 'text-slate-600 hover:text-[#173B56] hover:bg-slate-100'
                            }`}
                          >
                            <AlignIcon className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#173B56]">
                        مكان السؤال الفرعي:
                      </span>
                      <div
                        role="group"
                        aria-label="مكان نص السؤال الفرعي"
                        className="inline-flex items-center p-0.5 rounded-lg bg-white border border-slate-200 gap-0.5"
                      >
                        {(
                          [
                            {
                              value: 'below',
                              label: 'تحت الصورة',
                              icon: Rows2,
                            },
                            {
                              value: 'beside',
                              label: 'بجانب الصورة',
                              icon: Columns2,
                            },
                          ] as const
                        ).map(({ value, label, icon: PlaceIcon }) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() =>
                              onChange({
                                ...question,
                                subQuestionPlacement: value,
                              })
                            }
                            aria-pressed={placement === value}
                            className={`h-7 px-2.5 inline-flex items-center gap-1 rounded-md text-[11px] font-bold transition-all duration-150 active:scale-[0.97] cursor-pointer ${
                              placement === value
                                ? 'bg-[#269B91] text-white'
                                : 'text-slate-600 hover:text-[#173B56] hover:bg-slate-100'
                            }`}
                          >
                            <PlaceIcon className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sub-Question Text Editor */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#173B56]">
                      نص السؤال الفرعي (اختياري)
                    </span>
                    <span className="text-[11px] text-slate-500">
                      يظهر {placement === 'beside' ? 'بجانب الصورة' : 'تحت الصورة'}
                    </span>
                  </div>

                  {question.items.length <= 1 ? (
                    <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-200/70 space-y-2">
                      <div className="flex items-start gap-2">
                        <textarea
                          rows={2}
                          dir={isEnglish ? 'ltr' : 'rtl'}
                          value={question.items[0]?.text ?? ''}
                          onChange={(e) =>
                            handlePrimarySubQuestionChange({
                              text: normalizeQuestionDigits(
                                e.currentTarget,
                                e.target.value
                              ),
                            })
                          }
                          {...getFieldBinding('primarySubText', 'نص السؤال الفرعي', true)}
                          placeholder={
                            isEnglish
                              ? 'Write sub-question text (appears beside or below image)...'
                              : 'اكتب نص السؤال الفرعي هنا (يظهر بجانب الصورة أو تحتها)...'
                          }
                          aria-label={`نص السؤال الفرعي في ${qLabel}`}
                          className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-[#191c1e] focus:outline-none focus:border-[#269B91] resize-y"
                        />
                        {question.items[0] && (
                          <button
                            type="button"
                            onClick={() => removeItem(question.items[0].id)}
                            aria-label="مسح نص السؤال الفرعي"
                            className="mt-1 w-7 h-7 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#ba1a1a] hover:bg-red-50 shrink-0 cursor-pointer"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        dir={isEnglish ? 'ltr' : 'rtl'}
                        value={question.items[0]?.answerText ?? ''}
                        onChange={(e) =>
                          handlePrimarySubQuestionChange({
                            answerText: normalizeQuestionDigits(
                              e.currentTarget,
                              e.target.value
                            ),
                          })
                        }
                        {...getFieldBinding(
                          'primarySubAnswer',
                          'الإجابة النموذجية للسؤال الفرعي',
                          true
                        )}
                        placeholder="الإجابة النموذجية للسؤال الفرعي (اختياري)"
                        aria-label="الإجابة النموذجية للسؤال الفرعي"
                        className="w-full h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 focus:outline-none focus:border-[#269B91]"
                      />
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {question.items.map((item, iIdx) => (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl bg-slate-50/70 border border-slate-200/70 flex items-start gap-2"
                        >
                          <span className="mt-2 text-xs font-bold text-[#173B56] w-6 text-center tabular-nums shrink-0">
                            {formatNumber(iIdx + 1, effectiveNumeral)})
                          </span>
                          <div className="flex-1 space-y-2">
                            <input
                              type="text"
                              dir={isEnglish ? 'ltr' : 'rtl'}
                              value={item.text}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  text: normalizeQuestionDigits(
                                    e.currentTarget,
                                    e.target.value
                                  ),
                                })
                              }
                              {...getFieldBinding(
                                `itemText:${item.id}`,
                                `الفقرة ${formatNumber(iIdx + 1, effectiveNumeral)}`,
                                true
                              )}
                              placeholder={
                                isEnglish
                                  ? 'Sub-question text related to the image...'
                                  : 'نص فقرة أو سؤال فرعي مرتبط بالصورة...'
                              }
                              aria-label={`نص الفقرة ${iIdx + 1} في ${qLabel}`}
                              className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-sm text-[#191c1e] focus:outline-none focus:border-[#269B91]"
                            />
                            <input
                              type="text"
                              dir={isEnglish ? 'ltr' : 'rtl'}
                              value={item.answerText ?? ''}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  answerText: normalizeQuestionDigits(
                                    e.currentTarget,
                                    e.target.value
                                  ),
                                })
                              }
                              {...getFieldBinding(
                                `itemAnswer:${item.id}`,
                                `إجابة الفقرة ${formatNumber(iIdx + 1, effectiveNumeral)}`,
                                true
                              )}
                              placeholder="الإجابة النموذجية (اختياري)"
                              aria-label={`الإجابة النموذجية للفقرة ${iIdx + 1}`}
                              className="w-full h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 focus:outline-none focus:border-[#269B91]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            aria-label={`حذف الفقرة ${iIdx + 1}`}
                            className="mt-1 w-7 h-7 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#ba1a1a] hover:bg-red-50 shrink-0 cursor-pointer"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={addItem}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#173B56] hover:text-[#006a63] py-1.5 px-2.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>إضافة فقرة فرعية أخرى</span>
                  </button>
                </div>
              </>
            );
          })()}
        </div>
      ) : (
        /* Sub-items Editor for Fill Blank / MCQ / True-False / Essay */
        <div className="space-y-3">
          {question.items.map((item, iIdx) => (
            <div
              key={item.id}
              className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/70 space-y-2.5"
            >
              <div className="flex items-start gap-2.5">
                <span className="mt-2 text-xs font-bold text-[#173B56] w-6 text-center tabular-nums shrink-0">
                  {formatNumber(iIdx + 1, effectiveNumeral)})
                </span>
                <div className="flex-1 space-y-2">
                  <textarea
                    rows={2}
                    dir={isEnglish ? 'ltr' : 'rtl'}
                    value={item.text}
                    onChange={(e) =>
                      updateItem(item.id, {
                        text: normalizeQuestionDigits(
                          e.currentTarget,
                          e.target.value
                        ),
                      })
                    }
                    {...getFieldBinding(
                      `itemText:${item.id}`,
                      `الفقرة ${formatNumber(iIdx + 1, effectiveNumeral)}`,
                      true
                    )}
                    data-question-primary-input={iIdx === 0 ? 'true' : undefined}
                    placeholder={
                      isEnglish
                        ? 'Write the question item text here...'
                        : 'اكتب نص الفقرة هنا...'
                    }
                    aria-label={`نص الفقرة ${iIdx + 1} في ${qLabel}`}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-[#191c1e] focus:outline-none focus:border-[#269B91] resize-y"
                  />

                  {/* Fill-in-the-blank helper + answer key */}
                  {question.type === 'fill_blank' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateItem(item.id, {
                            text: `${item.text}${item.text.endsWith(' ') || !item.text ? '' : ' '}...................... `,
                          })
                        }
                        className="text-xs font-medium text-[#173B56] bg-white border border-slate-200 hover:border-[#269B91] px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                      >
                        + إدراج فراغ (.....)
                      </button>
                      <input
                        type="text"
                        dir={isEnglish ? 'ltr' : 'rtl'}
                        value={item.answerText ?? ''}
                        onChange={(e) =>
                          updateItem(item.id, {
                            answerText: normalizeQuestionDigits(
                              e.currentTarget,
                              e.target.value
                            ),
                          })
                        }
                        {...getFieldBinding(
                          `itemAnswer:${item.id}`,
                          `إجابة الفقرة ${formatNumber(iIdx + 1, effectiveNumeral)}`,
                          true
                        )}
                        placeholder="الإجابة النموذجية (تظهر فقط في نموذج الإجابة)"
                        aria-label={`الإجابة النموذجية للفقرة ${iIdx + 1}`}
                        className="flex-1 min-w-[200px] h-8 px-3 rounded-md border border-slate-200 bg-white text-xs text-slate-700 focus:outline-none focus:border-[#269B91]"
                      />
                    </div>
                  )}

                  {/* True / False answer selector */}
                  {question.type === 'true_false' && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">
                        إجابة نموذج المعلم:
                      </span>
                      <button
                        type="button"
                        onClick={() => updateItem(item.id, { isTrue: true })}
                        className={`px-3 py-1 rounded-md text-xs font-bold border transition-colors cursor-pointer ${
                          item.isTrue !== false
                            ? 'bg-[#269B91] text-white border-[#269B91]'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        ✓ عبارة صحيحة
                      </button>
                      <button
                        type="button"
                        onClick={() => updateItem(item.id, { isTrue: false })}
                        className={`px-3 py-1 rounded-md text-xs font-bold border transition-colors cursor-pointer ${
                          item.isTrue === false
                            ? 'bg-[#ba1a1a] text-white border-[#ba1a1a]'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        × عبارة خاطئة
                      </button>
                    </div>
                  )}

                  {/* MCQ choices editor */}
                  {question.type === 'mcq' && (
                    <div className="space-y-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {(item.choices ?? []).map((choice, cIdx) => {
                          const isCorrect = (item.correctChoiceIndex ?? 0) === cIdx;
                          return (
                            <div
                              key={cIdx}
                              className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  updateItem(item.id, {
                                    correctChoiceIndex: cIdx,
                                  })
                                }
                                title="تحديد كإجابة صحيحة في نموذج الإجابة"
                                aria-label={`تحديد الخيار ${cIdx + 1} كإجابة صحيحة`}
                                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 cursor-pointer ${
                                  isCorrect
                                    ? 'border-[#269B91] bg-[#269B91]'
                                    : 'border-slate-300'
                                }`}
                              >
                                {isCorrect && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                )}
                              </button>
                              <input
                                type="text"
                                dir={isEnglish ? 'ltr' : 'rtl'}
                                value={choice}
                                onChange={(e) => {
                                  const nextChoices = [...(item.choices ?? [])];
                                  nextChoices[cIdx] = normalizeQuestionDigits(
                                    e.currentTarget,
                                    e.target.value
                                  );
                                  updateItem(item.id, { choices: nextChoices });
                                }}
                                {...getFieldBinding(
                                  `choice:${item.id}:${cIdx}`,
                                  `خيار ${formatNumber(cIdx + 1, effectiveNumeral)} - الفقرة ${formatNumber(iIdx + 1, effectiveNumeral)}`,
                                  true
                                )}
                                aria-label={`الخيار ${cIdx + 1}`}
                                className="w-28 sm:w-32 text-xs text-[#191c1e] focus:outline-none"
                              />
                              {(item.choices?.length ?? 0) > 2 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextChoices = (
                                      item.choices ?? []
                                    ).filter((_, idx) => idx !== cIdx);
                                    const nextCorrect =
                                      (item.correctChoiceIndex ?? 0) >=
                                      nextChoices.length
                                        ? 0
                                        : item.correctChoiceIndex ?? 0;
                                    updateItem(item.id, {
                                      choices: nextChoices,
                                      correctChoiceIndex: nextCorrect,
                                    });
                                  }}
                                  aria-label={`حذف الخيار ${cIdx + 1}`}
                                  className="text-slate-400 hover:text-[#ba1a1a] cursor-pointer"
                                >
                                  <X className="w-3 h-3" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                        {(item.choices?.length ?? 0) < 5 && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextChoiceIndex = item.choices?.length ?? 0;
                              pendingFocusKeyRef.current = `choice:${item.id}:${nextChoiceIndex}`;
                              updateItem(item.id, {
                                choices: [
                                  ...(item.choices ?? []),
                                  isEnglish
                                    ? `Option ${nextChoiceIndex + 1}`
                                    : `خيار ${formatNumber(nextChoiceIndex + 1, effectiveNumeral)}`,
                                ],
                              });
                            }}
                            className="text-xs font-bold text-[#006a63] hover:underline px-2 py-1 cursor-pointer"
                          >
                            + خيار
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Essay options */}
                  {question.type === 'essay' && (
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                        <span>أسطر الإجابة:</span>
                        <select
                          value={item.answerLines ?? 2}
                          onChange={(e) =>
                            updateItem(item.id, {
                              answerLines: Number(e.target.value),
                            })
                          }
                          className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs font-medium focus:outline-none focus:border-[#269B91]"
                        >
                          <option value={0}>بدون أسطر</option>
                          <option value={1}>سطر واحد</option>
                          <option value={2}>سطران</option>
                          <option value={3}>3 أسطر</option>
                          <option value={4}>4 أسطر</option>
                        </select>
                      </label>
                      <input
                        type="text"
                        dir={isEnglish ? 'ltr' : 'rtl'}
                        value={item.answerText ?? ''}
                        onChange={(e) =>
                          updateItem(item.id, {
                            answerText: normalizeQuestionDigits(
                              e.currentTarget,
                              e.target.value
                            ),
                          })
                        }
                        {...getFieldBinding(
                          `itemAnswer:${item.id}`,
                          `إجابة الفقرة ${formatNumber(iIdx + 1, effectiveNumeral)}`,
                          true
                        )}
                        placeholder="ملخص الإجابة لنموذج المعلم (اختياري)"
                        aria-label={`ملخص الإجابة النموذجية للفقرة ${iIdx + 1}`}
                        className="flex-1 min-w-[200px] h-8 px-3 rounded-md border border-slate-200 bg-white text-xs text-slate-700 focus:outline-none focus:border-[#269B91]"
                      />
                    </div>
                  )}
                </div>

                {question.items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label={`حذف الفقرة ${iIdx + 1}`}
                    className="mt-1.5 w-7 h-7 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#ba1a1a] hover:bg-red-50 shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#006a63] hover:text-[#173B56] py-1.5 px-2.5 rounded-lg hover:bg-[#269B91]/10 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>إضافة فقرة جديدة داخل {qLabel}</span>
          </button>
        </div>
      )}
    </article>
  );
}
