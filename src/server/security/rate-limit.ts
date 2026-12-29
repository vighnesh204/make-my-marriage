import "server-only";
import { createHash } from "node:crypto";

// Local limits only. Do not trust client-supplied forwarding headers.
// The shared ceiling also bounds the number of per-email entries.
const MINUTE = 60_000;
export function createAuthLimiter() {
  let windowEnd = 0;
  let requests = 0;
  const attempts = new Map<string, number>();

  function allowRequest() {
    const now = Date.now();
    if (now >= windowEnd) {
      windowEnd = now + MINUTE;
      requests = 0;
      attempts.clear();
    }
    return ++requests <= 60;
  }

  function allowEmail(email: string) {
    const key = createHash("sha256").update(email.toLowerCase()).digest("hex");
    const count = (attempts.get(key) ?? 0) + 1;
    attempts.set(key, count);
    return count <= 5;
  }

  return { allowRequest, allowEmail };
}
