import { useEffect, useRef, useState } from "react";

type Options = {
  onRefresh: () => void | Promise<void>;
  /** Minimum drag distance (px) to trigger refresh. */
  threshold?: number;
  /** Disable on desktop / non-touch. Defaults true. */
  enabled?: boolean;
};

/**
 * Lightweight pull-to-refresh for mobile browsers.
 * - Only triggers when the page is scrolled to the very top.
 * - Returns the current pull offset (px) so the caller can render an indicator.
 * - No external dependencies; gracefully no-ops on desktop.
 */
export function usePullToRefresh({ onRefresh, threshold = 70, enabled = true }: Options) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef<number | null>(null);
  const active = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    if (typeof window === "undefined") return;

    const onTouchStart = (e: TouchEvent) => {
      if (window.scrollY > 0 || refreshing) return;
      startY.current = e.touches[0].clientY;
      active.current = true;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!active.current || startY.current == null) return;
      const dy = e.touches[0].clientY - startY.current;
      if (dy <= 0) {
        setPull(0);
        return;
      }
      // Resistance curve so it feels rubbery, not 1:1.
      const damped = Math.min(threshold * 1.5, Math.pow(dy, 0.85));
      setPull(damped);
    };

    const onTouchEnd = async () => {
      if (!active.current) return;
      active.current = false;
      startY.current = null;
      if (pull >= threshold) {
        setRefreshing(true);
        try {
          await onRefresh();
        } finally {
          setRefreshing(false);
          setPull(0);
        }
      } else {
        setPull(0);
      }
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);

    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [enabled, onRefresh, pull, refreshing, threshold]);

  return { pull, refreshing, threshold };
}
