import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { hasPrivateAccess } from "@/lib/session";
import { findProject } from "@/lib/cloudinary";
import { href, isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

type Props = { params: Promise<{ locale: string; id: string }> };

export default async function ProjectViewer({ params }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();

  const p = (await findProject(id)) ?? (await findProject(id, true));
  if (!p) redirect(href(locale, "/projects"));
  if (p.visibility === "private" && !(await hasPrivateAccess())) redirect(href(locale, "/projects"));

  const t = getDictionary(locale).proj;
  const title = p.title[locale];
  const src = `/p/${p.id}`;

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
          {t.openFull}
        </a>
      </header>
      <iframe src={src} title={title} className="w-full flex-1 border-0 bg-surface">
        {t.pdfFallback}
      </iframe>
    </div>
  );
}
