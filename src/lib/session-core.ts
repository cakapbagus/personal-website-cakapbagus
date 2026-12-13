import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/** The only session: viewing private projects for 24 hours. Upload never creates a session. */
export const PRIVATE_COOKIE = "proj_private";
export const PRIVATE_TTL = 24 * 60 * 60;

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) {
    timingSafeEqual(ab, ab);
    return false;
  }
  return timingSafeEqual(ab, bb);
}

/** Private code: 6 chars A-Z0-9, case-insensitive. */
export function matchPrivateCode(input: string, privateCode: string): boolean {
  return safeEqual(input.trim().toUpperCase(), privateCode);
}

/** Upload code: exact, case-sensitive. */
export function matchUploadCode(input: string, uploadCode: string): boolean {
  return safeEqual(input.trim(), uploadCode);
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createPrivateToken(secret: string, now = Date.now()): { token: string; maxAge: number } {
  const payload = `private.${Math.floor(now / 1000) + PRIVATE_TTL}`;
  return { token: `${payload}.${sign(payload, secret)}`, maxAge: PRIVATE_TTL };
}

export function verifyPrivateToken(token: string | undefined, secret: string, now = Date.now()): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [g, exp, mac] = parts;
  if (g !== "private" || !/^\d+$/.test(exp)) return false;
  if (!safeEqual(mac, sign(`${g}.${exp}`, secret))) return false;
  return Number(exp) > Math.floor(now / 1000);
}

/**
 * Cloudinary signs upload responses as SHA-1(`public_id=<id>&version=<v>` + api_secret), hex.
 * Lets the server confirm an upload really happened without trusting the browser or a session.
 */
export function verifyCloudinaryResponse(publicId: string, version: string, signature: string, apiSecret: string): boolean {
  if (!publicId || !/^\d+$/.test(version) || !/^[a-f0-9]{40}$/.test(signature)) return false;
  const expected = createHash("sha1").update(`public_id=${publicId}&version=${version}${apiSecret}`).digest("hex");
  return safeEqual(signature, expected);
}
