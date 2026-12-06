export function getPreferredScrollBehavior(): ScrollBehavior {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return 'auto';
  }
  return 'smooth';
}

export function scrollWindowToTop(): void {
  if (typeof window === 'undefined') return;
  window.scrollTo({
    top: 0,
    behavior: getPreferredScrollBehavior(),
  });
}

export function scrollElementWithTopClearance(
  element: HTMLElement | null,
  topClearance = 12
): void {
  if (typeof window === 'undefined' || !element) return;
  const targetTop = Math.max(
    0,
    Math.round(element.getBoundingClientRect().top + window.scrollY - topClearance)
  );
  window.scrollTo({
    top: targetTop,
    behavior: getPreferredScrollBehavior(),
  });
}

export function ensureElementInView(
  element: HTMLElement | null,
  options?: {
    topMargin?: number;
    bottomMargin?: number;
  }
): void {
  if (typeof window === 'undefined' || !element) return;
  const rect = element.getBoundingClientRect();
  const topMargin = options?.topMargin ?? 16;
  const bottomMargin = options?.bottomMargin ?? 16;
  const viewportHeight = window.innerHeight;
  const maxVisibleBottom = Math.max(topMargin + 40, viewportHeight - bottomMargin);

  let deltaY = 0;
  if (rect.top < topMargin) {
    deltaY = rect.top - topMargin;
  } else if (rect.bottom > maxVisibleBottom) {
    const pushDownNeeded = rect.bottom - maxVisibleBottom;
    const maxPushWithoutClippingTop = Math.max(0, rect.top - topMargin);
    deltaY = Math.min(pushDownNeeded, maxPushWithoutClippingTop);
    if (deltaY <= 0 && rect.height > maxVisibleBottom - topMargin) {
      deltaY = rect.top - topMargin;
    }
  }

  if (Math.abs(deltaY) < 2) return;

  window.scrollTo({
    top: Math.max(0, Math.round(window.scrollY + deltaY)),
    behavior: getPreferredScrollBehavior(),
  });
}
