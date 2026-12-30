import "server-only";
import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, ref: "User", index: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  expiresAt: { type: Date, required: true, expires: 0 },
  usedAt: { type: Date, default: null },
}, { collection: "password_reset_tokens", timestamps: { createdAt: true, updatedAt: false } });

type ResetRecord = InferSchemaType<typeof schema>;
export const PasswordResetToken: Model<ResetRecord> =
  mongoose.models.PasswordResetToken ?? mongoose.model("PasswordResetToken", schema);
