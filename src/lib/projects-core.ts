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

export const FORMATS = ["pdf", "pptx"] as const;
export type Format = (typeof FORMATS)[number];

export const MIME: Record<Format, string> = {
  pdf: "application/pdf",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

/** One uploaded source file. A project keeps every version; the highest `rev` is current. */
export type Version = {
  /** Cloudinary asset_id of this file. */
  id: string;
  publicId: string;
  rev: number;
  format: Format;
  createdAt: string;
};

export type Project = {
  /** Stable id: the asset_id of the first upload. Does not change when the source is replaced. */
  id: string;
  /** Current version's public id. */
  publicId: string;
  format: Format;
  title: { en: string; id: string };
  /** YYYY-MM */
  date: string;
  status: Status;
  visibility: Visibility;
  /** Newest first. The first entry is the current source. */
  versions: Version[];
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

/** `link` ties a replacement file to its project: root = project id, rev = version number. */
export function buildContext(m: ProjectMeta, link?: { root: string; rev: number }): string {
  const parts = [
    `title_en=${escapeContext(m.titleEn)}`,
    `title_id=${escapeContext(m.titleId)}`,
    `date=${m.date}`,
    `status=${m.status}`,
    `visibility=${m.visibility}`,
  ];
  if (link) parts.push(`root=${link.root}`, `rev=${link.rev}`);
  return parts.join("|");
}

function baseName(publicId: string): string {
  return publicId.split("/").pop() ?? publicId;
}

/** PDFs are images in Cloudinary; PPTX files are raw and carry their extension in the public id. */
export function formatOf(r: CloudResource): Format | null {
  if (r.resource_type === "image" && r.format === "pdf") return "pdf";
  if (r.resource_type === "raw" && /\.pptx$/i.test(r.public_id)) return "pptx";
  return null;
}

function rootOf(r: CloudResource): string {
  const root = r.context?.custom?.root;
  return root && /^[a-f0-9]{32}$/.test(root) ? root : r.asset_id;
}

function revOf(r: CloudResource): number {
  const n = Number(r.context?.custom?.rev);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

function toVersion(r: CloudResource, format: Format): Version {
  return { id: r.asset_id, publicId: r.public_id, rev: revOf(r), format, createdAt: r.created_at };
}

function byNewest(a: Version, b: Version) {
  return b.rev - a.rev || b.createdAt.localeCompare(a.createdAt);
}

/** Builds a project from its current (newest) file. Metadata is read from that file only. */
export function toProject(r: CloudResource, history: CloudResource[] = [r]): Project {
  const c = r.context?.custom ?? {};
  const fallback = (r.display_name?.trim() || baseName(r.public_id)).replace(/\.pptx$/i, "");
  const en = c.title_en?.trim() || fallback;
  const versions = history
    .map((h) => ({ h, f: formatOf(h) }))
    .filter((x): x is { h: CloudResource; f: Format } => x.f !== null)
    .map((x) => toVersion(x.h, x.f))
    .sort(byNewest);
  return {
    id: rootOf(r),
    publicId: r.public_id,
    format: formatOf(r) ?? "pdf",
    title: { en, id: c.title_id?.trim() || en },
    date: isYearMonth(c.date) ? c.date : r.created_at.slice(0, 7),
    status: isStatus(c.status) ? c.status : "not_started",
    // Missing or unknown visibility is treated as private: fail closed.
    visibility: c.visibility === "public" ? "public" : "private",
    versions,
  };
}

/** Only authenticated PDF and PPTX files are served. Files sharing a root are versions of one project. */
export function partitionResources(resources: CloudResource[]): { usable: Project[]; skipped: CloudResource[] } {
  const groups = new Map<string, CloudResource[]>();
  const skipped: CloudResource[] = [];
  for (const r of resources) {
    if (r.type === "authenticated" && formatOf(r)) {
      const root = rootOf(r);
      groups.set(root, [...(groups.get(root) ?? []), r]);
    } else skipped.push(r);
  }
  const usable = [...groups.values()].map((files) => {
    const newest = [...files].sort((a, b) => revOf(b) - revOf(a) || b.created_at.localeCompare(a.created_at))[0];
    return toProject(newest, files);
  });
  usable.sort((a, b) => b.date.localeCompare(a.date) || a.title.en.localeCompare(b.title.en));
  return { usable, skipped };
}

export function formatFromFilename(name: string): Format | null {
  const ext = name.split(".").pop()?.toLowerCase();
  return ext === "pdf" || ext === "pptx" ? ext : null;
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
