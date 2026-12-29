import "server-only";
import { z } from "zod";

const settings = z.object({
  MONGODB_URI: z.string().trim().regex(/^mongodb(?:\+srv)?:\/\/[^/\s]+\/[^/?\s]+(?:\?\S*)?$/)
    .refine((uri) => !uri.includes("example.invalid")),
  SESSION_HMAC_KEY: z.string().regex(/^[a-f\d]{64}$/i),
});

// Validate lazily so public pages and builds never need database access.
export function authSettings() {
  const result = settings.safeParse(process.env);
  if (!result.success) throw new Error("Signup is not configured.");
  return {
    uri: result.data.MONGODB_URI,
    key: Buffer.from(result.data.SESSION_HMAC_KEY, "hex"),
  };
}
