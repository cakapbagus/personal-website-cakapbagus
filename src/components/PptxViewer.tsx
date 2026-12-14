"use client";

import { useEffect, useRef, useState } from "react";

/** Renders a PPTX in the page. The file comes from our own `/p/[id]` route, never from Cloudinary directly. */
export function PptxViewer({ src, title, loading, failed }: { src: string; title: string; loading: string; failed: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let cancelled = false;
    let previewer: { destroy?: () => void } | null = null;
    setState("loading");

    (async () => {
      try {
        const [{ init }, res] = await Promise.all([import("pptx-preview"), fetch(src)]);
        if (!res.ok) throw new Error(String(res.status));
        const buf = await res.arrayBuffer();
        if (cancelled) return;
        el.replaceChildren();
        const width = Math.max(320, Math.min(el.clientWidth, 1280));
        previewer = init(el, { width, height: Math.round((width * 9) / 16), mode: "list" });
        await (previewer as unknown as { preview: (b: ArrayBuffer) => Promise<unknown> }).preview(buf);
        if (!cancelled) setState("ready");
      } catch (e) {
        console.error("[PptxViewer]", e);
        if (!cancelled) setState("error");
      }
    })();

    return () => {
      cancelled = true;
      previewer?.destroy?.();
      el.replaceChildren();
    };
  }, [src]);

  return (
    <div className="relative flex-1 overflow-auto bg-surface">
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
  );
}
