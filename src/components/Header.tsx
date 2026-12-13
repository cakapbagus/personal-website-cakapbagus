import Link from "next/link";
import { href, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { MobileNav } from "./MobileNav";

export function Header({ locale, path, home = false }: { locale: Locale; path: string; home?: boolean }) {
  const t = getDictionary(locale).nav;
  const other: Locale = locale === "en" ? "id" : "en";
  const anchor = (id: string) => (home ? `#${id}` : `${href(locale, "/")}#${id}`);
  const sections = (["about", "experience", "skills", "contact"] as const).map((k) => ({
    key: k,
    label: t[k],
    href: anchor(k),
  }));
  const mobileItems = [...sections, { key: "projects", label: t.projects, href: href(locale, "/projects") }];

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
            {sections.map((item) => (
              <a
                key={item.key}
                href={item.href}
                className="rounded-md px-3 py-2 text-muted transition-colors hover:text-fg"
              >
                {item.label}
              </a>
            ))}
          </div>
          <Link
            href={href(locale, "/projects")}
            className="hidden rounded-md px-3 py-2 text-muted transition-colors hover:text-fg md:inline-block"
          >
            {t.projects}
          </Link>
          <Link
            href={href(other, path)}
            hrefLang={other}
            aria-label={`${t.language}: ${other === "en" ? "English" : "Bahasa Indonesia"}`}
            className="ml-1 hidden rounded-md border border-line px-2.5 py-1.5 font-mono text-xs uppercase text-muted transition-colors hover:border-muted hover:text-fg md:inline-block"
          >
            {other}
          </Link>
          <MobileNav
            items={mobileItems}
            other={other}
            otherHref={href(other, path)}
            languageLabel={t.language}
            menuLabel={t.menu}
          />
        </nav>
      </div>
    </header>
  );
}
