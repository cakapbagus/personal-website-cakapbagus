import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { env } from "./env";

const LIMIT = 5;
const WINDOW_MS = 60_000;

type Result = { success: boolean; retryAfter: number };

let upstash: Ratelimit | null | undefined;
const memory = new Map<string, number[]>();
let warned = false;

function getUpstash(): Ratelimit | null {
  if (upstash !== undefined) return upstash;
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = env();
  if (url && token) {
    upstash = new Ratelimit({
      redis: new Redis({ url, token }),
      limiter: Ratelimit.slidingWindow(LIMIT, "60 s"),
      prefix: "tulodo:login",
    });
  } else {
    upstash = null;
  }
  return upstash;
}

export function memoryLimit(key: string, now = Date.now(), store = memory): Result {
  const hits = (store.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= LIMIT) {
    store.set(key, hits);
    return { success: false, retryAfter: Math.ceil((hits[0] + WINDOW_MS - now) / 1000) };
  }
  hits.push(now);
  store.set(key, hits);
  return { success: true, retryAfter: 0 };
}

export async function limitLogin(ip: string): Promise<Result> {
  const rl = getUpstash();
  if (!rl) {
    if (!warned && process.env.NODE_ENV === "production") {
      console.warn("[ratelimit] Upstash not configured; using per-instance memory limiter.");
      warned = true;
    }
    return memoryLimit(ip);
  }
  const r = await rl.limit(ip);
  return { success: r.success, retryAfter: r.success ? 0 : Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)) };
}
