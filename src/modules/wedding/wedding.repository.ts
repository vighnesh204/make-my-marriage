import "server-only";
import type { Types } from "mongoose";
import { connectDatabase } from "@/server/db/mongoose";

type WeddingSummary = {
  brideName: string;
  groomName: string;
  weddingDate: string;
  deletedAt?: Date | null;
};

export async function findActiveWedding(weddingId: Types.ObjectId) {
  const db = await connectDatabase();
  return db.collection<WeddingSummary>("weddings").findOne(
    { _id: weddingId, deletedAt: null },
    { projection: { brideName: 1, groomName: 1, weddingDate: 1 } },
  );
}
