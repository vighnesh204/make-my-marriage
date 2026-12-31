import "server-only";
import { Types, type ClientSession } from "mongoose";
import { createGalleryToken } from "@/modules/gallery/gallery-token";
import { addFirstAdmin, hasMembership } from "@/modules/members/membership.repository";
import { WeddingMembership } from "@/modules/members/wedding-membership.model";
import { connectDatabase } from "@/server/db/mongoose";
import { Wedding } from "./wedding.model";
import type { WeddingInput } from "./wedding.schema";

type WeddingSummary = {
  brideName: string;
  groomName: string;
  weddingDate: string;
};

type WeddingViews = {
  access: { _id: Types.ObjectId };
  summary: WeddingSummary;
  overview: WeddingSummary & {
    title?: string;
    description?: string;
    location: { formattedAddress?: string; city?: string };
    timeZone: string;
  };
};

const summary = { _id: 0, brideName: 1, groomName: 1, weddingDate: 1 };
const projections = {
  access: { _id: 1 },
  summary,
  overview: {
    ...summary, title: 1, description: 1, timeZone: 1,
    "location.formattedAddress": 1, "location.city": 1,
  },
};

export type WeddingView = keyof WeddingViews;

export async function findActiveWedding<View extends WeddingView>(weddingId: Types.ObjectId, view: View, session?: ClientSession) {
  const db = await connectDatabase();
  return db.collection("weddings").findOne<WeddingViews[View]>(
    { _id: weddingId, deletedAt: null },
    { projection: projections[view], session },
  );
}

// Force a real write on the shared wedding using Mongoose's existing version key.
// Keep the couple's wedding-edit timestamp independent of access changes.
export async function lockActiveWedding(weddingId: Types.ObjectId, session: ClientSession) {
  const result = await Wedding.updateOne(
    { _id: weddingId, deletedAt: null }, { $inc: { __v: 1 } }, { session, timestamps: false },
  );
  return result.modifiedCount === 1;
}

export async function insertWedding(userId: Types.ObjectId, input: WeddingInput, slug: string) {
  const db = await connectDatabase();
  // Build both unique indexes before the first transaction on a fresh database.
  await Promise.all([Wedding.init(), WeddingMembership.init()]);
  return db.transaction(async (session) => {
    if (await hasMembership(userId, session)) return null;
    const id = new Types.ObjectId();
    const wedding = await new Wedding({
      ...input, _id: id, createdByUserId: userId, website: { slug },
      gallery: createGalleryToken(id.toHexString()),
    }).save({ session });
    await addFirstAdmin(userId, id, session);
    return {
      id: id.toHexString(), brideName: wedding.brideName, groomName: wedding.groomName,
      weddingDate: wedding.weddingDate, website: { slug },
    };
  });
}
