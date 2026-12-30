import "server-only";
import type { ClientSession, Types } from "mongoose";
import { connectDatabase } from "@/server/db/mongoose";
import { WeddingMembership } from "./wedding-membership.model";

export async function hasMembership(userId: Types.ObjectId, session?: ClientSession) {
  await connectDatabase();
  return Boolean(await WeddingMembership.exists({ userId }).session(session ?? null));
}

export async function addFirstAdmin(userId: Types.ObjectId, weddingId: Types.ObjectId, session: ClientSession) {
  await new WeddingMembership({ userId, weddingId, role: "ADMIN" }).save({ session });
}

type Membership = { _id?: Types.ObjectId; weddingId: Types.ObjectId; role: "ADMIN" | "MANAGER" };

export async function findMembership(userId: Types.ObjectId, includeId: boolean) {
  const db = await connectDatabase();
  return db.collection("wedding_memberships").findOne<Membership>(
    { userId },
    { projection: { _id: includeId ? 1 : 0, weddingId: 1, role: 1 } },
  );
}
