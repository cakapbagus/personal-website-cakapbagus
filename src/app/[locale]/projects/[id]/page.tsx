import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { hasPrivateAccess } from "@/lib/session";
import { findProject } from "@/lib/cloudinary";
import { href, isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { PptxViewer } from "@/components/PptxViewer";
import { PdfViewer } from "@/components/PdfViewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

type Props = { params: Promise<{ locale: string; id: string }>; searchParams: Promise<{ rev?: string }> };

export default async function ProjectViewer({ params, searchParams }: Props) {
  const { locale, id } = await params;
  const { rev } = await searchParams;
  if (!isLocale(locale)) notFound();

  const p = (await findProject(id)) ?? (await findProject(id, true));
  if (!p) redirect(href(locale, "/projects"));
  if (p.visibility === "private" && !(await hasPrivateAccess())) redirect(href(locale, "/projects"));

  const t = getDictionary(locale).proj;
  const title = p.title[locale];
  const shown = p.versions.find((v) => String(v.rev) === rev) ?? p.versions[0];
  const src = `/p/${p.id}?rev=${shown.rev}`;
  const viewPath = href(locale, `/projects/${p.id}`);
  const dateFmt = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "id-ID", { dateStyle: "medium", timeZone: "UTC" });

  return (
    <div className="flex h-dvh flex-col">
      <title>{`${title} · tulodo.tech`}</title>
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-4">
        <Link
          href={href(locale, "/projects")}
          aria-label={t.back}
          className="-ml-1 rounded-md p-1.5 text-muted transition-colors hover:text-fg"
        >
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
            <path d="M12 4l-6 6 6 6" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-sm font-medium">{title}</h1>
        <span className="hidden rounded-full border border-line px-2.5 py-0.5 font-mono text-xs text-muted sm:inline">
          {t.status[p.status]}
        </span>
        <a href={src} target="_blank" rel="noopener" className="btn h-8 px-3 text-xs">
          {shown.format === "pptx" ? t.download : t.openFull}
        </a>
      </header>
      {p.versions.length > 1 && (
        <nav aria-label={t.versions} className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-line px-4 py-2 text-xs">
          <span className="text-muted">{t.versions}</span>
          {p.versions.map((v, i) => (
            <Link
              key={v.rev}
              href={`${viewPath}?rev=${v.rev}`}
              aria-current={v.rev === shown.rev ? "page" : undefined}
              className={`tabular whitespace-nowrap rounded-full border px-2.5 py-0.5 ${
                v.rev === shown.rev ? "border-accent text-fg" : "border-line text-muted hover:text-fg"
              }`}
            >
              v{v.rev} · {v.format.toUpperCase()} · {dateFmt.format(new Date(v.createdAt))}
              {i === 0 ? ` · ${t.current}` : ""}
            </Link>
          ))}
        </nav>
      )}
      {shown.format === "pptx" ? (
        <PptxViewer
          src={src}
          title={title}
          loading={t.pptxLoading}
          failed={t.pptxFailed}
          labels={{ present: t.present, exit: t.exitPresent, prev: t.prevSlide, next: t.nextSlide }}
        />
      ) : (
        <PdfViewer
          src={src}
          title={title}
          fallback={t.pdfFallback}
          failed={t.pdfPresentFailed}
          labels={{ present: t.present, exit: t.exitPresent, prev: t.prevSlide, next: t.nextSlide }}
        />
      )}
    </div>
  );
}
