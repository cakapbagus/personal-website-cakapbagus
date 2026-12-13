import Link from "next/link";
import { href, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export function Header({ locale, path, home = false }: { locale: Locale; path: string; home?: boolean }) {
  const t = getDictionary(locale).nav;
  const other: Locale = locale === "en" ? "id" : "en";
  const anchor = (id: string) => (home ? `#${id}` : `${href(locale, "/")}#${id}`);

  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/80 backdrop-blur-md">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:rounded focus:bg-surface focus:px-3 focus:py-2"
      >
        {t.skip}
      </a>
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5">
        <Link href={href(locale, "/")} className="font-mono text-sm font-medium tracking-tight">
          tulodo<span className="text-accent">.tech</span>
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-1 text-sm">
          <div className="hidden items-center gap-1 md:flex">
            {(["about", "experience", "skills", "contact"] as const).map((k) => (
              <a key={k} href={anchor(k)} className="rounded-md px-3 py-2 text-muted transition-colors hover:text-fg">
                {t[k]}
              </a>
            ))}
          </div>
          <Link
            href={href(locale, "/projects")}
            className="rounded-md px-3 py-2 text-muted transition-colors hover:text-fg"
          >
            {t.projects}
          </Link>
          <Link
            href={href(other, path)}
            hrefLang={other}
            aria-label={`${t.language}: ${other === "en" ? "English" : "Bahasa Indonesia"}`}
            className="ml-1 rounded-md border border-line px-2.5 py-1.5 font-mono text-xs uppercase text-muted transition-colors hover:border-muted hover:text-fg"
          >
            {other}
          </Link>
        </nav>
      </div>
    </header>
  );
}
