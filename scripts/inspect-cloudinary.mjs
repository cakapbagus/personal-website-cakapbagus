// Read-only inspection of the Cloudinary folder. Prints no secrets.
// Usage: node --env-file=.env.local scripts/inspect-cloudinary.mjs
import { v2 as cloudinary } from "cloudinary";

const folder = process.env.CLOUDINARY_FOLDER || "projects";
cloudinary.config({ secure: true });

const cfg = await cloudinary.api.config({ settings: true }).catch((e) => ({ error: e.error?.message || String(e) }));
console.log("folder_mode:", cfg.settings?.folder_mode ?? cfg.error);

const usage = await cloudinary.api.usage().catch((e) => ({ error: e.error?.message || String(e) }));
console.log("plan:", usage.plan ?? usage.error);
console.log("max_image_size (bytes):", usage.media_limits?.image_max_size_bytes);
console.log("max_raw_size (bytes):", usage.media_limits?.raw_max_size_bytes);

function print(label, res) {
  console.log(`\n[${label}] count=${res.resources?.length ?? 0}`);
  for (const r of res.resources ?? []) {
    console.log(
      JSON.stringify({
        asset_id: r.asset_id,
        public_id: r.public_id,
        display_name: r.display_name,
        asset_folder: r.asset_folder,
        resource_type: r.resource_type,
        type: r.type,
        format: r.format,
        bytes: r.bytes,
        pages: r.pages,
        context: r.context?.custom,
        created_at: r.created_at,
      }),
    );
  }
}

if (cfg.settings?.folder_mode === "dynamic") {
  const res = await cloudinary.api.resources_by_asset_folder(folder, { context: true, max_results: 100 });
  print(`asset_folder=${folder}`, res);
} else {
  for (const type of ["upload", "authenticated", "private"]) {
    for (const resource_type of ["image", "raw"]) {
      const res = await cloudinary.api
        .resources({ type, resource_type, prefix: `${folder}/`, context: true, max_results: 100 })
        .catch(() => ({ resources: [] }));
      if (res.resources.length) print(`${resource_type}/${type}`, res);
    }
  }
}
