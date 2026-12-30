import "server-only";
import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const weddingSchema = new Schema({
  brideName: { type: String, required: true, maxlength: 100 },
  groomName: { type: String, required: true, maxlength: 100 },
  title: { type: String, maxlength: 150 },
  description: { type: String, maxlength: 1000 },
  weddingDate: { type: String, required: true },
  timeZone: { type: String, required: true },
  coverImageObjectKey: String,
  location: {
    formattedAddress: String, city: String, state: String, country: String,
    latitude: Number, longitude: Number, googlePlaceId: String,
  },
  website: {
    slug: { type: String, required: true, unique: true },
    theme: { type: String, default: "CLASSIC" },
    isPublished: { type: Boolean, default: false },
    welcomeMessage: String,
  },
  gallery: {
    tokenHash: { type: String, required: true, unique: true, select: false },
    encryptedToken: { type: String, required: true, select: false },
    isEnabled: { type: Boolean, default: false },
    guestUploadsEnabled: { type: Boolean, default: false },
  },
  livestream: { youtubeUrl: String, isEnabled: { type: Boolean, default: false } },
  createdByUserId: { type: Schema.Types.ObjectId, required: true, ref: "User" },
  deletedAt: { type: Date, default: null },
}, { collection: "weddings", timestamps: true });

weddingSchema.index({ createdAt: 1 });

type WeddingRecord = InferSchemaType<typeof weddingSchema>;
export const Wedding: Model<WeddingRecord> = mongoose.models.Wedding ?? mongoose.model("Wedding", weddingSchema);
