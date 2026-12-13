// HTTP checks that need no code. Reads codes from env only to assert they're absent.
// Usage: node --env-file=.env.local scripts/smoke.mjs [baseUrl]
import { v2 as cloudinary } from "cloudinary";

const BASE = process.argv[2] || "http://localhost:3000";
const { PROJECT_PRIVATE_CODE: PRIVATE, PROJECT_UPLOAD_CODE: UPLOAD } = process.env;
let failed = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${msg}`);
  if (!cond) failed++;
};
const get = (path, cookie) => fetch(BASE + path, { redirect: "manual", headers: cookie ? { cookie } : {} });

cloudinary.config({ secure: true });
const { resources } = await cloudinary.api.resources_by_asset_folder(process.env.CLOUDINARY_FOLDER || "projects", { context: true });
const priv = resources.find((r) => (r.context?.custom?.visibility ?? "private") !== "public");

const homeHtml = await (await get("/")).text();
ok(homeHtml.includes('<html lang="en"'), "/ renders with lang=en");
ok(homeHtml.includes('href="/projects"'), "header links to /projects");
ok(!homeHtml.includes("81779105229"), "/ does not expose phone number");
ok((await get("/en")).status === 308, "/en redirects to /");

const sitemap = await (await get("/sitemap.xml")).text();
ok(sitemap.includes("<loc>https://tulodo.tech/</loc>") && !/project|presentation|\/id</.test(sitemap), "sitemap has only the English home URL");
const robots = await (await get("/robots.txt")).text();
ok(["/projects", "/p/"].every((p) => robots.includes(`Disallow: ${p}`)), "robots.txt disallows /projects and /p/");

const list = await get("/projects");
const listHtml = await list.text();
ok(list.status === 200 && listHtml.includes("Upload new project"), "/projects renders without login");
ok(/noindex/.test(listHtml), "/projects is noindex");
ok(!listHtml.includes(PRIVATE) && !listHtml.includes(UPLOAD), "HTML contains no codes");
ok(!/res\.cloudinary\.com|api_secret|cloudinary:\/\//.test(listHtml), "HTML contains no Cloudinary URL/secret");
if (priv) {
  ok(listHtml.includes(priv.asset_id), "private project card is listed");
  ok((await get(`/p/${priv.asset_id}`)).status === 404, "private PDF without cookie -> 404");
  ok([307, 308].includes((await get(`/projects/${priv.asset_id}`)).status), "private viewer without cookie redirects");
  for (const forged of ["private.9999999999.forged", "garbage"]) {
    ok((await get(`/p/${priv.asset_id}`, `proj_private=${forged}`)).status === 404, `forged cookie "${forged.slice(0, 10)}…" rejected`);
  }
  const cdn = `https://res.cloudinary.com/${cloudinary.config().cloud_name}/image`;
  ok((await fetch(`${cdn}/upload/${priv.public_id}.pdf`, { method: "HEAD" })).status >= 400, "public Cloudinary URL blocked");
  ok((await fetch(`${cdn}/authenticated/${priv.public_id}.pdf`, { method: "HEAD" })).status >= 400, "unsigned authenticated URL blocked");
}
ok([307, 308].includes((await get("/presentation")).status), "/presentation redirects");

console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
