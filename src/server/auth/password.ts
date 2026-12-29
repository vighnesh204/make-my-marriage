import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const COST = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const PREFIX = ["scrypt", COST.N, COST.r, COST.p].join("$") + "$";

function deriveKey(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, COST, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await deriveKey(password, salt);
  return PREFIX + salt.toString("base64url") + "$" + hash.toString("base64url");
}

export async function verifyPassword(password: string, stored?: string) {
  // Only accept the parameters we issue. Never use stored values to set memory or CPU cost.
  const match = stored?.startsWith(PREFIX)
    ? /^([\w-]{22})\$([\w-]{86})$/.exec(stored.slice(PREFIX.length))
    : null;
  // Run the same expensive operation for missing accounts and malformed hashes.
  const salt = match ? Buffer.from(match[1], "base64url") : Buffer.alloc(16);
  const expected = match ? Buffer.from(match[2], "base64url") : Buffer.alloc(64);
  const actual = await deriveKey(password, salt);
  return timingSafeEqual(actual, expected) && !!match;
}
