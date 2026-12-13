import { redirect } from "next/navigation";

// Old URL kept working after the rename to /projects.
export default async function LegacyPresentation({ params }: { params: Promise<{ locale: string; rest?: string[] }> }) {
  const { locale, rest } = await params;
  const tail = rest?.length ? `/${rest.map(encodeURIComponent).join("/")}` : "";
  redirect(`${locale === "id" ? "/id" : ""}/projects${tail}`);
}
