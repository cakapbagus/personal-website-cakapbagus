// Runs against a live server with real env + Cloudinary.
// Usage: npm run dev (other terminal), then
//        node --env-file=.env.local node_modules/@playwright/test/cli.js test
import { expect, test, type Page } from "@playwright/test";

const PRIVATE = process.env.PROJECT_PRIVATE_CODE ?? "";
const UPLOAD = process.env.PROJECT_UPLOAD_CODE ?? "";
const GATE = "Automatic Gate System";

test.skip(!PRIVATE || !UPLOAD, "PROJECT_PRIVATE_CODE / PROJECT_UPLOAD_CODE not set");

// Per-test client IP so the per-IP rate limit doesn't leak between tests. Only added to
// same-origin requests, so the direct Cloudinary upload isn't broken by a CORS preflight.
test.beforeEach(async ({ page, baseURL }, info) => {
  const ip = `10.98.${Date.now() % 250}.${info.testId}`;
  await page.route(`${baseURL}/**`, (route) => route.continue({ headers: { ...route.request().headers(), "x-real-ip": ip } }));
});

const card = (page: Page, title: string) => page.getByRole("listitem").filter({ hasText: title });
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The card's main button; its accessible name starts with the title (the Manage button's starts with "Manage:"). */
const openCard = (page: Page, title: string) =>
  card(page, title).getByRole("button", { name: new RegExp(`^${esc(title)} `) }).click();
const section = (page: Page, name: "Public" | "Private") =>
  page.locator("section").filter({ has: page.getByRole("heading", { name: new RegExp(`^${name}`) }) });

async function typeCode(page: Page, code: string) {
  await page.locator("dialog[open]").getByRole("textbox").first().click();
  await page.keyboard.type(code);
}

test("lists public and private projects with month and status, without login", async ({ page }) => {
  await page.goto("/projects");
  await expect(page.getByRole("heading", { name: /^Public/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Private/ })).toBeVisible();
  const gate = section(page, "Private").getByRole("listitem").filter({ hasText: GATE });
  await expect(gate).toBeVisible();
  await expect(gate).toContainText("In Progress");
  await expect(gate).toContainText("Dec 2026");
  await expect(gate.getByRole("button", { name: / Locked$/ })).toBeVisible();
  const html = await (await page.request.get("/projects")).text();
  expect(html).not.toContain("res.cloudinary.com");
  expect(html).not.toContain(PRIVATE);
  expect(html).not.toContain(UPLOAD);
});

test("private project asks for the code, then opens and stays unlocked 24 h", async ({ page, context }) => {
  await page.goto("/projects");
  await openCard(page, GATE);
  const dialog = page.locator("dialog[open]");
  await expect(dialog.getByRole("heading", { name: "Private project" })).toBeVisible();

  await typeCode(page, "ZZZZZ9");
  await expect(dialog.getByRole("alert")).toHaveText("Invalid code.");

  await typeCode(page, PRIVATE.toLowerCase());
  await expect(page).toHaveURL(/\/projects\/[a-f0-9]{32}$/);
  const src = await page.locator("iframe").getAttribute("src");
  const pdf = await page.request.get(src!);
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

  const cookie = (await context.cookies()).find((c) => c.name === "proj_private")!;
  expect(cookie.httpOnly).toBe(true);
  expect(cookie.sameSite).toBe("Lax");
  const hours = (cookie.expires * 1000 - Date.now()) / 3_600_000;
  expect(hours).toBeGreaterThan(23.9);
  expect(hours).toBeLessThanOrEqual(24);

  await page.goto("/projects");
  await expect(card(page, GATE).getByRole("button", { name: / Unlocked$/ })).toBeVisible();
  await openCard(page, GATE);
  await expect(page).toHaveURL(/\/projects\/[a-f0-9]{32}$/);

  await page.goto("/projects");
  await page.getByRole("button", { name: "Lock", exact: true }).click();
  await expect(card(page, GATE).getByRole("button", { name: / Locked$/ })).toBeVisible();
  expect((await context.cookies()).find((c) => c.name === "proj_private")).toBeUndefined();
});

test("private viewer and PDF are blocked without the cookie", async ({ page }) => {
  await page.goto("/projects");
  await openCard(page, GATE);
  await typeCode(page, PRIVATE);
  await expect(page).toHaveURL(/\/projects\/[a-f0-9]{32}$/);
  const viewer = new URL(page.url()).pathname;
  const src = (await page.locator("iframe").getAttribute("src"))!;
  await page.context().clearCookies();
  expect((await page.request.get(src)).status()).toBe(404);
  await page.goto(viewer);
  await expect(page).toHaveURL(/\/projects$/);
});

test("upload asks for the code every time; wrong or private code is rejected", async ({ page, context }) => {
  await page.goto("/projects");
  await page.getByRole("button", { name: "Upload new project" }).click();
  const dialog = page.locator("dialog[open]");
  await expect(dialog.getByLabel("Upload code")).toBeVisible();
  await dialog.getByLabel("PDF file").setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
  await dialog.getByLabel("Title (English)").fill("Should not upload");

  await dialog.getByLabel("Upload code").fill(PRIVATE);
  await dialog.getByRole("button", { name: "Upload", exact: true }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Invalid code.");

  await dialog.getByLabel("Upload code").fill("wrong-code-123");
  await dialog.getByRole("button", { name: "Upload", exact: true }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Invalid code.");

  const names = (await context.cookies()).map((c) => c.name);
  expect(names).not.toContain("proj_upload");
});

test("upload → edit → delete, each with the upload code; no session is created", async ({ page, context }) => {
  test.setTimeout(90_000);
  const title = `E2E project ${Date.now()}`;
  const pdf = Buffer.from(
    "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF",
  );

  await page.goto("/projects");
  await page.getByRole("button", { name: "Upload new project" }).click();
  let dialog = page.locator("dialog[open]");
  await dialog.getByLabel("PDF file").setInputFiles({ name: "e2e.pdf", mimeType: "application/pdf", buffer: pdf });
  await dialog.getByLabel("Title (English)").fill(title);
  await dialog.getByLabel("Month and year").fill("2025-03");
  await dialog.getByLabel("Status").selectOption("on_hold");
  await dialog.getByText("Public", { exact: true }).click();
  await dialog.getByLabel("Upload code").fill(UPLOAD);
  await dialog.getByRole("button", { name: "Upload", exact: true }).click();
  await expect(page.getByText("Project uploaded.", { exact: true })).toBeVisible({ timeout: 30_000 });

  const uploaded = section(page, "Public").getByRole("listitem").filter({ hasText: title });
  await expect(uploaded).toContainText("On Hold");
  await expect(uploaded).toContainText("Mar 2025");
  expect((await context.cookies()).some((c) => c.name.includes("upload"))).toBe(false);

  // Public project opens without any code.
  await context.clearCookies();
  await openCard(page, title);
  await expect(page).toHaveURL(/\/projects\/[a-f0-9]{32}$/);
  expect((await page.request.get((await page.locator("iframe").getAttribute("src"))!)).status()).toBe(200);
  await page.goto("/projects");

  // Edit asks for the code again.
  await card(page, title).getByRole("button", { name: `Manage: ${title}` }).click();
  dialog = page.locator("dialog[open]");
  await dialog.getByLabel("Title (English)").fill(`${title} v2`);
  await dialog.getByLabel("Status").selectOption("completed");
  await dialog.getByText("Private", { exact: true }).click();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("alert")).not.toBeEmpty(); // missing code
  await dialog.getByLabel("Upload code").fill(UPLOAD);
  await dialog.getByRole("button", { name: "Save" }).click();
  const edited = section(page, "Private").getByRole("listitem").filter({ hasText: `${title} v2` });
  await expect(edited).toContainText("Completed");

  // Delete asks for the code again and the typed title.
  await edited.getByRole("button", { name: `Manage: ${title} v2` }).click();
  dialog = page.locator("dialog[open]");
  await dialog.getByRole("tab", { name: "Delete" }).click();
  await expect(dialog.getByRole("button", { name: "Delete", exact: true })).toBeDisabled();
  await dialog.getByRole("textbox", { name: "Delete project" }).fill(`${title} v2`);
  await dialog.getByLabel("Upload code").fill(UPLOAD);
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(card(page, title)).toHaveCount(0);
});

test("Indonesian page and legacy /presentation redirect", async ({ page }) => {
  await page.goto("/id/projects");
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.getByRole("heading", { name: /^Privat/ })).toBeVisible();
  await expect(card(page, GATE)).toContainText("Sedang Berjalan");
  await expect(card(page, GATE)).toContainText("Des 2026");
  await page.goto("/presentation");
  await expect(page).toHaveURL(/\/projects$/);
  await page.goto("/id/presentation");
  await expect(page).toHaveURL(/\/id\/projects$/);
});

test("6th code attempt within a minute is rate-limited", async ({ page }) => {
  await page.goto("/projects");
  await openCard(page, GATE);
  const alert = page.locator("dialog[open]").getByRole("alert");
  for (let i = 0; i < 5; i++) {
    await typeCode(page, `QQQQQ${i}`);
    await expect(alert).toHaveText("Invalid code.");
  }
  await typeCode(page, "QQQQQ9");
  await expect(alert).toHaveText(/Too many attempts/);
});
