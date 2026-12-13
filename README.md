# tulodo.tech

Personal site for Cakap Bagus Tulodo: a portfolio home page (English at `/`, Indonesian at `/id`) and a project library at `/projects`.

Specs: [docs/PRD-HOME.md](docs/PRD-HOME.md), [docs/PRD-PROJECT.md](docs/PRD-PROJECT.md).

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Cloudinary · Upstash Redis (rate limit) · Vitest · Playwright.

## Setup

```powershell
npm install
Copy-Item .env.example .env.local   # then fill in real values
npm run dev                         # http://localhost:3000
```

### Cloudinary (one-time)

1. Settings → Security → enable **Allow delivery of PDF and ZIP files** (off by default on the Free plan).
2. Projects are `authenticated` PDFs in the asset folder named by `CLOUDINARY_FOLDER` (default `projects`). Public (`upload`) PDFs are **not shown**, and a warning is logged.
3. To move PDFs from the old `presentations` folder, make them authenticated, and fill in missing metadata:

   ```powershell
   npm run cloudinary:migrate             # dry run
   npm run cloudinary:migrate -- --apply
   ```

`npm run cloudinary:inspect` lists the folder contents without printing secrets.

## How `/projects` works

- Every project appears as a card in one of two groups, **Public** and **Private**. Each card shows its title, month and year, and status (Not Started, In Progress, On Hold, Completed, Cancelled).
- Public projects open without a code.
- Private projects ask for `PROJECT_PRIVATE_CODE` (6 characters A–Z0–9, case-insensitive) when you click them. A correct code sets the `proj_private` cookie for 24 hours, which unlocks all private projects. **Lock** clears it.
- **Upload new project** opens a form that requires a PDF (max 10 MB), titles, month, status, visibility, and `PROJECT_UPLOAD_CODE`. The code is asked for **every time**, and no upload session or cookie is created. **Manage** on a card (edit or delete) asks for the code again.
- All code checks share a limit of 5 attempts per minute per IP.
- PDFs are streamed through `/p/<asset_id>`, so the browser never sees a Cloudinary URL. Private PDFs return 404 without the cookie.
- Uploads go from the browser straight to Cloudinary with a one-off signature. The folder, `type=authenticated`, `allowed_formats=pdf`, and the metadata are signed, so the browser can't change them. Afterwards, the server checks Cloudinary's response signature before it refreshes the list.
- The old `/presentation` URLs redirect to `/projects`.

Project metadata is stored as Cloudinary context: `title_en`, `title_id`, `date` (YYYY-MM), `status`, `visibility`. A project without a valid `visibility` is treated as **private**.

### Rotating codes

Change the code in Vercel and redeploy. Changing `SESSION_SECRET` also locks everyone out of private projects.

## Deploy (Vercel)

1. Import the repo (keep it private).
2. Add every variable from `.env.example`. Create a free Upstash Redis database for `UPSTASH_REDIS_*`.
3. Add the domain `tulodo.tech`.

## Tests

```powershell
npm test                 # unit tests
npm run typecheck
npm run dev              # in another terminal, for the next three:
node --env-file=.env.local node_modules/@playwright/test/cli.js test   # e2e, uses real Cloudinary
node --env-file=.env.local scripts/smoke.mjs                          # HTTP checks without codes
node --env-file=.env.local scripts/cleanup-e2e.mjs                    # removes leftover e2e uploads
```

The e2e suite uploads, edits, and deletes a tiny test PDF in the real Cloudinary folder. If a run fails partway, `cleanup-e2e.mjs` removes what it left behind.

## Content

- Portfolio text: `src/content/profile.ts` (from `docs/linkedin.pdf`).
- UI strings in both languages: `src/i18n/dictionaries.ts`.
- `/sitemap.xml` lists only the English home page. `/projects` and `/p/` are `noindex` and disallowed in `robots.txt`.
