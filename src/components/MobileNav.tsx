"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";

type Item = { key: string; label: string; href: string };

export function MobileNav({
  items,
  other,
  otherHref,
  languageLabel,
  menuLabel,
}: {
  items: Item[];
  other: Locale;
  otherHref: string;
  languageLabel: string;
  menuLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // Close when the route changes.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };

    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    panelRef.current?.querySelector<HTMLElement>("a")?.focus();

    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-nav"
        aria-label={menuLabel}
        onClick={() => setOpen((v) => !v)}
        className="-mr-2 inline-flex h-10 w-10 items-center justify-center rounded-md text-muted transition-colors hover:text-fg"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        >
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>

      {open && (
        <div
          ref={panelRef}
          id="mobile-nav"
          className="nav-panel absolute inset-x-0 top-full border-b border-line bg-bg shadow-lg shadow-black/30"
        >
          <nav aria-label="Mobile" className="mx-auto max-w-5xl px-5 py-3">
            <ul className="flex flex-col">
              {items.map((item) => (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="block rounded-md px-3 py-2.5 text-sm text-muted transition-colors hover:bg-surface hover:text-fg"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-2 border-t border-line/70 pt-2">
              <Link
                href={otherHref}
                hrefLang={other}
                onClick={() => setOpen(false)}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md px-3 py-2.5 text-sm text-muted transition-colors hover:bg-surface hover:text-fg"
              >
                <span>{languageLabel}</span>
                <span className="font-mono text-xs uppercase tracking-wide">
                  {other === "en" ? "English" : "Bahasa Indonesia"}
                </span>
              </Link>
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
