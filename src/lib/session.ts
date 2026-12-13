import "server-only";
import { cookies } from "next/headers";
import { env } from "./env";
import { PRIVATE_COOKIE, createPrivateToken, verifyPrivateToken } from "./session-core";

export async function hasPrivateAccess(): Promise<boolean> {
  const store = await cookies();
  return verifyPrivateToken(store.get(PRIVATE_COOKIE)?.value, env().SESSION_SECRET);
}

export async function grantPrivate(): Promise<void> {
  const { token, maxAge } = createPrivateToken(env().SESSION_SECRET);
  const store = await cookies();
  store.set(PRIVATE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

export async function revokePrivate(): Promise<void> {
  const store = await cookies();
  store.delete(PRIVATE_COOKIE);
}
