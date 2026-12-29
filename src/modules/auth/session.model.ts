import "server-only";
import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const sessionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, ref: "User", index: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { collection: "sessions", timestamps: { createdAt: true, updatedAt: false } });

type SessionRecord = InferSchemaType<typeof sessionSchema>;
export const Session: Model<SessionRecord> = mongoose.models.Session ?? mongoose.model("Session", sessionSchema);
