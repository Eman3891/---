import { GripHorizontal, LocateFixed } from 'lucide-react';
import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

export interface FloatingWindowPosition {
  x: number;
  y: number;
}

interface FloatingToolWindowProps {
  ariaLabel: string;
  borderClassName: string;
  maxWidthClassName?: string;
  dir?: 'rtl' | 'ltr';
  position: FloatingWindowPosition;
  onPositionChange: (next: FloatingWindowPosition) => void;
  onResetPosition: () => void;
  children: ReactNode;
}

interface DragSession {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startPosX: number;
  startPosY: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function FloatingToolWindow({
  ariaLabel,
  borderClassName,
  maxWidthClassName = 'max-w-[780px]',
  dir = 'rtl',
  position,
  onPositionChange,
  onResetPosition,
  children,
}: FloatingToolWindowProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const positionRef = useRef(position);
  positionRef.current = position;

  const [isDragging, setIsDragging] = useState(false);
  const [isDesktopViewport, setIsDesktopViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const syncViewport = () => {
      setIsDesktopViewport(window.innerWidth >= 1024);
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  const computeBounds = useCallback(
    (currPos: FloatingWindowPosition) => {
      const cardEl = cardRef.current;
      if (!cardEl || typeof window === 'undefined') {
        return { minX: -320, maxX: 320, minY: -60, maxY: 320 };
      }
      const rect = cardEl.getBoundingClientRect();
      const baseLeft = rect.left - currPos.x;
      const baseTop = rect.top - currPos.y;
      const margin = 8;

      let minX: number;
      let maxX: number;
      if (rect.width <= window.innerWidth - margin * 2) {
        minX = margin - baseLeft;
        maxX = window.innerWidth - margin - rect.width - baseLeft;
      } else {
        minX = Math.min(margin - baseLeft, window.innerWidth - 140 - baseLeft);
        maxX = Math.max(margin - baseLeft, 140 - rect.width - baseLeft);
      }

      const minY = margin - baseTop;
      const maxBottomLimit =
        rect.height <= window.innerHeight - margin * 2
          ? window.innerHeight - margin - rect.height
          : window.innerHeight - 120;
      const maxY = Math.max(minY, maxBottomLimit - baseTop);

      return { minX, maxX, minY, maxY };
    },
    []
  );

  const clampCurrentPosition = useCallback(() => {
    if (!isDesktopViewport) return;
    const curr = positionRef.current;
    const { minX, maxX, minY, maxY } = computeBounds(curr);
    const nextX = Math.round(clamp(curr.x, minX, maxX));
    const nextY = Math.round(clamp(curr.y, minY, maxY));
    if (nextX !== curr.x || nextY !== curr.y) {
      onPositionChange({ x: nextX, y: nextY });
    }
  }, [computeBounds, isDesktopViewport, onPositionChange]);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      clampCurrentPosition();
    });
    const observer =
      typeof ResizeObserver !== 'undefined' && cardRef.current
        ? new ResizeObserver(() => {
            if (!dragSessionRef.current) {
              clampCurrentPosition();
            }
          })
        : null;

    if (observer && cardRef.current) {
      observer.observe(cardRef.current);
    }
    window.addEventListener('resize', clampCurrentPosition);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', clampCurrentPosition);
    };
  }, [clampCurrentPosition]);

  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (!isDesktopViewport) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea')) return;

    e.preventDefault();
    const curr = positionRef.current;
    const bounds = computeBounds(curr);
    dragSessionRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPosX: curr.x,
      startPosY: curr.y,
      ...bounds,
    };
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    const dx = e.clientX - session.startClientX;
    const dy = e.clientY - session.startClientY;
    const nextX = Math.round(
      clamp(session.startPosX + dx, session.minX, session.maxX)
    );
    const nextY = Math.round(
      clamp(session.startPosY + dy, session.minY, session.maxY)
    );
    onPositionChange({ x: nextX, y: nextY });
  }

  function handlePointerEnd(e: ReactPointerEvent<HTMLDivElement>) {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    dragSessionRef.current = null;
    setIsDragging(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
  }

  const hasCustomPosition =
    Math.abs(position.x) > 2 || Math.abs(position.y) > 2;
  const isEnglish = dir === 'ltr';

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className="no-print fixed inset-x-0 top-2 lg:top-[68px] z-50 px-2 sm:px-4 pointer-events-none"
    >
      <div
        ref={cardRef}
        style={
          isDesktopViewport
            ? { transform: `translate3d(${position.x}px, ${position.y}px, 0)` }
            : undefined
        }
        className={`${maxWidthClassName} mx-auto pointer-events-auto rounded-2xl border ${borderClassName} bg-white/95 backdrop-blur-md shadow-[0_14px_40px_rgba(23,59,86,0.20)] overflow-hidden lg:will-change-transform ${
          isDragging ? 'ring-2 ring-[#269B91]/40 shadow-[0_18px_46px_rgba(23,59,86,0.26)]' : ''
        }`}
      >
        {/* Top Draggable Handle Bar (Desktop only) */}
        <div
          dir={dir}
          onMouseDown={(e) => e.preventDefault()}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          title={
            isEnglish
              ? 'Drag to move window freely'
              : 'اسحب لتحريك النافذة بحرية في أي مكان'
          }
          className={`hidden lg:flex h-8 px-3 border-b border-slate-200/80 bg-slate-100/80 items-center justify-between gap-2 select-none touch-none ${
            isDragging ? 'cursor-grabbing bg-[#269B91]/10' : 'cursor-grab'
          }`}
        >
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 min-w-0">
            <GripHorizontal
              className="w-4 h-4 text-[#269B91] shrink-0"
              aria-hidden="true"
            />
            <span className="truncate">
              {isEnglish
                ? 'Drag to move window'
                : 'اسحب من هنا لتحريك النافذة بحرية'}
            </span>
          </div>

          {hasCustomPosition && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onResetPosition}
              title={
                isEnglish ? 'Center window' : 'إعادة النافذة إلى المنتصف'
              }
              className="h-6 px-2 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white hover:border-[#269B91] hover:text-[#006a63] text-[10px] font-bold text-[#173B56] transition-colors shrink-0 cursor-pointer"
            >
              <LocateFixed className="w-3 h-3" aria-hidden="true" />
              <span>{isEnglish ? 'Center' : 'إعادة التمركز'}</span>
            </button>
          )}
        </div>

        {/* Scrollable Inner Tool Body */}
        <div className="p-1 sm:p-1.5 max-h-[min(65dvh,calc(100dvh-56px))] lg:max-h-[calc(85vh-112px)] overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}
