import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { href, isLocale, SITE_URL, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { profile, type Experience } from "@/content/profile";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).meta;
  return {
    title: t.homeTitle,
    description: t.homeDescription,
    alternates: {
      canonical: href(locale, "/"),
      languages: { en: "/", id: "/id", "x-default": "/" },
    },
    openGraph: {
      type: "profile",
      title: t.homeTitle,
      description: t.homeDescription,
      url: href(locale, "/"),
      locale: locale === "en" ? "en_US" : "id_ID",
      siteName: "tulodo.tech",
    },
  };
}

function formatMonth(ym: string, locale: Locale) {
  const [y, m] = ym.split("-").map(Number);
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "id-ID", { month: "short", year: "numeric" }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
}

function period(e: Experience, locale: Locale, present: string) {
  return `${formatMonth(e.start, locale)} – ${e.end ? formatMonth(e.end, locale) : present}`;
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t border-line/70 py-16 md:py-20">
      <div className="grid gap-8 md:grid-cols-[12rem_1fr] md:gap-12">
        <h2 id={`${id}-title`} className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-muted">
          {title}
        </h2>
        <div>{children}</div>
      </div>
    </section>
  );
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale).home;
  const main = profile.experience.filter((e) => e.highlight);
  const earlier = profile.experience.filter((e) => !e.highlight);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    jobTitle: "Headmaster",
    worksFor: { "@type": "Organization", name: "Sekolah Developer Indonesia" },
    alumniOf: { "@type": "CollegeOrUniversity", name: profile.education.school },
    address: { "@type": "PostalAddress", addressLocality: "Bogor", addressCountry: "ID" },
    email: `mailto:${profile.email}`,
    url: SITE_URL,
    sameAs: [profile.linkedin],
  };

  return (
    <>
      <Header locale={locale} path="/" home />
      <main id="main" className="mx-auto max-w-5xl px-5">
        <section className="pb-20 pt-20 md:pb-28 md:pt-32">
          <p className="font-mono text-sm text-accent">{t.greeting}</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-balance md:text-6xl">{profile.name}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted text-pretty md:text-xl">
            {profile.headline[locale]}
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <a href={`mailto:${profile.email}`} className="btn btn-primary">
              {t.emailMe}
            </a>
            <a href={profile.linkedin} target="_blank" rel="noopener noreferrer" className="btn">
              {t.viewLinkedIn}
            </a>
          </div>
        </section>

        <Section id="about" title={t.aboutTitle}>
          <blockquote className="border-l-2 border-accent pl-5 text-xl leading-relaxed text-pretty">
            “{profile.quote[locale]}”
          </blockquote>
          <p className="mt-8 max-w-2xl leading-relaxed text-muted text-pretty">{profile.about[locale]}</p>
        </Section>

        <Section id="experience" title={t.experienceTitle}>
          <ol className="space-y-10">
            {main.map((e) => (
              <li key={`${e.org}-${e.start}`} className="grid gap-1 md:grid-cols-[1fr_auto] md:gap-x-6">
                <div>
                  <h3 className="font-medium">
                    {e.role[locale]} <span className="text-muted">· {e.org}</span>
                  </h3>
                  {e.location && <p className="mt-0.5 text-sm text-muted">{e.location[locale]}</p>}
                </div>
                <p className="tabular font-mono text-xs text-muted md:row-start-1 md:col-start-2 md:pt-1">
                  {period(e, locale, t.present)}
                </p>
                {e.summary && (
                  <p className="mt-2 max-w-2xl leading-relaxed text-muted text-pretty md:col-span-2">
                    {e.summary[locale]}
                  </p>
                )}
                {e.bullets && (
                  <ul className="mt-2 max-w-2xl list-disc space-y-1 pl-5 leading-relaxed text-muted marker:text-line md:col-span-2">
                    {e.bullets[locale].map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
          <h3 className="mt-14 font-mono text-xs uppercase tracking-[0.18em] text-muted">{t.earlierRoles}</h3>
          <ul className="mt-4 divide-y divide-line/70 border-y border-line/70">
            {earlier.map((e) => (
              <li key={`${e.org}-${e.start}`} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3 text-sm">
                <span>
                  {e.role[locale]} <span className="text-muted">· {e.org}</span>
                </span>
                <span className="tabular font-mono text-xs text-muted">{period(e, locale, t.present)}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="skills" title={t.skillsTitle}>
          <ul className="flex flex-wrap gap-2">
            {profile.skills.map((s) => (
              <li key={s} className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm">
                {s}
              </li>
            ))}
          </ul>
          <h3 className="mt-12 font-mono text-xs uppercase tracking-[0.18em] text-muted">{t.languagesTitle}</h3>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {profile.languages.map((l) => (
              <li key={l.name.en} className="rounded-lg border border-line bg-surface px-4 py-3">
                <p className="font-medium">{l.name[locale]}</p>
                <p className="text-sm text-muted">{l.level[locale]}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="certifications" title={t.certificationsTitle}>
          <ul className="grid gap-3 sm:grid-cols-2">
            {profile.certifications.map((c) => (
              <li key={c} className="rounded-lg border border-line bg-surface px-4 py-3 text-sm leading-snug">
                {c}
              </li>
            ))}
          </ul>
        </Section>

        <Section id="education" title={t.educationTitle}>
          <p className="font-medium">{profile.education.school}</p>
          <p className="mt-1 text-muted">{profile.education.degree[locale]}</p>
          <p className="tabular mt-1 font-mono text-xs text-muted">{profile.education.years}</p>
        </Section>

        <Section id="contact" title={t.contactTitle}>
          <p className="text-muted">{t.contactLead}</p>
          <a
            href={`mailto:${profile.email}`}
            className="mt-4 inline-block text-2xl font-medium tracking-tight underline decoration-line underline-offset-8 transition-colors hover:decoration-accent md:text-3xl"
          >
            {profile.email}
          </a>
          <dl className="mt-8 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">LinkedIn</dt>
              <dd>
                <a href={profile.linkedin} target="_blank" rel="noopener noreferrer" className="hover:text-accent">
                  linkedin.com/in/cakapbagus
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-muted">{locale === "en" ? "Location" : "Lokasi"}</dt>
              <dd>{profile.location[locale]}</dd>
            </div>
          </dl>
        </Section>
      </main>
      <footer className="mx-auto max-w-5xl border-t border-line/70 px-5 py-8 font-mono text-xs text-muted">
        © {new Date().getFullYear()} {profile.name}
      </footer>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </>
  );
}
