"use server";

import { headers } from "next/headers";
import { updateTag } from "next/cache";
import { env } from "@/lib/env";
import { matchPrivateCode, matchUploadCode, verifyCloudinaryResponse } from "@/lib/session-core";
import { grantPrivate, revokePrivate } from "@/lib/session";
import { limitLogin } from "@/lib/ratelimit";
import { formatFromFilename, parseMeta } from "@/lib/projects-core";
import {
  PROJECTS_TAG,
  apiSecret,
  createUploadTicket,
  deleteProject,
  deleteVersion,
  findProject,
  updateMeta,
  type UploadTicket,
} from "@/lib/cloudinary";

type CodeError = { ok: false; error: "invalid" | "tooMany" | "server"; retryAfter?: number };
export type CodeResult = { ok: true } | CodeError;
export type ManageResult = { ok: true } | CodeError | { ok: false; error: "meta" | "notFound" | "format" | "last" };
type MetaInput = { titleEn: string; titleId: string; date: string; status: string; visibility: string };

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

function validCodeShape(code: unknown): code is string {
  return typeof code === "string" && code.length > 0 && code.length <= 128;
}

/** Rate-limited check of the upload code. Every manage action calls this; there is no upload session. */
async function checkUploadCode(code: unknown): Promise<CodeResult> {
  if (!validCodeShape(code)) return { ok: false, error: "invalid" };
  const limit = await limitLogin(await clientIp());
  if (!limit.success) return { ok: false, error: "tooMany", retryAfter: limit.retryAfter };
  return matchUploadCode(code, env().PROJECT_UPLOAD_CODE) ? { ok: true } : { ok: false, error: "invalid" };
}

export async function unlockPrivate(code: string): Promise<CodeResult> {
  if (!validCodeShape(code)) return { ok: false, error: "invalid" };
  try {
    const limit = await limitLogin(await clientIp());
    if (!limit.success) return { ok: false, error: "tooMany", retryAfter: limit.retryAfter };
    if (!matchPrivateCode(code, env().PROJECT_PRIVATE_CODE)) return { ok: false, error: "invalid" };
    await grantPrivate();
    return { ok: true };
  } catch (e) {
    console.error("[unlockPrivate]", e);
    return { ok: false, error: "server" };
  }
}

export async function lockPrivate(): Promise<void> {
  await revokePrivate();
}

/** Checks the upload code and metadata, then returns a one-off signed Cloudinary upload ticket. */
export async function requestUpload(
  code: string,
  input: MetaInput,
  fileName: string,
  replaceId?: string,
): Promise<{ ok: true; ticket: UploadTicket } | CodeError | { ok: false; error: "meta" | "format" | "notFound" }> {
  const meta = parseMeta(input);
  if (!meta) return { ok: false, error: "meta" };
  const format = formatFromFilename(String(fileName));
  if (!format) return { ok: false, error: "format" };
  try {
    const check = await checkUploadCode(code);
    if (!check.ok) return check;
    if (!replaceId) return { ok: true, ticket: createUploadTicket(meta, format) };
    // Replacing a source: the new file becomes the next revision; older files stay as history.
    const p = await findProject(replaceId, true);
    if (!p) return { ok: false, error: "notFound" };
    const rev = Math.max(...p.versions.map((v) => v.rev)) + 1;
    return { ok: true, ticket: createUploadTicket(meta, format, { root: p.id, rev }) };
  } catch (e) {
    console.error("[requestUpload]", e);
    return { ok: false, error: "server" };
  }
}

/**
 * Called after the browser finishes uploading. Instead of a session, the server checks the
 * signature Cloudinary put in its upload response, so only real uploads can refresh the list.
 */
export async function uploadFinished(publicId: string, version: string, signature: string): Promise<{ ok: boolean }> {
  if (!verifyCloudinaryResponse(String(publicId), String(version), String(signature), apiSecret())) return { ok: false };
  updateTag(PROJECTS_TAG);
  return { ok: true };
}

export async function editProject(code: string, id: string, input: MetaInput): Promise<ManageResult> {
  const meta = parseMeta(input);
  if (!meta) return { ok: false, error: "meta" };
  try {
    const check = await checkUploadCode(code);
    if (!check.ok) return check;
    const p = await findProject(id, true);
    if (!p) return { ok: false, error: "notFound" };
    await updateMeta(p, meta);
  } catch (e) {
    console.error("[editProject]", e);
    return { ok: false, error: "server" };
  }
  updateTag(PROJECTS_TAG);
  return { ok: true };
}

export async function removeVersion(code: string, id: string, rev: number): Promise<ManageResult> {
  if (!Number.isInteger(rev) || rev < 1) return { ok: false, error: "notFound" };
  try {
    const check = await checkUploadCode(code);
    if (!check.ok) return check;
    const p = await findProject(id, true);
    if (!p) return { ok: false, error: "notFound" };
    if (p.versions.length < 2) return { ok: false, error: "last" };
    if (!(await deleteVersion(p, rev))) return { ok: false, error: "notFound" };
  } catch (e) {
    console.error("[removeVersion]", e);
    return { ok: false, error: "server" };
  }
  updateTag(PROJECTS_TAG);
  return { ok: true };
}

export async function removeProject(code: string, id: string): Promise<ManageResult> {
  try {
    const check = await checkUploadCode(code);
    if (!check.ok) return check;
    const p = await findProject(id, true);
    if (!p) return { ok: false, error: "notFound" };
    await deleteProject(p);
  } catch (e) {
    console.error("[removeProject]", e);
    return { ok: false, error: "server" };
  }
  updateTag(PROJECTS_TAG);
  return { ok: true };
}
