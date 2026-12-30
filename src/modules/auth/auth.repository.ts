import "server-only";
import type { Types } from "mongoose";
import { connectDatabase } from "@/server/db/mongoose";
import { Session } from "./session.model";
import { User } from "./user.model";

export async function emailExists(emailNormalized: string) {
  await connectDatabase();
  return Boolean(await User.exists({ emailNormalized }));
}

export async function findLoginUser(emailNormalized: string) {
  await connectDatabase();
  return User.findOne({ emailNormalized }).select("name email +passwordHash").lean().exec();
}

export async function insertSession(userId: Types.ObjectId, passwordHash: string, tokenHash: string, expiresAt: Date) {
  const db = await connectDatabase();
  await Session.init();
  return db.transaction(async (session) => {
    // Serialize login with password changes so an old password cannot start a late session.
    const current = await User.updateOne(
      { _id: userId, passwordHash }, { $currentDate: { updatedAt: true } }, { session, timestamps: false },
    );
    if (!current.matchedCount) return false;
    await new Session({ userId, tokenHash, expiresAt }).save({ session });
    return true;
  });
}

export async function findActiveSession(tokenHash: string) {
  await connectDatabase();
  return Session.findOne(
    { tokenHash, expiresAt: { $gt: new Date() } },
    { userId: 1, expiresAt: 1 },
  ).lean().exec();
}

export async function findSessionUser(userId: Types.ObjectId) {
  await connectDatabase();
  return User.findById(userId, { name: 1, email: 1 }).lean().exec();
}

export async function deleteActiveSession(sessionId: Types.ObjectId, userId: Types.ObjectId) {
  await connectDatabase();
  const result = await Session.deleteOne({ _id: sessionId, userId, expiresAt: { $gt: new Date() } });
  return result.deletedCount === 1;
}

export async function insertAccount(
  account: { name: string; email: string; emailNormalized: string; passwordHash: string },
  session: { tokenHash: string; expiresAt: Date },
) {
  const db = await connectDatabase();
  // Ensure the unique indexes exist even during simultaneous first signups.
  await Promise.all([User.init(), Session.init()]);
  try {
    return await db.transaction(async (transaction) => {
      const user = await new User(account).save({ session: transaction });
      await new Session({ ...session, userId: user._id }).save({ session: transaction });
      return { id: user._id.toString(), name: user.name, email: user.email };
    });
  } catch (error) {
    // An overlapping request can win after the initial email lookup.
    if (error instanceof Error && "code" in error && error.code === 11000 &&
        "keyPattern" in error && typeof error.keyPattern === "object" &&
        error.keyPattern && "emailNormalized" in error.keyPattern) return null;
    throw error;
  }
}
