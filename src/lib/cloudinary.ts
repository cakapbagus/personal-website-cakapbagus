import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { unstable_cache } from "next/cache";
import { env } from "./env";
import { buildContext, partitionResources, type CloudResource, type Project, type ProjectMeta } from "./projects-core";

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

export const listProjects = unstable_cache(loadProjects, ["projects-list"], {
  tags: [PROJECTS_TAG],
  revalidate: 60,
});

export async function findProject(id: string, fresh = false): Promise<Project | null> {
  if (!/^[a-f0-9]{32}$/.test(id)) return null;
  const list = fresh ? await loadProjects() : await listProjects();
  return list.find((p) => p.id === id) ?? null;
}

/** Signed delivery URL. Used server-side only; never sent to the browser. */
export function deliveryUrl(p: Project): string {
  return client().url(p.publicId, {
    resource_type: "image",
    type: "authenticated",
    format: "pdf",
    sign_url: true,
  });
}

export function apiSecret(): string {
  const secret = client().config().api_secret;
  if (!secret) throw new Error("Cloudinary credentials missing");
  return secret;
}

export type UploadTicket = { url: string; fields: Record<string, string> };

export function createUploadTicket(meta: ProjectMeta): UploadTicket {
  const cld = client();
  const { api_key, api_secret, cloud_name } = cld.config();
  if (!api_key || !api_secret || !cloud_name) throw new Error("Cloudinary credentials missing");
  const params: Record<string, string> = {
    asset_folder: env().CLOUDINARY_FOLDER,
    type: "authenticated",
    allowed_formats: "pdf",
    context: buildContext(meta),
    display_name: meta.titleEn,
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  const signature = cld.utils.api_sign_request(params, api_secret);
  return {
    url: `https://api.cloudinary.com/v1_1/${cloud_name}/image/upload`,
    fields: { ...params, api_key, signature },
  };
}

export async function updateMeta(p: Project, meta: ProjectMeta): Promise<void> {
  await client().api.update(p.publicId, {
    resource_type: "image",
    type: "authenticated",
    context: buildContext(meta),
    display_name: meta.titleEn,
  });
}

export async function deleteAsset(p: Project): Promise<void> {
  const res = await client().uploader.destroy(p.publicId, {
    resource_type: "image",
    type: "authenticated",
    invalidate: true,
  });
  if (res.result !== "ok") throw new Error(`Cloudinary destroy failed: ${res.result}`);
}
