// Pure helpers for project metadata. No secrets; safe to unit test.

export const STATUSES = ["not_started", "in_progress", "on_hold", "completed", "cancelled"] as const;
export type Status = (typeof STATUSES)[number];
export type Visibility = "public" | "private";

export type CloudResource = {
  asset_id: string;
  public_id: string;
  display_name?: string;
  type: string;
  format?: string;
  resource_type: string;
  bytes?: number;
  created_at: string;
  context?: { custom?: Record<string, string> };
};

export type Project = {
  id: string;
  publicId: string;
  title: { en: string; id: string };
  /** YYYY-MM */
  date: string;
  status: Status;
  visibility: Visibility;
};

export type ProjectMeta = {
  titleEn: string;
  titleId: string;
  date: string;
  status: Status;
  visibility: Visibility;
};

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // Cloudinary Free plan limit

export function isStatus(v: unknown): v is Status {
  return typeof v === "string" && (STATUSES as readonly string[]).includes(v);
}

export function isVisibility(v: unknown): v is Visibility {
  return v === "public" || v === "private";
}

/** Accepts YYYY-MM between 2000-01 and 2100-12. */
export function isYearMonth(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}$/.test(v)) return false;
  const [y, m] = v.split("-").map(Number);
  return y >= 2000 && y <= 2100 && m >= 1 && m <= 12;
}

/** Escape a value for Cloudinary's `key=value|key=value` context syntax. */
export function escapeContext(value: string): string {
  return value.replace(/([=|\\])/g, "\\$1");
}

export function buildContext(m: ProjectMeta): string {
  return [
    `title_en=${escapeContext(m.titleEn)}`,
    `title_id=${escapeContext(m.titleId)}`,
    `date=${m.date}`,
    `status=${m.status}`,
    `visibility=${m.visibility}`,
  ].join("|");
}

function baseName(publicId: string): string {
  return publicId.split("/").pop() ?? publicId;
}

export function toProject(r: CloudResource): Project {
  const c = r.context?.custom ?? {};
  const fallback = r.display_name?.trim() || baseName(r.public_id);
  const en = c.title_en?.trim() || fallback;
  return {
    id: r.asset_id,
    publicId: r.public_id,
    title: { en, id: c.title_id?.trim() || en },
    date: isYearMonth(c.date) ? c.date : r.created_at.slice(0, 7),
    status: isStatus(c.status) ? c.status : "not_started",
    // Missing or unknown visibility is treated as private: fail closed.
    visibility: c.visibility === "public" ? "public" : "private",
  };
}

/** Only authenticated PDFs are served; anything else is reported, not shown. */
export function partitionResources(resources: CloudResource[]): { usable: Project[]; skipped: CloudResource[] } {
  const usable: Project[] = [];
  const skipped: CloudResource[] = [];
  for (const r of resources) {
    if (r.resource_type === "image" && r.type === "authenticated" && r.format === "pdf") usable.push(toProject(r));
    else skipped.push(r);
  }
  usable.sort((a, b) => b.date.localeCompare(a.date) || a.title.en.localeCompare(b.title.en));
  return { usable, skipped };
}

export function normalizeTitle(input: unknown, max = 120): string | null {
  if (typeof input !== "string") return null;
  const t = input.replace(/\s+/g, " ").trim();
  if (!t || t.length > max) return null;
  return t;
}

/** Validate raw form input into ProjectMeta, or null. */
export function parseMeta(input: {
  titleEn: unknown;
  titleId: unknown;
  date: unknown;
  status: unknown;
  visibility: unknown;
}): ProjectMeta | null {
  const titleEn = normalizeTitle(input.titleEn);
  if (!titleEn) return null;
  if (!isYearMonth(input.date) || !isStatus(input.status) || !isVisibility(input.visibility)) return null;
  return {
    titleEn,
    titleId: normalizeTitle(input.titleId) ?? titleEn,
    date: input.date,
    status: input.status,
    visibility: input.visibility,
  };
}
