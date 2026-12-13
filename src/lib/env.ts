import "server-only";
import { z } from "zod";

const schema = z
  .object({
    CLOUDINARY_URL: z.string().regex(/^cloudinary:\/\/[^:]+:[^@]+@[\w-]+$/, "must be cloudinary://<key>:<secret>@<cloud>"),
    CLOUDINARY_FOLDER: z.string().min(1).default("projects"),
    PROJECT_PRIVATE_CODE: z
      .string()
      .transform((s) => s.trim().toUpperCase())
      .pipe(z.string().regex(/^[A-Z0-9]{6}$/, "must be 6 characters A-Z / 0-9")),
    PROJECT_UPLOAD_CODE: z
      .string()
      .transform((s) => s.trim())
      .pipe(z.string().min(8, "must be at least 8 characters")),
    SESSION_SECRET: z.string().min(32, "must be at least 32 characters"),
    UPSTASH_REDIS_REST_URL: z.string().url().optional().or(z.literal("")),
    UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  })
  .refine((e) => e.PROJECT_PRIVATE_CODE !== e.PROJECT_UPLOAD_CODE.toUpperCase(), {
    message: "private and upload codes must differ",
    path: ["PROJECT_UPLOAD_CODE"],
  });

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment: ${issues}`);
  }
  cached = parsed.data;
  return cached;
}
