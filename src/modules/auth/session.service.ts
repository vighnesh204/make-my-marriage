import "server-only";
import { sessionHash } from "@/server/auth/session";
import { authSettings } from "@/server/env";
import { deleteActiveSession, findActiveSession, findSessionUser } from "./auth.repository";

export class UnauthenticatedError extends Error {}

export async function resolveSession(token: string | undefined) {
  if (!token || !/^[\w-]{43}$/.test(token)) return null;
  const session = await findActiveSession(sessionHash(token, authSettings().key));
  if (!session) return null;

  const user = await findSessionUser(session.userId);
  if (!user || session.expiresAt.getTime() <= Date.now()) return null;
  return {
    sessionId: session._id,
    userId: user._id,
    expiresAt: session.expiresAt,
    user: { id: user._id.toString(), name: user.name, email: user.email },
  };
}

export async function requireSession(token: string | undefined) {
  const session = await resolveSession(token);
  if (!session) throw new UnauthenticatedError();
  return session;
}

export type AuthenticatedSession = Awaited<ReturnType<typeof requireSession>>;

export async function logout({ sessionId, userId }: AuthenticatedSession) {
  // Another request may already have revoked this session.
  if (!await deleteActiveSession(sessionId, userId)) throw new UnauthenticatedError();
}
