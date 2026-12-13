// Moves PDFs from the old "presentations" folder into CLOUDINARY_FOLDER ("projects"),
// converts public PDFs to authenticated, and fills missing project metadata.
// Dry run by default; pass --apply to change Cloudinary.
// Usage: npm run cloudinary:migrate [-- --apply]
import { v2 as cloudinary } from "cloudinary";

const apply = process.argv.includes("--apply");
const target = process.env.CLOUDINARY_FOLDER || "projects";
const sources = [...new Set(["presentations", target])];
cloudinary.config({ secure: true });

// Defaults for known assets; anything else gets: private, not_started, upload month.
const KNOWN = {
  "automatic-gate-system": { title_en: "Automatic Gate System", date: "2026-12", status: "in_progress", visibility: "private" },
};

const esc = (v) => String(v).replace(/([=|\\])/g, "\\$1");
const titleFrom = (r) =>
  (r.display_name || r.public_id.split("/").pop()).replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

console.log(`${apply ? "APPLY" : "DRY RUN"} → folder "${target}"`);

for (const folder of sources) {
  const { resources } = await cloudinary.api
    .resources_by_asset_folder(folder, { context: true, max_results: 500 })
    .catch(() => ({ resources: [] }));
  for (const r of resources.filter((x) => x.format === "pdf" && x.resource_type === "image")) {
    const c = r.context?.custom ?? {};
    const k = KNOWN[r.public_id] ?? {};
    const next = {
      title_en: c.title_en || k.title_en || titleFrom(r),
      title_id: c.title_id && c.title_id !== c.title_en ? c.title_id : c.title_id || k.title_en || c.title_en || titleFrom(r),
      date: /^\d{4}-\d{2}$/.test(c.date ?? "") ? c.date : k.date || r.created_at.slice(0, 7),
      status: c.status || k.status || "not_started",
      visibility: c.visibility || k.visibility || "private",
    };
    const steps = [];
    if (r.type === "upload") steps.push("upload → authenticated");
    if (folder !== target) steps.push(`${folder} → ${target}`);
    const missing = ["date", "status", "visibility", "title_en"].filter((f) => !c[f]);
    if (missing.length) steps.push(`set ${missing.join(", ")}`);
    if (!steps.length) {
      console.log(`- ${r.public_id}: up to date`);
      continue;
    }
    console.log(`- ${r.public_id}: ${steps.join("; ")} → ${JSON.stringify(next)}`);
    if (!apply) continue;

    if (r.type === "upload") {
      await cloudinary.uploader.rename(r.public_id, r.public_id, {
        resource_type: "image",
        type: "upload",
        to_type: "authenticated",
        invalidate: true,
        overwrite: false,
      });
    }
    await cloudinary.api.update(r.public_id, {
      resource_type: "image",
      type: "authenticated",
      asset_folder: target,
      context: Object.entries(next)
        .map(([key, v]) => `${key}=${esc(v)}`)
        .join("|"),
    });
    console.log("  done");
  }
}
