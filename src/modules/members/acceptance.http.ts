import "server-only";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { resolveSession } from "@/modules/auth/session.service";
import { accessFailure, requireApiSession } from "@/server/auth/authorization";
import { SESSION_COOKIE } from "@/server/auth/session";
import { apiResponses } from "@/server/http/responses";
import { readJson } from "@/server/http/validation";
import { isSameOrigin } from "@/server/security/origin";
import { createAuthLimiter } from "@/server/security/rate-limit";
import { acceptInvitation, reviewInvitation } from "./acceptance.service";
import { acceptanceHash, INVITATION_COOKIE, rawInvitationHash } from "./invitation-token";

const reads = createAuthLimiter(20);
const writes = createAuthLimiter(10);
const errors = {
  INVALID_TOKEN: [400, "This invitation is invalid or no longer available."],
  TOKEN_EXPIRED: [400, "This invitation has expired."],
  INVITATION_ALREADY_ACCEPTED: [409, "This invitation has already been used."],
  ALREADY_HAS_WEDDING: [409, "This account already belongs to a wedding."],
  INVITATION_EMAIL_MISMATCH: [403, "Sign in with the invited email address."],
} as const;

export async function handleAcceptance(request: NextRequest, token: string, action: "review" | "accept") {
  const read = action === "review";
  const { success, failure, unavailable } = apiResponses(
    read ? "/api/public/member-invitations/:token" : "/api/member-invitations/:token/accept",
    action, "Invitation service is temporarily unavailable.",
  );
  function reject(code: keyof typeof errors) {
    return failure(errors[code][0], code, errors[code][1]);
  }
  const limited = () => failure(429, "RATE_LIMITED", "Please wait a minute and try again.");
  try {
    if (!read && !isSameOrigin(request)) return failure(403, "FORBIDDEN", "Invalid request origin.");
    if (request.nextUrl.search) return failure(400, "VALIDATION_ERROR", "Unexpected parameters.");
    if (read) {
      if (!reads.allowRequest()) return limited();
      const hash = rawInvitationHash(token);
      if (!hash) return reject("INVALID_TOKEN");
      if (!reads.allowAttempt(hash)) return limited();
      const session = await resolveSession(request.cookies.get(SESSION_COOKIE)?.value);
      const result = await reviewInvitation(hash, session);
      if (result.state === "pending") return success({ data: result.data });
      if (result.state === "accepted") return reject("INVITATION_ALREADY_ACCEPTED");
      return reject(result.state === "expired" ? "TOKEN_EXPIRED" : "INVALID_TOKEN");
    }

    if (!writes.allowRequest()) return limited();
    const session = await requireApiSession(request);
    if (!writes.allowAttempt(session.user.id)) return limited();
    if (!z.strictObject({}).safeParse(await readJson(request, 1024, true)).success) {
      return failure(400, "VALIDATION_ERROR", "This operation accepts no fields.");
    }
    const hash = acceptanceHash(
      token, request.cookies.get(INVITATION_COOKIE)?.value, session.sessionId.toHexString(),
      request.headers.get("X-Invitation-Confirmation"),
    );
    if (!hash) return reject("INVALID_TOKEN");
    const result = await acceptInvitation(hash, session);
    return typeof result === "string" ? reject(result) : success({ data: result });
  } catch (error) {
    const problem = accessFailure(error);
    return problem ? failure(problem.status, problem.code, problem.message) : unavailable();
  }
}
