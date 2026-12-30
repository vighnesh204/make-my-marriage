import "server-only";
import type { Types } from "mongoose";
import { connectDatabase } from "@/server/db/mongoose";
import { PasswordResetToken } from "./password-reset-token.model";
import { Session } from "./session.model";
import { User } from "./user.model";

export async function findRecoveryAccount(emailNormalized: string) {
  await connectDatabase();
  return User.findOne({ emailNormalized }, { email: 1 }).lean().exec();
}

export async function storeResetToken(userId: Types.ObjectId, tokenHash: string, expiresAt: Date) {
  await PasswordResetToken.init();
  await PasswordResetToken.create({ userId, tokenHash, expiresAt });
}

export async function discardResetToken(tokenHash: string) {
  await PasswordResetToken.deleteOne({ tokenHash, usedAt: null });
}

export async function findUnusedResetToken(tokenHash: string) {
  await connectDatabase();
  return PasswordResetToken.findOne({ tokenHash, usedAt: null }, { expiresAt: 1 }).lean().exec();
}

export async function replacePassword(tokenHash: string, passwordHash: string) {
  const db = await connectDatabase();
  return db.transaction(async (session) => {
    // Claim again after hashing. A concurrent reset may have consumed this link.
    const now = new Date();
    const claim = await PasswordResetToken.findOneAndUpdate(
      { tokenHash, usedAt: null, expiresAt: { $gt: now } },
      { $set: { usedAt: now } },
      { session, projection: { userId: 1 } },
    ).lean().exec();
    if (!claim) return false;

    const userId = claim.userId;
    const updated = await User.updateOne({ _id: userId }, { $set: { passwordHash } }, { session });
    if (!updated.matchedCount) return false;
    await PasswordResetToken.updateMany({ userId, usedAt: null }, { $set: { usedAt: now } }, { session });
    await Session.deleteMany({ userId }, { session });
    return true;
  });
}
