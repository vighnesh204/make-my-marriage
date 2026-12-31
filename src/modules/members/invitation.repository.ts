import "server-only";
import { Types, type ClientSession } from "mongoose";
import { User } from "@/modules/auth/user.model";
import { connectDatabase } from "@/server/db/mongoose";
import { WeddingMembership } from "./wedding-membership.model";
import { WeddingMemberInvitation as Invitation } from "./wedding-member-invitation.model";
import type { InvitationInput } from "./invitation.schema";
import { hasMembership } from "./membership.repository";
import { adminTransaction, type AdminScope } from "./administration.repository";
import { findActiveWedding } from "@/modules/wedding/wedding.repository";

type NewInvitation = InvitationInput & {
  emailNormalized: string;
  tokenHash: string;
  expiresAt: Date;
};

class ExistingMember extends Error {}

export async function insertInvitation(admin: AdminScope, input: NewInvitation) {
  await connectDatabase();
  await Invitation.init();
  const { weddingId, userId } = admin;
  const { emailNormalized } = input;
  try {
    return await adminTransaction(admin, async (session) => {
      const account = await User.findOne({ emailNormalized }, { _id: 1 }).session(session).lean().exec();
      if (account && await WeddingMembership.exists({ weddingId, userId: account._id }).session(session)) {
        // Abort the wedding version write as well as any invitation changes.
        throw new ExistingMember();
      }
      // Expiry is derived. Retire the old record in the same commit as its replacement.
      await Invitation.updateOne(
        { weddingId, emailNormalized, status: "PENDING", expiresAt: { $lte: new Date() } },
        { $set: { status: "REVOKED" } }, { session },
      );
      const invitation = await new Invitation({ ...input, weddingId, invitedByUserId: userId }).save({ session });
      return invitation._id;
    });
  } catch (error) {
    if (error instanceof ExistingMember) return "member" as const;
    // Catch only after the transaction aborts, including the expired invitation retirement.
    if (error instanceof Error && "code" in error && error.code === 11000 &&
        "keyPattern" in error && error.keyPattern && typeof error.keyPattern === "object" &&
        "weddingId" in error.keyPattern && "emailNormalized" in error.keyPattern) return "duplicate" as const;
    throw error;
  }
}

export async function findPendingInvitations(weddingId: Types.ObjectId, page: number, limit: number) {
  await connectDatabase();
  const filter = { weddingId, status: "PENDING" as const, expiresAt: { $gt: new Date() } };
  const [rows, total] = await Promise.all([
    Invitation.find(filter, { email: 1, role: 1, createdAt: 1, expiresAt: 1 })
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean().exec(),
    Invitation.countDocuments(filter).exec(),
  ]);
  return { rows, total };
}

export async function revokePendingInvitation(weddingId: Types.ObjectId, id: string, session?: ClientSession) {
  await connectDatabase();
  const result = await Invitation.updateOne(
    { _id: new Types.ObjectId(id), weddingId, status: "PENDING", expiresAt: { $gt: new Date() } },
    { $set: { status: "REVOKED" } }, { session },
  );
  return result.matchedCount === 1;
}

export async function findInvitation(tokenHash: string, session?: ClientSession) {
  await connectDatabase();
  return Invitation.findOne({ tokenHash }, {
    weddingId: 1, role: 1, status: 1, email: 1, emailNormalized: 1, expiresAt: 1, acceptedByUserId: 1,
  }).session(session ?? null).lean().exec();
}

export async function joinInvitedWedding(tokenHash: string, userId: Types.ObjectId, emailNormalized: string) {
  const db = await connectDatabase();
  await WeddingMembership.init();
  try {
    return await db.transaction(async (session) => {
      const invitation = await findInvitation(tokenHash, session);
      if (!invitation) return "INVALID_TOKEN" as const;
      if (invitation.status === "ACCEPTED") return "INVITATION_ALREADY_ACCEPTED" as const;
      if (invitation.status !== "PENDING") return "INVALID_TOKEN" as const;
      if (invitation.expiresAt.getTime() <= Date.now()) return "TOKEN_EXPIRED" as const;
      const { weddingId, role } = invitation;
      if ((role !== "ADMIN" && role !== "MANAGER") || !(weddingId instanceof Types.ObjectId) ||
          !await findActiveWedding(weddingId, "access", session)) return "INVALID_TOKEN" as const;
      if (invitation.emailNormalized !== emailNormalized ||
          !await User.exists({ _id: userId, emailNormalized }).session(session)) {
        return "INVITATION_EMAIL_MISMATCH" as const;
      }
      if (await hasMembership(userId, session)) return "ALREADY_HAS_WEDDING" as const;

      // Claim before inserting. Concurrent revocation conflicts on this same document.
      // A failed membership insert aborts the claim, including its audit fields.
      const acceptedAt = new Date();
      const claim = await Invitation.updateOne({
        _id: invitation._id, weddingId, tokenHash, emailNormalized, role,
        status: "PENDING", expiresAt: { $gt: acceptedAt },
      }, { $set: { status: "ACCEPTED", acceptedByUserId: userId, acceptedAt } }, { session });
      if (!claim.matchedCount) {
        return invitation.expiresAt <= acceptedAt ? "TOKEN_EXPIRED" as const : "INVALID_TOKEN" as const;
      }
      await new WeddingMembership({ weddingId, userId, role, joinedAt: acceptedAt }).save({ session });
      return { weddingId: weddingId.toHexString(), role };
    });
  } catch (error) {
    // Wedding creation and other invitations share the unique user membership index.
    if (error instanceof Error && "code" in error && error.code === 11000 &&
        "keyPattern" in error && error.keyPattern && typeof error.keyPattern === "object" &&
        "userId" in error.keyPattern) return "ALREADY_HAS_WEDDING" as const;
    throw error;
  }
}
