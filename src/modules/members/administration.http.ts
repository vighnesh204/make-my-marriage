import "server-only";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { accessFailure, requireRequestAdmin } from "@/server/auth/authorization";
import { apiResponses } from "@/server/http/responses";
import { readJson } from "@/server/http/validation";
import { isSameOrigin } from "@/server/security/origin";
import { createAuthLimiter } from "@/server/security/rate-limit";
import { changeMember, MemberConflict } from "./administration.service";

const limits = createAuthLimiter(30);
const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const role = z.enum(["ADMIN", "MANAGER"]);

export async function handleMemberChange(request: NextRequest, membershipId: string) {
  const remove = request.method === "DELETE";
  const { success, failure, unavailable } = apiResponses(
    "/api/members/:membershipId", remove ? "removeMember" : "changeRole", "Member changes are temporarily unavailable.",
  );
  try {
    if (!isSameOrigin(request)) return failure(403, "FORBIDDEN", "Invalid request origin.");
    const admin = await requireRequestAdmin(request);
    if (!limits.allowRequest() || !limits.allowAttempt(admin.userId.toHexString())) {
      return failure(429, "RATE_LIMITED", "Please wait a minute before trying again.");
    }
    const id = objectId.safeParse(membershipId);
    const expected = role.nullable().safeParse(request.headers.get("X-Expected-Member-Role"));
    if (!id.success || !expected.success || request.nextUrl.search) {
      return failure(400, "VALIDATION_ERROR", "Invalid membership request.");
    }
    const body = await readJson(request, 1024, remove);
    const input = remove
      ? z.strictObject({}).transform(() => ({ remove: true as const })).safeParse(body)
      : z.strictObject({ role }).safeParse(body);
    if (!input.success) {
      return failure(400, "VALIDATION_ERROR", remove ? "Removal accepts no fields." : "Choose Admin or Manager.");
    }
    return success(await changeMember(admin, id.data, input.data, expected.data ?? undefined));
  } catch (error) {
    if (error instanceof MemberConflict) {
      if (error.code === "NOT_FOUND") return failure(404, error.code, "Member not found.");
      if (error.code === "LAST_ADMIN") return failure(409, error.code, "The wedding must keep at least one Admin.");
      return failure(409, error.code, "The member has changed. Review the updated list.");
    }
    const problem = accessFailure(error);
    return problem ? failure(problem.status, problem.code, problem.message) : unavailable();
  }
}
