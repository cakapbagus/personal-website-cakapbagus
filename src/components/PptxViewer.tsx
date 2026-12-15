"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PresentButton, PresentShell, usePresenting, type Direction, type PresentLabels } from "./PresentShell";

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
  labels: PresentLabels;
}) {
  const host = useRef<HTMLDivElement>(null);
  const bufRef = useRef<ArrayBuffer | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [ratio, setRatio] = useState(16 / 9);
  const { presenting, start, stop } = usePresenting();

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

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface">
      {state === "ready" && <PresentButton label={labels.present} onClick={start} />}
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
      {presenting && bufRef.current && <PptxStage buf={bufRef.current} ratio={ratio} title={title} labels={labels} onExit={stop} />}
    </div>
  );
}

/** Full-window slide show: one slide at a time, driven by pptx-preview's "slide" mode. */
function PptxStage({
  buf,
  ratio,
  title,
  labels,
  onExit,
}: {
  buf: ArrayBuffer;
  ratio: number;
  title: string;
  labels: PresentLabels;
  onExit: () => void;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const pv = useRef<Previewer | null>(null);
  const [index, setIndex] = useState(0);
  const [count, setCount] = useState(0);
  const height = Math.round(SLIDE_WIDTH / ratio);

  const go = useCallback((dir: Direction) => {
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

  return (
    <PresentShell
      title={title}
      labels={labels}
      width={SLIDE_WIDTH}
      height={height}
      mountRef={mount}
      count={count}
      index={index}
      onNav={go}
      onExit={onExit}
    />
  );
}