import "server-only";
import { Types } from "mongoose";
import type { AuthenticatedSession } from "@/modules/auth/session.service";
import { findActiveWedding } from "@/modules/wedding/wedding.repository";
import { findInvitation, joinInvitedWedding } from "./invitation.repository";
import { findMembership } from "./membership.repository";
import { getMembershipContext } from "./membership.service";

export async function reviewInvitation(hash: string | null, session: AuthenticatedSession | null) {
  if (!hash) return { state: "invalid" } as const;
  const record = await findInvitation(hash);
  if (!record || !(record.weddingId instanceof Types.ObjectId)) return { state: "invalid" } as const;
  if (record.status === "REVOKED") return { state: "revoked" } as const;
  if (record.status === "ACCEPTED") {
    const member = session && await findMembership(session.userId, false);
    const canOpen = Boolean(member && record.weddingId.equals(member.weddingId) &&
      (member.role === "ADMIN" || member.role === "MANAGER") && await findActiveWedding(record.weddingId, "access"));
    return { state: "accepted", canOpen } as const;
  }
  if (record.status !== "PENDING" || (record.role !== "ADMIN" && record.role !== "MANAGER")) {
    return { state: "invalid" } as const;
  }
  if (record.expiresAt.getTime() <= Date.now()) return { state: "expired" } as const;
  const wedding = await findActiveWedding(record.weddingId, "summary");
  if (!wedding) return { state: "invalid" } as const;
  const { brideName, groomName, weddingDate } = wedding;
  const data = {
    email: record.email, role: record.role, wedding: { brideName, groomName, weddingDate }, requiresLogin: !session,
  };
  const account = !session ? "signed-out"
    : session.user.email.trim().toLowerCase() !== record.emailNormalized ? "wrong-email"
    : await findMembership(session.userId, false) ? "already-member" : "match";
  return { state: "pending", data, account } as const;
}

export function acceptInvitation(hash: string, session: AuthenticatedSession) {
  return joinInvitedWedding(hash, session.userId, session.user.email.trim().toLowerCase());
}

export async function joinedWedding(hash: string | null, session: AuthenticatedSession) {
  if (!hash) return null;
  const record = await findInvitation(hash);
  if (record?.status !== "ACCEPTED" || !session.userId.equals(record.acceptedByUserId)) return null;
  const context = await getMembershipContext(session.userId, "overview");
  if (context.status !== "active" || !context.member.weddingId.equals(record.weddingId)) return null;
  return context;
}
