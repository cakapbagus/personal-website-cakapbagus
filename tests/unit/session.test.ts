import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  PRIVATE_TTL,
  createPrivateToken,
  matchPrivateCode,
  matchUploadCode,
  verifyCloudinaryResponse,
  verifyPrivateToken,
} from "@/lib/session-core";

const SECRET = "x".repeat(43);

describe("codes", () => {
  it("private code is case-insensitive and trimmed", () => {
    expect(matchPrivateCode("abc123", "ABC123")).toBe(true);
    expect(matchPrivateCode(" ABC123 ", "ABC123")).toBe(true);
    expect(matchPrivateCode("ABC124", "ABC123")).toBe(false);
  });
  it("upload code is exact and case-sensitive", () => {
    expect(matchUploadCode("Upload-Code", "Upload-Code")).toBe(true);
    expect(matchUploadCode("upload-code", "Upload-Code")).toBe(false);
    expect(matchUploadCode("", "Upload-Code")).toBe(false);
  });
  it("the two codes are not interchangeable", () => {
    expect(matchUploadCode("ABC123", "Upload-Code")).toBe(false);
    expect(matchPrivateCode("Upload-Code", "ABC123")).toBe(false);
  });
});

describe("private cookie", () => {
  it("lasts 24 hours", () => {
    expect(PRIVATE_TTL).toBe(86_400);
    const now = Date.UTC(2026, 11, 13);
    const { token, maxAge } = createPrivateToken(SECRET, now);
    expect(maxAge).toBe(86_400);
    expect(verifyPrivateToken(token, SECRET, now + 86_399_000)).toBe(true);
    expect(verifyPrivateToken(token, SECRET, now + 86_400_000)).toBe(false);
  });
  it("rejects tampering, wrong secret, and other grants", () => {
    const { token } = createPrivateToken(SECRET);
    const [, exp, mac] = token.split(".");
    expect(verifyPrivateToken(`private.${Number(exp) + 999}.${mac}`, SECRET)).toBe(false);
    expect(verifyPrivateToken(`upload.${exp}.${mac}`, SECRET)).toBe(false);
    expect(verifyPrivateToken(token, "y".repeat(43))).toBe(false);
    expect(verifyPrivateToken("garbage", SECRET)).toBe(false);
    expect(verifyPrivateToken(undefined, SECRET)).toBe(false);
  });
});

describe("Cloudinary upload response signature", () => {
  const apiSecret = "abcd";
  // Recipe from https://cloudinary.com/documentation/response_signatures (the hash printed there
  // doesn't match its own recipe; the e2e upload checks against a real Cloudinary response).
  const sig = createHash("sha1").update(`public_id=sample&version=1315060510${apiSecret}`).digest("hex");
  it("accepts a correctly signed response", () => {
    expect(verifyCloudinaryResponse("sample", "1315060510", sig, apiSecret)).toBe(true);
  });
  it("rejects changed fields or malformed input", () => {
    expect(verifyCloudinaryResponse("other", "1315060510", sig, apiSecret)).toBe(false);
    expect(verifyCloudinaryResponse("sample", "1315060511", sig, apiSecret)).toBe(false);
    expect(verifyCloudinaryResponse("sample", "1315060510", sig, "wrong")).toBe(false);
    expect(verifyCloudinaryResponse("sample", "v1", sig, apiSecret)).toBe(false);
    expect(verifyCloudinaryResponse("sample", "1315060510", "zz", apiSecret)).toBe(false);
  });
});
