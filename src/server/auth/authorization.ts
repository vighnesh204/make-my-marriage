import "server-only";
import type { NextRequest } from "next/server";
import { requireSession, UnauthenticatedError, type AuthenticatedSession } from "@/modules/auth/session.service";
import { getMembershipContext } from "@/modules/members/membership.service";
import { SESSION_COOKIE } from "./session";

export class ForbiddenError extends Error {}

export function requireApiSession(request: NextRequest) {
  return requireSession(request.cookies.get(SESSION_COOKIE)?.value);
}

// Both page and API entry points pass their verified session, never a caller's wedding ID.
export async function requireWeddingMember(session: AuthenticatedSession) {
  const { userId } = session;
  const context = await getMembershipContext(userId, "access", { includeMembershipId: true });
  if (context.status !== "active" || !context.member._id) throw new ForbiddenError();
  const { _id: membershipId, weddingId, role } = context.member;
  return { userId, membershipId, weddingId, role };
}

export async function requireAdmin(session: AuthenticatedSession) {
  const member = await requireWeddingMember(session);
  if (member.role !== "ADMIN") throw new ForbiddenError();
  return member;
}

export async function requireRequestAdmin(request: NextRequest) {
  const admin = await requireAdmin(await requireApiSession(request));
  // A stale tab may carry another Admin's cookie. Headers can only narrow verified access.
  const user = request.headers.get("X-Expected-User-Id");
  const wedding = request.headers.get("X-Expected-Wedding-Id");
  if ((user !== null && user !== admin.userId.toHexString()) ||
      (wedding !== null && wedding !== admin.weddingId.toHexString())) throw new ForbiddenError();
  return admin;
}

export function accessFailure(error: unknown) {
  if (error instanceof UnauthenticatedError) {
    return { status: 401, code: "UNAUTHENTICATED", message: "Please sign in to continue." };
  }
  if (error instanceof ForbiddenError) {
    return { status: 403, code: "FORBIDDEN", message: "You don’t have permission to perform this action." };
  }
  return null;
}
