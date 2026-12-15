"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export type PresentLabels = { present: string; exit: string; prev: string; next: string };
export type Direction = 1 | -1 | "first" | "last";

/** Presenting state plus fullscreen handling. Esc or leaving fullscreen by any route ends the show. */
export function usePresenting() {
  const [presenting, setPresenting] = useState(false);

  const start = useCallback(() => {
    // Keep Space/Enter from re-activating the button that opened the show.
    (document.activeElement as HTMLElement | null)?.blur();
    setPresenting(true);
    // The whole page goes fullscreen and the fixed stage covers it. Where that is refused (iOS), the overlay alone is used.
    document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);

  const stop = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    setPresenting(false);
  }, []);

  useEffect(() => {
    if (!presenting) return;
    const onFs = () => {
      if (!document.fullscreenElement) setPresenting(false);
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, [presenting]);

  return { presenting, start, stop };
}

export function PresentButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <div className="flex shrink-0 justify-end border-b border-line px-4 py-2">
      <button type="button" onClick={onClick} className="btn btn-primary h-8 px-3 text-xs">
        <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
          <path d="M6 4l10 6-10 6z" fill="currentColor" />
        </svg>
        {label}
      </button>
    </div>
  );
}

/**
 * Full-window black stage with keyboard and on-screen navigation. The caller draws the current
 * slide into `mountRef`, a `width` x `height` box that is scaled to fit the window.
 */
export function PresentShell({
  title,
  labels,
  width,
  height,
  mountRef,
  count,
  index,
  onNav,
  onExit,
}: {
  title: string;
  labels: PresentLabels;
  width: number;
  height: number;
  mountRef: RefObject<HTMLDivElement | null>;
  count: number;
  index: number;
  onNav: (dir: Direction) => void;
  onExit: () => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => setScale(Math.min(el.clientWidth / width, el.clientHeight / height));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onExit();
      // Let a focused video/audio keep Space and the arrow keys for its own seeking and play/pause.
      if (e.target instanceof HTMLMediaElement) return;
      switch (e.key) {
        case "ArrowRight":
        case "ArrowDown":
        case "PageDown":
        case " ":
        case "Enter":
          e.preventDefault();
          return onNav(1);
        case "ArrowLeft":
        case "ArrowUp":
        case "PageUp":
        case "Backspace":
          e.preventDefault();
          return onNav(-1);
        case "Home":
          e.preventDefault();
          return onNav("first");
        case "End":
          e.preventDefault();
          return onNav("last");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onNav, onExit]);

  const nav = "grid size-9 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/15 hover:text-white";

  return (
    <div
      ref={stage}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="group fixed inset-0 z-50 overflow-hidden bg-black [&_.pptx-preview-wrapper-next]:hidden [&_.pptx-preview-wrapper-pagination]:hidden"
    >
      <div
        ref={mountRef}
        className="absolute left-1/2 top-1/2"
        style={{ width, height, transform: `translate(-50%, -50%) scale(${scale})` }}
      />
      <div className="absolute inset-x-0 bottom-3 flex justify-center opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        <div className="flex items-center gap-1 rounded-full bg-black/70 px-2 py-1 text-xs text-white backdrop-blur">
          <button type="button" aria-label={labels.prev} onClick={() => onNav(-1)} className={nav}>
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <path d="M12 4l-6 6 6 6" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <span className="tabular min-w-12 text-center font-mono">
            {count ? index + 1 : "–"} / {count || "–"}
          </span>
          <button type="button" aria-label={labels.next} onClick={() => onNav(1)} className={nav}>
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <path d="M8 4l6 6-6 6" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button type="button" onClick={onExit} className="ml-1 rounded-full px-3 py-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white">
            {labels.exit}
          </button>
        </div>
      </div>
    </div>
  );
}
