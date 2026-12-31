import "server-only";
import { Types } from "mongoose";
import { findActiveWedding, type WeddingView } from "@/modules/wedding/wedding.repository";
import { findMembership, findWeddingMembers } from "./membership.repository";

export async function getMembershipContext<View extends WeddingView>(
  userId: Types.ObjectId, view: View, { includeMembershipId = false } = {},
) {
  const member = await findMembership(userId, includeMembershipId);
  if (!member) return { status: "none" } as const;
  // An unusable row still occupies the unique user index. Never follow an invalid reference.
  if (!(member.weddingId instanceof Types.ObjectId) || (member.role !== "ADMIN" && member.role !== "MANAGER")) {
    return { status: "unavailable" } as const;
  }
  const wedding = await findActiveWedding(member.weddingId, view);
  if (!wedding) return { status: "unavailable" } as const;
  return { status: "active", member, wedding } as const;
}

export async function listWeddingMembers({ weddingId }: { weddingId: Types.ObjectId }) {
  const rows = await findWeddingMembers(weddingId);
  return rows.map(({ _id, user, role, joinedAt }) => ({
    membershipId: _id.toHexString(),
    user: { id: user._id.toHexString(), name: user.name, email: user.email },
    role,
    joinedAt: joinedAt.toISOString(),
  }));
}
