import "server-only";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { accessFailure, requireRequestAdmin } from "@/server/auth/authorization";
import { emailTransport } from "@/server/email/transport";
import { apiResponses } from "@/server/http/responses";
import { readJson } from "@/server/http/validation";
import { isSameOrigin } from "@/server/security/origin";
import { createAuthLimiter } from "@/server/security/rate-limit";
import { invitationPage, invitationSchema } from "./invitation.schema";
import { createInvitation, InvitationNotPending, listInvitations, revokeInvitation } from "./invitation.service";

const limits = { list: createAuthLimiter(60), invite: createAuthLimiter(10), revoke: createAuthLimiter(20) };
const objectId = z.string().regex(/^[a-f\d]{24}$/i);

export async function handleInvitations(request: NextRequest, operation: keyof typeof limits, invitationId?: string) {
  const route = "/api/members/invitations" + (operation === "revoke" ? "/:invitationId" : "");
  const { success, failure, unavailable } = apiResponses(route, operation, "Invitations are temporarily unavailable.");
  try {
    if (operation !== "list" && !isSameOrigin(request)) return failure(403, "FORBIDDEN", "Invalid request origin.");
    const admin = await requireRequestAdmin(request);
    const limiter = limits[operation];
    if (!limiter.allowRequest() || !limiter.allowAttempt(admin.userId.toHexString())) {
      return failure(429, "RATE_LIMITED", "Please wait a minute before trying again.");
    }
    const query = request.nextUrl.searchParams;
    if (operation === "list") {
      const params = invitationPage.safeParse(Object.fromEntries(query));
      if (!params.success || query.size !== new Set(query.keys()).size) {
        return failure(400, "VALIDATION_ERROR", "Invalid page or limit.");
      }
      return success(await listInvitations(admin, params.data));
    }
    if (query.size) return failure(400, "VALIDATION_ERROR", "Unexpected parameters.");
    if (operation === "revoke") {
      const id = objectId.safeParse(invitationId);
      if (!id.success || !z.strictObject({}).safeParse(await readJson(request, 1024, true)).success) {
        return failure(400, "VALIDATION_ERROR", "Invalid revocation request.");
      }
      await revokeInvitation(admin, id.data);
      return success({ success: true });
    }

    const input = invitationSchema.safeParse(await readJson(request, 4096));
    if (!input.success) {
      return failure(400, "VALIDATION_ERROR", "Enter a valid email and choose Admin or Manager.");
    }
    if (!emailTransport) return unavailable();
    const result = await createInvitation(admin, input.data, emailTransport);
    if (result === "member") return failure(409, "CONFLICT", "This person is already a member of your wedding.");
    if (result === "duplicate") return failure(409, "CONFLICT", "An invitation is already pending for this email.");
    return success({ data: result }, 201);
  } catch (error) {
    if (error instanceof InvitationNotPending) return failure(404, "NOT_FOUND", "Pending invitation not found.");
    const problem = accessFailure(error);
    return problem ? failure(problem.status, problem.code, problem.message) : unavailable();
  }
}
