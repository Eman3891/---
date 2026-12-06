import { ArrowDown, ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getPreferredScrollBehavior } from '../utils/scrollHelpers';

interface FloatingScrollButtonsProps {
  refreshTrigger?: string;
  hasMobileBottomDock?: boolean;
  hiddenOnMobile?: boolean;
}

interface ScrollState {
  hasOverflow: boolean;
  atTop: boolean;
  atBottom: boolean;
}

export function FloatingScrollButtons({
  refreshTrigger,
  hasMobileBottomDock = false,
  hiddenOnMobile = false,
}: FloatingScrollButtonsProps) {
  const [scrollState, setScrollState] = useState<ScrollState>({
    hasOverflow: false,
    atTop: true,
    atBottom: false,
  });

  useEffect(() => {
    function updateScrollMetrics() {
      const doc = document.documentElement;
      const scrollHeight = Math.max(doc.scrollHeight, document.body?.scrollHeight ?? 0);
      const viewportHeight = window.innerHeight;
      const scrollY = window.scrollY;
      const maxScroll = Math.max(0, scrollHeight - viewportHeight);

      const hasOverflow = maxScroll > 120;
      const atTop = scrollY <= 40;
      const atBottom = maxScroll > 0 && scrollY >= maxScroll - 40;

      setScrollState((prev) => {
        if (
          prev.hasOverflow === hasOverflow &&
          prev.atTop === atTop &&
          prev.atBottom === atBottom
        ) {
          return prev;
        }
        return { hasOverflow, atTop, atBottom };
      });
    }

    updateScrollMetrics();
    const rafId = window.requestAnimationFrame(updateScrollMetrics);

    window.addEventListener('scroll', updateScrollMetrics, { passive: true });
    window.addEventListener('resize', updateScrollMetrics);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateScrollMetrics);
      observer.observe(document.documentElement);
      if (document.body) {
        observer.observe(document.body);
      }
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', updateScrollMetrics);
      window.removeEventListener('resize', updateScrollMetrics);
      observer?.disconnect();
    };
  }, [refreshTrigger]);

  if (!scrollState.hasOverflow) {
    return null;
  }

  function scrollToEdge(target: 'top' | 'bottom') {
    const behavior = getPreferredScrollBehavior();
    const maxY = Math.max(
      document.documentElement.scrollHeight,
      document.body?.scrollHeight ?? 0
    );

    window.scrollTo({
      top: target === 'top' ? 0 : maxY,
      behavior,
    });
  }

  return (
    <div
      role="group"
      aria-label="التنقل السريع لأعلى وأسفل الصفحة"
      className={`no-print fixed z-40 ${
        hiddenOnMobile ? 'hidden lg:flex' : 'flex'
      } flex-col bg-white/95 backdrop-blur-sm rounded-xl border border-slate-200 shadow-[0_6px_20px_rgba(23,59,86,0.14)] overflow-hidden divide-y divide-slate-100 ${
        hasMobileBottomDock
          ? 'bottom-20 left-3 lg:bottom-5 lg:left-5'
          : 'bottom-5 left-5'
      }`}
    >
      <button
        type="button"
        onClick={() => scrollToEdge('top')}
        disabled={scrollState.atTop}
        aria-label="الانتقال إلى أعلى الصفحة"
        title="أعلى الصفحة"
        className="w-10 h-10 flex items-center justify-center text-[#173B56] hover:bg-[#f7f9fb] hover:text-[#269B91] disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#173B56] disabled:cursor-default transition-colors cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#269B91]"
      >
        <ArrowUp className="w-4 h-4" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() => scrollToEdge('bottom')}
        disabled={scrollState.atBottom}
        aria-label="الانتقال إلى أسفل الصفحة"
        title="أسفل الصفحة"
        className="w-10 h-10 flex items-center justify-center text-[#173B56] hover:bg-[#f7f9fb] hover:text-[#269B91] disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#173B56] disabled:cursor-default transition-colors cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#269B91]"
      >
        <ArrowDown className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
