import "server-only";
import type { Types } from "mongoose";
import { findMembership } from "@/modules/members/membership.repository";
import { findActiveWedding } from "@/modules/wedding/wedding.repository";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { createSession } from "@/server/auth/session";
import { authSettings } from "@/server/env";
import { emailExists, findLoginUser, insertAccount, insertSession } from "./auth.repository";
import { requireSession } from "./session.service";
import type { LoginInput, SignupInput } from "./auth.schema";

async function getWeddingContext(userId: Types.ObjectId) {
  const member = await findMembership(userId);
  const wedding = member ? await findActiveWedding(member.weddingId) : null;
  if (!member || !wedding) return { membership: null, wedding: null };
  return {
    membership: { role: member.role },
    wedding: {
      id: wedding._id.toString(),
      brideName: wedding.brideName,
      groomName: wedding.groomName,
      weddingDate: wedding.weddingDate,
    },
  };
}

export async function getCurrentUser(token: string | undefined) {
  const { userId, user } = await requireSession(token);
  return { user, ...await getWeddingContext(userId) };
}

export async function login({ email, password }: LoginInput) {
  const { key } = authSettings();
  const account = await findLoginUser(email.toLowerCase());
  const valid = await verifyPassword(password, account?.passwordHash);
  if (!account || !valid) return null;

  const { wedding } = await getWeddingContext(account._id);
  const { token, tokenHash, expiresAt } = createSession(key);
  await insertSession(account._id, tokenHash, expiresAt);
  const user = { id: account._id.toString(), name: account.name, email: account.email };
  return { data: { user, hasWedding: wedding !== null }, token, expiresAt };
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
