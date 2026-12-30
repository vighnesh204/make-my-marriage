import "server-only";
import { randomBytes } from "node:crypto";
import type { Types } from "mongoose";
import { insertWedding } from "./wedding.repository";
import type { WeddingInput } from "./wedding.schema";

function weddingSlug({ brideName, groomName, weddingDate }: WeddingInput) {
  const names = (brideName + "-" + groomName).normalize("NFKD").toLowerCase()
    .replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  return (names || "wedding") + "-" + weddingDate.split("-").reverse().join("");
}

export async function createWedding(userId: Types.ObjectId, input: WeddingInput) {
  const base = weddingSlug(input);
  // A duplicate key aborts the entire transaction. Retry only a slug collision.
  for (let attempt = 1; ; attempt++) {
    const slug = attempt === 1 ? base : base + "-" + (attempt < 4 ? attempt : randomBytes(6).toString("hex"));
    try {
      return await insertWedding(userId, input, slug);
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === 11000 &&
          "keyPattern" in error && typeof error.keyPattern === "object" && error.keyPattern)) throw error;
      if ("userId" in error.keyPattern) return null;
      if (!("website.slug" in error.keyPattern) || attempt >= 4) throw error;
    }
  }
}
