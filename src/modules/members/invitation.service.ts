import "server-only";
import { randomBytes } from "node:crypto";
import type { Types } from "mongoose";
import { sendMemberInvitation } from "@/modules/email/member-invitation";
import { findActiveWedding } from "@/modules/wedding/wedding.repository";
import { ForbiddenError } from "@/server/auth/authorization";
import { invitationHash } from "./invitation-token";
import { adminTransaction, type AdminScope } from "./administration.repository";
import type { EmailTransport } from "@/server/email/transport";
import { findPendingInvitations, insertInvitation, revokePendingInvitation } from "./invitation.repository";
import type { InvitationInput, PendingInvitation } from "./invitation.schema";

type Scope = { weddingId: Types.ObjectId; role: "ADMIN" | "MANAGER" };
const VALIDITY_MS = 7 * 24 * 60 * 60 * 1000;

export async function createInvitation(admin: AdminScope, input: InvitationInput, transport: EmailTransport) {
  if (admin.role !== "ADMIN") throw new ForbiddenError();
  const { weddingId } = admin;
  const wedding = await findActiveWedding(weddingId, "summary");
  if (!wedding) throw new ForbiddenError();

  const token = randomBytes(32).toString("base64url");
  const tokenHash = invitationHash(token);
  const expiresAt = new Date(Date.now() + VALIDITY_MS);
  const result = await insertInvitation(admin, {
    email: input.email, emailNormalized: input.email.toLowerCase(), role: input.role, tokenHash, expiresAt,
  });
  if (result === "member" || result === "duplicate") return result;

  // Transaction callbacks can be retried. Deliver only after commit and revoke only this ID on failure.
  const id = result.toHexString();
  try {
    await sendMemberInvitation(transport, input, token, expiresAt, wedding);
  } catch {
    await revokePendingInvitation(weddingId, id);
    throw new Error("Invitation delivery unavailable.");
  }
  return { id, email: input.email, role: input.role, status: "PENDING" as const, expiresAt: expiresAt.toISOString() };
}

export async function listInvitations(admin: Scope, { page, limit }: { page: number; limit: number }) {
  if (admin.role !== "ADMIN") throw new ForbiddenError();
  const { rows, total } = await findPendingInvitations(admin.weddingId, page, limit);
  const data: PendingInvitation[] = rows.map((row) => ({
    id: row._id.toHexString(), email: row.email, role: row.role, status: "PENDING",
    createdAt: row.createdAt.toISOString(), expiresAt: row.expiresAt.toISOString(),
  }));
  return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export class InvitationNotPending extends Error {}

export function revokeInvitation(admin: AdminScope, id: string) {
  return adminTransaction(admin, async (session) => {
    if (!await revokePendingInvitation(admin.weddingId, id, session)) throw new InvitationNotPending();
  });
}
