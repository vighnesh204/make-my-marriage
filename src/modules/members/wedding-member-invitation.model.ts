import "server-only";
import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const schema = new Schema({
  weddingId: { type: Schema.Types.ObjectId, required: true, ref: "Wedding" },
  email: { type: String, required: true, trim: true, maxlength: 254 },
  emailNormalized: { type: String, required: true, index: true, maxlength: 254 },
  role: { type: String, enum: ["ADMIN", "MANAGER"], required: true, default: "MANAGER" },
  tokenHash: { type: String, required: true, unique: true, select: false },
  status: { type: String, enum: ["PENDING", "ACCEPTED", "REVOKED"], required: true, default: "PENDING" },
  invitedByUserId: { type: Schema.Types.ObjectId, required: true, ref: "User" },
  acceptedByUserId: { type: Schema.Types.ObjectId, ref: "User" },
  expiresAt: { type: Date, required: true, index: true },
  acceptedAt: Date,
}, { collection: "wedding_member_invitations", timestamps: true });

schema.index({ weddingId: 1, status: 1 });
schema.index({ weddingId: 1, emailNormalized: 1 }, {
  unique: true, partialFilterExpression: { status: "PENDING" },
});

type Invitation = InferSchemaType<typeof schema>;
export const WeddingMemberInvitation: Model<Invitation> = mongoose.models.WeddingMemberInvitation
  ?? mongoose.model("WeddingMemberInvitation", schema);
