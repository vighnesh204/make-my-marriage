import "server-only";
import type { Types } from "mongoose";
import { findActiveWedding } from "@/modules/wedding/wedding.repository";
import { findMembership } from "./membership.repository";

export async function getActiveMembership(userId: Types.ObjectId) {
  const member = await findMembership(userId);
  if (!member) return null;
  const wedding = await findActiveWedding(member.weddingId);
  return wedding ? { member, wedding } : null;
}
