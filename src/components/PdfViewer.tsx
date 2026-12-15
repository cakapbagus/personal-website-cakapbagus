"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { PresentButton, PresentShell, usePresenting, type Direction, type PresentLabels } from "./PresentShell";

const STAGE_WIDTH = 1280;
const MAX_CANVAS_PX = 3840;

/** PDF in the browser's own viewer, plus a slide show built on pdf.js. */
export function PdfViewer({
  src,
  title,
  fallback,
  failed,
  labels,
}: {
  src: string;
  title: string;
  fallback: string;
  failed: string;
  labels: PresentLabels;
}) {
  const { presenting, start, stop } = usePresenting();
  // The file is only downloaded a second time (for pdf.js) once someone presents.
  const [wanted, setWanted] = useState(false);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface">
      <PresentButton
        label={labels.present}
        onClick={() => {
          setWanted(true);
          start();
        }}
      />
      {/* Text placed inside <iframe> is parsed as raw text, so React's escaped apostrophe mismatches on hydration.
          The fallback is a link instead. */}
      <iframe src={src} title={title} className="w-full flex-1 border-0 bg-surface" />
      <a href={src} target="_blank" rel="noopener" className="sr-only">
        {fallback}
      </a>
      {presenting && wanted && <PdfStage src={src} title={title} failed={failed} labels={labels} onExit={stop} />}
    </div>
  );
}

function PdfStage({
  src,
  title,
  failed: failedText,
  labels,
  onExit,
}: {
  src: string;
  title: string;
  failed: string;
  labels: PresentLabels;
  onExit: () => void;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const doc = useRef<PDFDocumentProxy | null>(null);
  const task = useRef<RenderTask | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [count, setCount] = useState(0);
  const [index, setIndex] = useState(0);
  const [height, setHeight] = useState(Math.round((STAGE_WIDTH * 9) / 16));

  useEffect(() => {
    let cancelled = false;
    let pdf: PDFDocumentProxy | null = null;
    let loading: PDFDocumentLoadingTask | null = null;
    (async () => {
      try {
        const [pdfjs, res] = await Promise.all([import("pdfjs-dist"), fetch(src)]);
        if (!res.ok) throw new Error(String(res.status));
        const data = new Uint8Array(await res.arrayBuffer());
        if (cancelled) return;
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        loading = pdfjs.getDocument({ data });
        pdf = await loading.promise;
        if (cancelled) return void loading.destroy();
        const first = (await pdf.getPage(1)).getViewport({ scale: 1 });
        doc.current = pdf;
        setHeight(Math.round((STAGE_WIDTH * first.height) / first.width));
        setCount(pdf.numPages);
        setReady(true);
      } catch (e) {
        console.error("[PdfViewer:present]", e);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      task.current?.cancel();
      doc.current = null;
      // Ends the worker too, so nothing keeps running after the show closes.
      void loading?.destroy();
    };
  }, [src]);

  // Draw the current page. A newer page cancels one still rendering.
  useEffect(() => {
    const pdf = doc.current;
    const el = mount.current;
    if (!ready || !pdf || !el) return;
    let stale = false;
    (async () => {
      try {
        const page = await pdf.getPage(index + 1);
        if (stale) return;
        const base = page.getViewport({ scale: 1 });
        // Fit the page into the stage box, then render at the pixel size actually shown on screen.
        const fit = Math.min(STAGE_WIDTH / base.width, height / base.height);
        const shown = Math.min(window.innerWidth / STAGE_WIDTH, window.innerHeight / height);
        const dpr = window.devicePixelRatio || 1;
        const pixels = Math.min(base.width * fit * Math.max(shown, 1) * dpr, MAX_CANVAS_PX);
        const viewport = page.getViewport({ scale: pixels / base.width });

        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.round(base.width * fit)}px`;
        canvas.style.height = `${Math.round(base.height * fit)}px`;
        canvas.style.background = "#fff";
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        task.current?.cancel();
        const render = page.render({ canvas, canvasContext: ctx, viewport });
        task.current = render;
        await render.promise;
        if (stale) return;
        el.replaceChildren(canvas);
      } catch (e) {
        // A cancelled render rejects; that is expected when paging quickly.
        if ((e as { name?: string }).name !== "RenderingCancelledException") console.error("[PdfViewer:render]", e);
      }
    })();
    return () => {
      stale = true;
    };
  }, [ready, index, height]);

  const onNav = useCallback(
    (dir: Direction) => {
      setIndex((i) => {
        if (dir === "first") return 0;
        if (dir === "last") return Math.max(0, count - 1);
        return Math.min(Math.max(i + dir, 0), Math.max(0, count - 1));
      });
    },
    [count],
  );

  return (
    <>
      <PresentShell
        title={title}
        labels={labels}
        width={STAGE_WIDTH}
        height={height}
        mountRef={mount}
        count={count}
        index={index}
        onNav={onNav}
        onExit={onExit}
      />
      {failed && (
        <p role="alert" className="fixed inset-x-0 top-10 z-50 text-center text-sm text-danger">
          {failedText}
        </p>
      )}
    </>
  );
}
