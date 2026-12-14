import { describe, expect, it } from "vitest";
import { buildContext, isYearMonth, parseMeta, partitionResources, toProject, type CloudResource } from "@/lib/projects-core";
import { memoryLimit } from "@/lib/ratelimit";
import { href } from "@/i18n/config";

const base: CloudResource = {
  asset_id: "a".repeat(32),
  public_id: "automatic-gate-system",
  display_name: "automatic-gate-system",
  type: "authenticated",
  format: "pdf",
  resource_type: "image",
  created_at: "2026-12-13T10:50:15Z",
};

const meta = (custom: Record<string, string>) => ({ ...base, context: { custom } });

describe("toProject", () => {
  it("reads all metadata from context", () => {
    const p = toProject(
      meta({ title_en: "Gate", title_id: "Gerbang", date: "2026-11", status: "in_progress", visibility: "public" }),
    );
    expect(p).toMatchObject({ title: { en: "Gate", id: "Gerbang" }, date: "2026-11", status: "in_progress", visibility: "public" });
  });
  it("falls back safely when metadata is missing", () => {
    const p = toProject(base);
    expect(p.title).toEqual({ en: "automatic-gate-system", id: "automatic-gate-system" });
    expect(p.date).toBe("2026-12");
    expect(p.status).toBe("not_started");
    expect(p.visibility).toBe("private");
  });
  it("treats unknown visibility as private (fail closed)", () => {
    expect(toProject(meta({ visibility: "PUBLIC" })).visibility).toBe("private");
    expect(toProject(meta({ visibility: "yes" })).visibility).toBe("private");
  });
  it("ignores invalid status and date", () => {
    const p = toProject(meta({ status: "done", date: "2026-13" }));
    expect(p.status).toBe("not_started");
    expect(p.date).toBe("2026-12");
  });
});

describe("partitionResources", () => {
  it("only serves authenticated PDFs, newest project month first", () => {
    const { usable, skipped } = partitionResources([
      { ...meta({ date: "2025-01", title_en: "B" }), asset_id: "1" },
      { ...meta({ date: "2026-06", title_en: "A" }), asset_id: "2" },
      { ...meta({ date: "2025-01", title_en: "A" }), asset_id: "3" },
      { ...base, asset_id: "4", type: "upload" },
      { ...base, asset_id: "5", format: "png" },
    ]);
    expect(usable.map((p) => p.id)).toEqual(["2", "3", "1"]);
    expect(skipped.map((r) => r.asset_id)).toEqual(["4", "5"]);
  });
});

describe("versions", () => {
  const root = "a".repeat(32);
  it("groups files by root; newest rev is current; accepts PPTX", () => {
    const v1 = { ...base, asset_id: root, public_id: "old", context: { custom: { title_en: "Old" } } };
    const v2: CloudResource = {
      ...base,
      asset_id: "b".repeat(32),
      public_id: "new.pptx",
      resource_type: "raw",
      format: undefined,
      context: { custom: { title_en: "New", root, rev: "2" } },
    };
    const { usable } = partitionResources([v1, v2]);
    expect(usable).toHaveLength(1);
    expect(usable[0]).toMatchObject({ id: root, format: "pptx", title: { en: "New" } });
    expect(usable[0].versions.map((v) => v.rev)).toEqual([2, 1]);
  });
  it("links a replacement via context", () => {
    expect(buildContext({ titleEn: "A", titleId: "A", date: "2026-12", status: "completed", visibility: "public" }, { root: "r", rev: 2 })).toMatch(
      /\|root=r\|rev=2$/,
    );
  });
});

describe("parseMeta", () => {
  const ok = { titleEn: " Gate  System ", titleId: "", date: "2026-12", status: "on_hold", visibility: "public" };
  it("normalizes valid input", () => {
    expect(parseMeta(ok)).toEqual({ titleEn: "Gate System", titleId: "Gate System", date: "2026-12", status: "on_hold", visibility: "public" });
  });
  it("rejects invalid fields", () => {
    expect(parseMeta({ ...ok, titleEn: "  " })).toBeNull();
    expect(parseMeta({ ...ok, date: "12-2026" })).toBeNull();
    expect(parseMeta({ ...ok, status: "done" })).toBeNull();
    expect(parseMeta({ ...ok, visibility: "hidden" })).toBeNull();
  });
});

describe("isYearMonth", () => {
  it("validates YYYY-MM within range", () => {
    expect(isYearMonth("2026-12")).toBe(true);
    expect(isYearMonth("2026-00")).toBe(false);
    expect(isYearMonth("1999-12")).toBe(false);
    expect(isYearMonth("2026-1")).toBe(false);
  });
});

describe("buildContext", () => {
  it("escapes separators and includes every field", () => {
    expect(buildContext({ titleEn: "A=B|C", titleId: "D\\E", date: "2026-12", status: "completed", visibility: "private" })).toBe(
      "title_en=A\\=B\\|C|title_id=D\\\\E|date=2026-12|status=completed|visibility=private",
    );
  });
});

describe("memoryLimit", () => {
  it("allows 5 attempts per minute, then blocks", () => {
    const store = new Map<string, number[]>();
    for (let i = 0; i < 5; i++) expect(memoryLimit("ip", 1000 + i, store).success).toBe(true);
    const blocked = memoryLimit("ip", 1010, store);
    expect(blocked.success).toBe(false);
    expect(blocked.retryAfter).toBe(60);
    expect(memoryLimit("ip", 61_001, store).success).toBe(true);
  });
});

describe("href", () => {
  it("keeps English unprefixed and Indonesian under /id", () => {
    expect(href("en", "/projects")).toBe("/projects");
    expect(href("id", "/projects")).toBe("/id/projects");
    expect(href("id", "/")).toBe("/id");
  });
});
