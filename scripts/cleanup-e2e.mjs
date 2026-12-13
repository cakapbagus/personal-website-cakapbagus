// Deletes leftover e2e test projects (title starts with "E2E project", < 1 KB) from Cloudinary.
// Usage: node --env-file=.env.local scripts/cleanup-e2e.mjs
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({ secure: true });
const { resources } = await cloudinary.api.resources_by_asset_folder(process.env.CLOUDINARY_FOLDER || "projects", {
  context: true,
  max_results: 500,
});
const leftovers = resources.filter((r) => (r.context?.custom?.title_en ?? "").startsWith("E2E project") && r.bytes < 1024);
for (const r of leftovers) {
  const res = await cloudinary.uploader.destroy(r.public_id, { type: "authenticated", resource_type: "image", invalidate: true });
  console.log(`deleted "${r.context.custom.title_en}": ${res.result}`);
}
console.log(`${leftovers.length} deleted, ${resources.length - leftovers.length} remaining`);
