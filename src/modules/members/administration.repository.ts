import "server-only";
import { Types, type ClientSession } from "mongoose";
import { User } from "@/modules/auth/user.model";
import { lockActiveWedding } from "@/modules/wedding/wedding.repository";
import { ForbiddenError } from "@/server/auth/authorization";
import { connectDatabase } from "@/server/db/mongoose";
import { WeddingMembership } from "./wedding-membership.model";

export type AdminScope = {
  userId: Types.ObjectId;
  weddingId: Types.ObjectId;
  membershipId: Types.ObjectId;
  role: "ADMIN" | "MANAGER";
};

export async function adminTransaction<T>(admin: AdminScope, work: (session: ClientSession) => Promise<T>) {
  if (admin.role !== "ADMIN") throw new ForbiddenError();
  const db = await connectDatabase();
  const { weddingId, membershipId, userId } = admin;
  return db.transaction(async (session) => {
    // All Admin writes compete on one document even when they target different
    // members. The driver's transaction retry repeats authorization from scratch.
    if (!await lockActiveWedding(weddingId, session) ||
        !await WeddingMembership.exists({ _id: membershipId, userId, weddingId, role: "ADMIN" }).session(session)) {
      throw new ForbiddenError();
    }
    return work(session);
  });
}

export type MemberChange = { role: AdminScope["role"] } | { remove: true };

export async function findTarget(weddingId: Types.ObjectId, id: string, session: ClientSession) {
  const target = await WeddingMembership.findOne(
    { _id: new Types.ObjectId(id), weddingId }, { userId: 1, role: 1 },
  ).session(session).lean().exec();
  if (!target || (target.role !== "ADMIN" && target.role !== "MANAGER") ||
      !(target.userId instanceof Types.ObjectId) || !await User.exists({ _id: target.userId }).session(session)) {
    return null;
  }
  return { _id: target._id, userId: target.userId, weddingId, role: target.role };
}

export function countAdmins(weddingId: Types.ObjectId, session: ClientSession) {
  return WeddingMembership.countDocuments({ weddingId, role: "ADMIN" }).session(session).exec();
}

export async function applyChange(
  target: NonNullable<Awaited<ReturnType<typeof findTarget>>>, change: MemberChange, session: ClientSession,
) {
  if ("remove" in change) {
    return (await WeddingMembership.deleteOne(target, { session })).deletedCount === 1;
  }
  return (await WeddingMembership.updateOne(target, { $set: { role: change.role } }, { session })).matchedCount === 1;
}
