import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { ProjectGrid } from "@/components/ProjectGrid";
import { hasPrivateAccess } from "@/lib/session";
import { listProjects } from "@/lib/cloudinary";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: getDictionary(locale).meta.projectsTitle,
    robots: { index: false, follow: false },
    alternates: { languages: { en: "/projects", id: "/id/projects" } },
  };
}

export default async function ProjectsPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale).proj;
  const [projects, unlocked] = await Promise.all([listProjects(), hasPrivateAccess()]);
  // Only display fields reach the client: no public IDs or URLs.
  const cards = projects.map(({ id, title, date, status, visibility, versions }) => ({
    id,
    title,
    date,
    status,
    visibility,
    versions: versions.map(({ rev, format, createdAt }) => ({ rev, format, createdAt })),
  }));

  return (
    <>
      <Header locale={locale} path="/projects" />
      <main id="main" className="mx-auto max-w-5xl px-5 py-12 md:py-16">
        <h1 className="text-3xl font-semibold tracking-tight">{t.title}</h1>
        <p className="mt-2 max-w-2xl text-muted">{t.lead}</p>
        <ProjectGrid cards={cards} locale={locale} unlocked={unlocked} t={t} />
      </main>
    </>
  );
}
