import "server-only";
import mongoose from "mongoose";
import { authSettings } from "@/server/env";

let connecting: Promise<typeof mongoose> | undefined;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  connecting ??= mongoose.connect(authSettings().uri, {
    serverSelectionTimeoutMS: 5000,
    bufferCommands: false,
  });
  try {
    return (await connecting).connection;
  } finally {
    connecting = undefined;
  }
}
