import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { hashPassword } from "@/server/auth/password";
import { authSettings } from "@/server/env";
import type { EmailTransport } from "@/server/email/transport";
import { sendPasswordReset } from "@/modules/email/password-reset";
import {
  discardResetToken, findRecoveryAccount, findUnusedResetToken, replacePassword, storeResetToken,
} from "./recovery.repository";

const LIFETIME_MINUTES = 30;

function resetHash(token: string) {
  return createHmac("sha256", authSettings().key).update("password-reset:").update(token).digest("hex");
}

export async function requestReset(email: string, transport: EmailTransport) {
  const account = await findRecoveryAccount(email.toLowerCase());
  if (!account) return;

  const token = randomBytes(32).toString("base64url");
  const tokenHash = resetHash(token);
  const expiresAt = new Date(Date.now() + LIFETIME_MINUTES * 60_000);
  await storeResetToken(account._id, tokenHash, expiresAt);
  try {
    await sendPasswordReset(transport, account.email, token, LIFETIME_MINUTES);
  } catch {
    await discardResetToken(tokenHash);
    throw new Error("Recovery delivery unavailable.");
  }
}

export async function resetPassword(token: string, password: string) {
  const tokenHash = resetHash(token);
  const record = await findUnusedResetToken(tokenHash);
  if (!record) return "INVALID_TOKEN";
  if (record.expiresAt.getTime() <= Date.now()) return "TOKEN_EXPIRED";

  const changed = await replacePassword(tokenHash, await hashPassword(password));
  if (changed) return "SUCCESS";
  return record.expiresAt.getTime() <= Date.now() ? "TOKEN_EXPIRED" : "INVALID_TOKEN";
}
