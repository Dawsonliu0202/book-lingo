import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils";

interface VerticalScrollRulerProps {
  rootRef: RefObject<HTMLElement>;
  refreshKey?: string;
}

interface ScrollMetrics {
  progress: number;
  visible: boolean;
}

const tickCount = 24;
const minScrollableDistance = 6;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function hasFixedAncestor(element: HTMLElement, root: HTMLElement) {
  let cursor: HTMLElement | null = element;

  while (cursor && cursor !== root) {
    if (window.getComputedStyle(cursor).position === "fixed") {
      return true;
    }
    cursor = cursor.parentElement;
  }

  return false;
}

function canScrollVertically(element: HTMLElement) {
  const style = window.getComputedStyle(element);
  const overflowY = style.overflowY;
  const allowsVerticalScroll =
    overflowY === "auto" ||
    overflowY === "scroll" ||
    overflowY === "overlay" ||
    element.classList.contains("epub-container");

  return (
    allowsVerticalScroll &&
    element.scrollHeight - element.clientHeight > minScrollableDistance
  );
}

function isVisibleCandidate(element: HTMLElement) {
  const rect = element.getBoundingClientRect();

  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.bottom > 0 &&
    rect.right > 0 &&
    rect.top < window.innerHeight &&
    rect.left < window.innerWidth
  );
}

function findScrollTarget(root: HTMLElement) {
  const candidates = [
    root,
    ...Array.from(root.querySelectorAll<HTMLElement>("*")),
  ];
  let bestTarget: HTMLElement | null = null;
  let bestScore = 0;

  for (const candidate of candidates) {
    if (
      candidate.closest("[data-scroll-ruler-ignore='true']") ||
      hasFixedAncestor(candidate, root) ||
      !isVisibleCandidate(candidate) ||
      !canScrollVertically(candidate)
    ) {
      continue;
    }

    const rect = candidate.getBoundingClientRect();
    const scrollRange = candidate.scrollHeight - candidate.clientHeight;
    const visibleArea =
      Math.min(rect.width, window.innerWidth) *
      Math.min(rect.height, window.innerHeight);
    const epubPriority = candidate.classList.contains("epub-container")
      ? 100000
      : 0;
    const score = epubPriority + scrollRange + visibleArea / 1000;

    if (score > bestScore) {
      bestTarget = candidate;
      bestScore = score;
    }
  }

  return bestTarget;
}

function readMetrics(target: HTMLElement | null): ScrollMetrics {
  if (!target) {
    return { progress: 0, visible: false };
  }

  const maxScrollTop = target.scrollHeight - target.clientHeight;
  if (maxScrollTop <= minScrollableDistance) {
    return { progress: 0, visible: false };
  }

  return {
    progress: clamp(target.scrollTop / maxScrollTop, 0, 1),
    visible: true,
  };
}

export function VerticalScrollRuler({
  rootRef,
  refreshKey,
}: VerticalScrollRulerProps) {
  const ticks = useMemo(
    () =>
      Array.from({ length: tickCount }, (_, index) => ({
        index,
        top: (index / (tickCount - 1)) * 100,
      })),
    [],
  );
  const trackRef = useRef<HTMLDivElement | null>(null);
  const scrollTargetRef = useRef<HTMLElement | null>(null);
  const metricsFrameRef = useRef<number | null>(null);
  const [scrollTarget, setScrollTarget] = useState<HTMLElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [metrics, setMetrics] = useState<ScrollMetrics>({
    progress: 0,
    visible: false,
  });

  const updateMetrics = useCallback((target = scrollTargetRef.current) => {
    if (metricsFrameRef.current) {
      window.cancelAnimationFrame(metricsFrameRef.current);
    }

    metricsFrameRef.current = window.requestAnimationFrame(() => {
      metricsFrameRef.current = null;
      const nextMetrics = readMetrics(target);
      setMetrics((current) =>
        current.visible === nextMetrics.visible &&
        Math.abs(current.progress - nextMetrics.progress) < 0.001
          ? current
          : nextMetrics,
      );
    });
  }, []);

  const scanForTarget = useCallback(() => {
    const root = rootRef.current;
    const nextTarget = root ? findScrollTarget(root) : null;

    scrollTargetRef.current = nextTarget;
    setScrollTarget((current) =>
      current === nextTarget ? current : nextTarget,
    );
    updateMetrics(nextTarget);
  }, [rootRef, updateMetrics]);

  const scrollToProgress = useCallback(
    (progress: number) => {
      const target = scrollTargetRef.current;
      if (!target) {
        return;
      }

      const maxScrollTop = target.scrollHeight - target.clientHeight;
      target.scrollTo({
        top: clamp(progress, 0, 1) * maxScrollTop,
        behavior: "auto",
      });
      updateMetrics(target);
    },
    [updateMetrics],
  );

  const scrollToClientY = useCallback(
    (clientY: number) => {
      const track = trackRef.current;
      if (!track) {
        return;
      }

      const rect = track.getBoundingClientRect();
      const nextProgress = clamp((clientY - rect.top) / rect.height, 0, 1);
      scrollToProgress(nextProgress);
    },
    [scrollToProgress],
  );

  useEffect(() => {
    scanForTarget();

    const root = rootRef.current;
    let scanFrame = 0;
    const scheduleScan = () => {
      if (scanFrame) {
        window.cancelAnimationFrame(scanFrame);
      }
      scanFrame = window.requestAnimationFrame(() => {
        scanFrame = 0;
        scanForTarget();
      });
    };

    const mutationObserver = root ? new MutationObserver(scheduleScan) : null;
    if (root && mutationObserver) {
      mutationObserver.observe(root, {
        attributes: true,
        childList: true,
        subtree: true,
      });
    }

    const resizeObserver =
      root && "ResizeObserver" in window
        ? new ResizeObserver(scheduleScan)
        : null;
    if (root) {
      resizeObserver?.observe(root);
    }

    const rescanTimer = window.setInterval(scheduleScan, 1200);
    window.addEventListener("resize", scheduleScan);

    return () => {
      if (scanFrame) {
        window.cancelAnimationFrame(scanFrame);
      }
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
      window.clearInterval(rescanTimer);
      window.removeEventListener("resize", scheduleScan);
    };
  }, [refreshKey, rootRef, scanForTarget]);

  useEffect(() => {
    scrollTargetRef.current = scrollTarget;

    if (!scrollTarget) {
      updateMetrics(null);
      return;
    }

    const handleScroll = () => updateMetrics(scrollTarget);
    const resizeObserver =
      "ResizeObserver" in window ? new ResizeObserver(handleScroll) : null;

    scrollTarget.addEventListener("scroll", handleScroll, { passive: true });
    resizeObserver?.observe(scrollTarget);
    updateMetrics(scrollTarget);

    return () => {
      scrollTarget.removeEventListener("scroll", handleScroll);
      resizeObserver?.disconnect();
    };
  }, [scrollTarget, updateMetrics]);

  useEffect(() => {
    if (!dragging) {
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      event.preventDefault();
      scrollToClientY(event.clientY);
    };
    const handlePointerUp = () => setDragging(false);

    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
    document.addEventListener("pointercancel", handlePointerUp);

    return () => {
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
      document.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [dragging, scrollToClientY]);

  useEffect(() => {
    return () => {
      if (metricsFrameRef.current) {
        window.cancelAnimationFrame(metricsFrameRef.current);
      }
    };
  }, []);

  function handleTrackPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) {
      return;
    }

    event.preventDefault();
    scrollToClientY(event.clientY);
  }

  function handleThumbPointerDown(event: React.PointerEvent<HTMLSpanElement>) {
    if (event.button !== 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    setDragging(true);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const target = scrollTargetRef.current;
    if (!target) {
      return;
    }

    const step = target.clientHeight * 0.12;
    const pageStep = target.clientHeight * 0.86;
    let nextTop: number | null = null;

    if (event.key === "ArrowUp") {
      nextTop = target.scrollTop - step;
    } else if (event.key === "ArrowDown") {
      nextTop = target.scrollTop + step;
    } else if (event.key === "PageUp") {
      nextTop = target.scrollTop - pageStep;
    } else if (event.key === "PageDown") {
      nextTop = target.scrollTop + pageStep;
    } else if (event.key === "Home") {
      nextTop = 0;
    } else if (event.key === "End") {
      nextTop = target.scrollHeight - target.clientHeight;
    }

    if (nextTop === null) {
      return;
    }

    event.preventDefault();
    target.scrollTo({ top: nextTop, behavior: "auto" });
    updateMetrics(target);
  }

  if (!metrics.visible) {
    return null;
  }

  return (
    <div className="scroll-ruler" data-scroll-ruler-ignore="true">
      <div
        ref={trackRef}
        aria-label="页面滚动刻度"
        aria-orientation="vertical"
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={Math.round(metrics.progress * 100)}
        className="scroll-ruler-track"
        role="scrollbar"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onPointerDown={handleTrackPointerDown}
      >
        {ticks.map((tick) => (
          <span
            key={tick.index}
            className={cn(
              "scroll-ruler-tick",
              tick.index % 5 === 0 && "scroll-ruler-tick-strong",
            )}
            style={{ top: `${tick.top}%` }}
          />
        ))}
        <span
          className={cn(
            "scroll-ruler-current",
            dragging && "scroll-ruler-current-dragging",
          )}
          style={{ top: `${metrics.progress * 100}%` }}
          onPointerDown={handleThumbPointerDown}
        />
      </div>
    </div>
  );
}
