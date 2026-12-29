import "server-only";
import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, maxlength: 254 },
  emailNormalized: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
}, { collection: "users", timestamps: true });

type UserRecord = InferSchemaType<typeof userSchema>;
export const User: Model<UserRecord> = mongoose.models.User ?? mongoose.model("User", userSchema);
