import { hasPrivateAccess } from "@/lib/session";
import { deliveryUrl, findProject } from "@/lib/cloudinary";
import { MIME } from "@/lib/projects-core";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };
const notFound = () => new Response("Not found", { status: 404, headers: NO_STORE });

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = (await findProject(id)) ?? (await findProject(id, true));
  if (!project) return notFound();
  // Without access, a private project looks the same as a missing one (all versions included).
  if (project.visibility === "private" && !(await hasPrivateAccess())) return notFound();

  const revParam = new URL(req.url).searchParams.get("rev");
  const version = revParam ? project.versions.find((v) => v.rev === Number(revParam)) : project.versions[0];
  if (!version) return notFound();

  const upstream = await fetch(deliveryUrl(version), { cache: "no-store" });
  if (!upstream.ok || !upstream.body) {
    console.error(`[p] Cloudinary returned ${upstream.status} for ${version.publicId}`);
    return new Response("Project file unavailable", { status: 502, headers: NO_STORE });
  }

  const base = (version.publicId.split("/").pop() ?? "project").replace(/\.pptx$/i, "");
  const headers = new Headers({
    ...NO_STORE,
    "Content-Type": MIME[version.format],
    "Content-Disposition": `inline; filename="${base}.${version.format}"`,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "frame-ancestors 'self'",
  });
  const length = upstream.headers.get("content-length");
  if (length) headers.set("Content-Length", length);
  return new Response(upstream.body, { status: 200, headers });
}
