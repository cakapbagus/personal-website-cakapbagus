"use client";

import { useRef, useState } from "react";
import { fmt, type Dictionary } from "@/i18n/dictionaries";

const LEN = 6;
const clean = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Six single-character boxes with paste support. Calls onComplete when all six are filled. */
export function CodeBoxes({
  t,
  disabled,
  invalid,
  describedBy,
  onComplete,
}: {
  t: Dictionary["proj"];
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  onComplete: (code: string, reset: () => void) => void;
}) {
  const [chars, setChars] = useState<string[]>(Array(LEN).fill(""));
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const reset = () => {
    setChars(Array(LEN).fill(""));
    requestAnimationFrame(() => inputs.current[0]?.focus());
  };

  function fill(start: number, value: string) {
    const v = clean(value);
    if (!v) return;
    const next = [...chars];
    let i = start;
    for (const ch of v) {
      if (i >= LEN) break;
      next[i++] = ch;
    }
    setChars(next);
    inputs.current[Math.min(i, LEN - 1)]?.focus();
    if (next.every(Boolean)) onComplete(next.join(""), reset);
  }

  return (
    <fieldset>
      <legend className="mb-3 text-sm text-muted">{t.codeLabel}</legend>
      <div className="flex justify-between gap-2">
        {chars.map((c, i) => (
          <input
            key={i}
            ref={(el) => {
              inputs.current[i] = el;
            }}
            value={c}
            onChange={(e) => {
              const v = clean(e.target.value);
              if (!v) {
                const next = [...chars];
                next[i] = "";
                setChars(next);
                return;
              }
              fill(i, v.length > 1 ? v.slice(c ? 1 : 0) : v);
            }}
            onPaste={(e) => {
              e.preventDefault();
              fill(i, e.clipboardData.getData("text"));
            }}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !chars[i] && i > 0) {
                e.preventDefault();
                const next = [...chars];
                next[i - 1] = "";
                setChars(next);
                inputs.current[i - 1]?.focus();
              } else if (e.key === "ArrowLeft" && i > 0) inputs.current[i - 1]?.focus();
              else if (e.key === "ArrowRight" && i < LEN - 1) inputs.current[i + 1]?.focus();
            }}
            onFocus={(e) => e.target.select()}
            inputMode="text"
            autoCapitalize="characters"
            autoCorrect="off"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            spellCheck={false}
            maxLength={2}
            autoFocus={i === 0}
            disabled={disabled}
            aria-label={fmt(t.digit, { n: i + 1 })}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className="tabular h-14 w-12 rounded-lg border border-line bg-bg text-center font-mono text-xl uppercase transition-colors focus:border-accent focus:outline-none"
          />
        ))}
      </div>
    </fieldset>
  );
}
