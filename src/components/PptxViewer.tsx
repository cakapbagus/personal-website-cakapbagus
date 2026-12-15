"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Labels = { present: string; exit: string; prev: string; next: string };

/** The parts of pptx-preview's previewer that we use (its typings omit most of them). */
type Previewer = {
  preview: (b: ArrayBuffer) => Promise<unknown>;
  renderNextSlide: () => void;
  renderPreSlide: () => void;
  renderSingleSlide: (i: number) => void;
  slideCount: number;
  currentIndex: number;
  pptx: { width: number; height: number; medias: Record<string, string> };
  destroy?: () => void;
};

const SLIDE_WIDTH = 1280;

/**
 * pptx-preview builds bare <video>/<audio> elements. Make them usable:
 * - Tailwind preflight's `video { max-width: 100% }` collapses them to 0px (their wrapper has no width).
 * - Transparent shapes from the deck are drawn after the video and swallow every click, so lift the holder.
 */
function fixMedia(root: ParentNode) {
  root.querySelectorAll<HTMLMediaElement>("video, audio").forEach((media) => {
    if (media.dataset.fixed) return;
    media.dataset.fixed = "1";
    media.setAttribute("controls", "controls");
    media.setAttribute("playsinline", "");
    media.setAttribute("webkit-playsinline", "");
    media.style.maxWidth = "none";
    if (media instanceof HTMLVideoElement) {
      media.preload = "metadata";
      if (media.width) media.style.width = `${media.width}px`;
      if (media.height) media.style.height = `${media.height}px`;
    }
    if (media.parentElement) media.parentElement.style.zIndex = "5";
  });
}

/** The library creates object URLs for embedded media and never revokes them. */
function revokeMedia(p: Previewer | null) {
  for (const url of Object.values(p?.pptx?.medias ?? {})) {
    if (url.startsWith("blob:")) URL.revokeObjectURL(url);
  }
}

/** Renders a PPTX in the page. The file comes from our own `/p/[id]` route, never from Cloudinary directly. */
export function PptxViewer({
  src,
  title,
  loading,
  failed,
  labels,
}: {
  src: string;
  title: string;
  loading: string;
  failed: string;
  labels: Labels;
}) {
  const host = useRef<HTMLDivElement>(null);
  const bufRef = useRef<ArrayBuffer | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [ratio, setRatio] = useState(16 / 9);
  const [presenting, setPresenting] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let cancelled = false;
    let previewer: Previewer | null = null;
    setState("loading");

    (async () => {
      try {
        const [{ init }, res] = await Promise.all([import("pptx-preview"), fetch(src)]);
        if (!res.ok) throw new Error(String(res.status));
        const buf = await res.arrayBuffer();
        if (cancelled) return;
        bufRef.current = buf;
        el.replaceChildren();
        const width = Math.max(320, Math.min(el.clientWidth, 1280));
        previewer = init(el, { width, height: Math.round((width * 9) / 16), mode: "list" }) as unknown as Previewer;
        await previewer.preview(buf);
        fixMedia(el);
        setRatio(previewer.pptx.width / previewer.pptx.height);
        if (!cancelled) setState("ready");
      } catch (e) {
        console.error("[PptxViewer]", e);
        if (!cancelled) setState("error");
      }
    })();

    return () => {
      cancelled = true;
      previewer?.destroy?.();
      revokeMedia(previewer);
      el.replaceChildren();
      bufRef.current = null;
    };
  }, [src]);

  const start = useCallback(() => {
    // Keep Space/Enter from re-activating the button that opened the show.
    (document.activeElement as HTMLElement | null)?.blur();
    setPresenting(true);
    // Whole page goes fullscreen and the fixed stage covers it. Where that is refused (iOS), the overlay alone is used.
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

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface">
      {state === "ready" && (
        <div className="flex shrink-0 justify-end border-b border-line px-4 py-2">
          <button type="button" onClick={start} className="btn btn-primary h-8 px-3 text-xs">
            <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
              <path d="M6 4l10 6-10 6z" fill="currentColor" />
            </svg>
            {labels.present}
          </button>
        </div>
      )}
      <div className="relative flex-1 overflow-auto">
        {state === "loading" && (
          <p role="status" className="absolute inset-x-0 top-10 text-center text-sm text-muted">
            {loading}
          </p>
        )}
        {state === "error" && (
          <p role="alert" className="absolute inset-x-0 top-10 text-center text-sm text-danger">
            {failed}
          </p>
        )}
        <div ref={host} aria-label={title} className="mx-auto w-full max-w-5xl p-4" />
      </div>
      {presenting && bufRef.current && <Stage buf={bufRef.current} ratio={ratio} title={title} labels={labels} onExit={stop} />}
    </div>
  );
}

/** Full-window slide show: one slide at a time, scaled to fit, driven by keyboard or buttons. */
function Stage({
  buf,
  ratio,
  title,
  labels,
  onExit,
}: {
  buf: ArrayBuffer;
  ratio: number;
  title: string;
  labels: Labels;
  onExit: () => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const pv = useRef<Previewer | null>(null);
  const [scale, setScale] = useState(1);
  const [index, setIndex] = useState(0);
  const [count, setCount] = useState(0);
  const height = Math.round(SLIDE_WIDTH / ratio);

  const go = useCallback((dir: 1 | -1 | "first" | "last") => {
    const p = pv.current;
    if (!p) return;
    if (dir === 1) p.renderNextSlide();
    else if (dir === -1) p.renderPreSlide();
    else p.renderSingleSlide(dir === "first" ? 0 : p.slideCount - 1);
    setIndex(p.currentIndex);
  }, []);

  useEffect(() => {
    const el = mount.current;
    if (!el) return;
    let cancelled = false;
    let observer: MutationObserver | null = null;
    let previewer: Previewer | null = null;

    (async () => {
      try {
        const { init } = await import("pptx-preview");
        if (cancelled) return;
        el.replaceChildren();
        previewer = init(el, { width: SLIDE_WIDTH, height, mode: "slide" }) as unknown as Previewer;
        // Slides are rendered one at a time, so media is fixed as each slide appears.
        observer = new MutationObserver(() => fixMedia(el));
        observer.observe(el, { childList: true, subtree: true });
        await previewer.preview(buf);
        if (cancelled) return;
        fixMedia(el);
        pv.current = previewer;
        setCount(previewer.slideCount);
        setIndex(previewer.currentIndex);
      } catch (e) {
        console.error("[PptxViewer:present]", e);
      }
    })();

    return () => {
      cancelled = true;
      observer?.disconnect();
      previewer?.destroy?.();
      revokeMedia(previewer);
      pv.current = null;
      el.replaceChildren();
    };
  }, [buf, height]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => setScale(Math.min(el.clientWidth / SLIDE_WIDTH, el.clientHeight / height));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [height]);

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
          return go(1);
        case "ArrowLeft":
        case "ArrowUp":
        case "PageUp":
        case "Backspace":
          e.preventDefault();
          return go(-1);
        case "Home":
          e.preventDefault();
          return go("first");
        case "End":
          e.preventDefault();
          return go("last");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, onExit]);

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
        ref={mount}
        className="absolute left-1/2 top-1/2"
        style={{ width: SLIDE_WIDTH, height, transform: `translate(-50%, -50%) scale(${scale})` }}
      />
      <div className="absolute inset-x-0 bottom-3 flex justify-center opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        <div className="flex items-center gap-1 rounded-full bg-black/70 px-2 py-1 text-xs text-white backdrop-blur">
          <button type="button" aria-label={labels.prev} onClick={() => go(-1)} className={nav}>
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <path d="M12 4l-6 6 6 6" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <span className="tabular min-w-12 text-center font-mono">
            {count ? index + 1 : "–"} / {count || "–"}
          </span>
          <button type="button" aria-label={labels.next} onClick={() => go(1)} className={nav}>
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
