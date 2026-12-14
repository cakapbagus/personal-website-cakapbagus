import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { unstable_cache } from "next/cache";
import { randomUUID } from "node:crypto";
import { env } from "./env";
import {
  buildContext,
  partitionResources,
  type CloudResource,
  type Format,
  type Project,
  type ProjectMeta,
  type Version,
} from "./projects-core";

export const PROJECTS_TAG = "projects";

let configured = false;
function client() {
  if (!configured) {
    env(); // validates CLOUDINARY_URL; the SDK reads it from process.env
    cloudinary.config({ secure: true });
    configured = true;
  }
  return cloudinary;
}

async function fetchAll(): Promise<CloudResource[]> {
  const cld = client();
  const out: CloudResource[] = [];
  let next_cursor: string | undefined;
  do {
    const res = await cld.api.resources_by_asset_folder(env().CLOUDINARY_FOLDER, {
      context: true,
      max_results: 500,
      next_cursor,
    });
    // SDK typings omit asset_id/asset_folder (dynamic folder fields); the API returns them.
    out.push(...(res.resources as unknown as CloudResource[]));
    next_cursor = res.next_cursor;
  } while (next_cursor);
  return out;
}

async function loadProjects(): Promise<Project[]> {
  const { usable, skipped } = partitionResources(await fetchAll());
  for (const s of skipped) {
    console.warn(`[cloudinary] skipped ${s.public_id} (resource_type=${s.resource_type}, type=${s.type}, format=${s.format})`);
  }
  return usable;
}

export const listProjects = unstable_cache(loadProjects, ["projects-list-v2"], {
  tags: [PROJECTS_TAG],
  revalidate: 60,
});

export async function findProject(id: string, fresh = false): Promise<Project | null> {
  if (!/^[a-f0-9]{32}$/.test(id)) return null;
  const list = fresh ? await loadProjects() : await listProjects();
  const found = list.find((p) => p.id === id) ?? null;
  // A stale cache entry from before versions existed has no `versions`; reload it.
  if (found && !Array.isArray(found.versions)) return findProject(id, true);
  return found;
}

/** Signed delivery URL. Used server-side only; never sent to the browser. */
export function deliveryUrl(v: Pick<Version, "publicId" | "format">): string {
  return client().url(v.publicId, {
    resource_type: v.format === "pptx" ? "raw" : "image",
    type: "authenticated",
    ...(v.format === "pdf" ? { format: "pdf" } : {}),
    sign_url: true,
  });
}

export function apiSecret(): string {
  const secret = client().config().api_secret;
  if (!secret) throw new Error("Cloudinary credentials missing");
  return secret;
}

export type UploadTicket = { url: string; fields: Record<string, string> };

/**
 * Signed upload ticket. Pass `link` when replacing the source of an existing project so the new
 * file joins that project's version history.
 */
export function createUploadTicket(meta: ProjectMeta, format: Format, link?: { root: string; rev: number }): UploadTicket {
  const cld = client();
  const { api_key, api_secret, cloud_name } = cld.config();
  if (!api_key || !api_secret || !cloud_name) throw new Error("Cloudinary credentials missing");
  const params: Record<string, string> = {
    asset_folder: env().CLOUDINARY_FOLDER,
    type: "authenticated",
    context: buildContext(meta, link),
    display_name: meta.titleEn,
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  if (format === "pdf") params.allowed_formats = "pdf";
  // Raw files keep their extension only if it is part of the public id.
  else params.public_id = `${randomUUID().replace(/-/g, "")}.pptx`;
  const signature = cld.utils.api_sign_request(params, api_secret);
  return {
    url: `https://api.cloudinary.com/v1_1/${cloud_name}/${format === "pdf" ? "image" : "raw"}/upload`,
    fields: { ...params, api_key, signature },
  };
}

/** Updates metadata on the current version only; older versions keep what they had. */
export async function updateMeta(p: Project, meta: ProjectMeta): Promise<void> {
  const current = p.versions[0];
  await client().api.update(current.publicId, {
    resource_type: current.format === "pptx" ? "raw" : "image",
    type: "authenticated",
    context: buildContext(meta, { root: p.id, rev: current.rev }),
    display_name: meta.titleEn,
  });
}

/**
 * Deletes one version. If it is the current one, the previous version is promoted and receives
 * the project's metadata first, so visibility never falls back to a stale value.
 * Returns false when the version doesn't exist or is the only one left.
 */
export async function deleteVersion(p: Project, rev: number): Promise<boolean> {
  const v = p.versions.find((x) => x.rev === rev);
  if (!v || p.versions.length < 2) return false;
  if (v === p.versions[0]) {
    const next = p.versions[1];
    await client().api.update(next.publicId, {
      resource_type: next.format === "pptx" ? "raw" : "image",
      type: "authenticated",
      context: buildContext(
        { titleEn: p.title.en, titleId: p.title.id, date: p.date, status: p.status, visibility: p.visibility },
        { root: p.id, rev: next.rev },
      ),
      display_name: p.title.en,
    });
  }
  const res = await client().uploader.destroy(v.publicId, {
    resource_type: v.format === "pptx" ? "raw" : "image",
    type: "authenticated",
    invalidate: true,
  });
  if (res.result !== "ok") throw new Error(`Cloudinary destroy failed: ${res.result}`);
  return true;
}

/** Deletes the project with every version. */
export async function deleteProject(p: Project): Promise<void> {
  for (const v of p.versions) {
    const res = await client().uploader.destroy(v.publicId, {
      resource_type: v.format === "pptx" ? "raw" : "image",
      type: "authenticated",
      invalidate: true,
    });
    if (res.result !== "ok") throw new Error(`Cloudinary destroy failed: ${res.result}`);
  }
}
