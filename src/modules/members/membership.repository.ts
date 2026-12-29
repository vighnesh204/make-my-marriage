import "server-only";
import type { Types } from "mongoose";
import { connectDatabase } from "@/server/db/mongoose";

type Membership = { userId: Types.ObjectId; weddingId: Types.ObjectId; role: "ADMIN" | "MANAGER" };

export async function findMembership(userId: Types.ObjectId) {
  const db = await connectDatabase();
  return db.collection<Membership>("wedding_memberships").findOne(
    { userId, role: { $in: ["ADMIN", "MANAGER"] }, weddingId: { $type: "objectId" } },
    { projection: { _id: 0, weddingId: 1, role: 1 } },
  );
}
