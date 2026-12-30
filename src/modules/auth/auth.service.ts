import "server-only";
import { getMembershipContext } from "@/modules/members/membership.service";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { createSession } from "@/server/auth/session";
import { authSettings } from "@/server/env";
import { emailExists, findLoginUser, insertAccount, insertSession } from "./auth.repository";
import type { AuthenticatedSession } from "./session.service";
import type { LoginInput, SignupInput } from "./auth.schema";

export async function getCurrentUser({ userId, user }: AuthenticatedSession) {
  const context = await getMembershipContext(userId, "summary");
  if (context.status !== "active") return { user, membership: null, wedding: null };
  const { member, wedding } = context;
  return {
    user,
    membership: { role: member.role },
    wedding: {
      id: member.weddingId.toString(),
      brideName: wedding.brideName,
      groomName: wedding.groomName,
      weddingDate: wedding.weddingDate,
    },
  };
}

export async function login({ email, password }: LoginInput) {
  const { key } = authSettings();
  const account = await findLoginUser(email.toLowerCase());
  const valid = await verifyPassword(password, account?.passwordHash);
  if (!account || !valid) return null;

  const context = await getMembershipContext(account._id, "access");
  const { token, tokenHash, expiresAt } = createSession(key);
  if (!await insertSession(account._id, account.passwordHash, tokenHash, expiresAt)) return null;
  const user = { id: account._id.toString(), name: account.name, email: account.email };
  return { data: { user, hasWedding: context.status === "active" }, token, expiresAt };
}

export async function signup({ name, email, password }: SignupInput) {
  const { key } = authSettings();
  const emailNormalized = email.toLowerCase();
  if (await emailExists(emailNormalized)) return null;

  const passwordHash = await hashPassword(password);
  const { token, tokenHash, expiresAt } = createSession(key);
  const user = await insertAccount(
    { name, email, emailNormalized, passwordHash },
    { tokenHash, expiresAt },
  );
  if (!user) return null;
  return { data: { user, hasWedding: false }, token, expiresAt };
}
