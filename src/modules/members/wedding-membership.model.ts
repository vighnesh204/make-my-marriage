import "server-only";
import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, unique: true, ref: "User" },
  weddingId: { type: Schema.Types.ObjectId, required: true, ref: "Wedding" },
  role: { type: String, enum: ["ADMIN", "MANAGER"], required: true },
  joinedAt: { type: Date, required: true, default: Date.now },
}, { collection: "wedding_memberships", timestamps: true });

schema.index({ weddingId: 1, userId: 1 }, { unique: true });
schema.index({ weddingId: 1, role: 1 });

type MembershipRecord = InferSchemaType<typeof schema>;
export const WeddingMembership: Model<MembershipRecord> = mongoose.models.WeddingMembership
  ?? mongoose.model("WeddingMembership", schema);
