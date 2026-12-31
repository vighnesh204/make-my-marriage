import "server-only";
import type { NextRequest } from "next/server";
import { listWeddingMembers } from "@/modules/members/membership.service";
import { accessFailure, requireApiSession, requireWeddingMember } from "@/server/auth/authorization";
import { apiResponses } from "@/server/http/responses";

export async function GET(request: NextRequest) {
  const { success, failure, unavailable } = apiResponses(
    "/api/members", "listMembers", "Wedding members are temporarily unavailable.",
  );
  try {
    const session = await requireApiSession(request);
    if (request.nextUrl.search) return failure(400, "VALIDATION_ERROR", "This endpoint accepts no parameters.");
    const member = await requireWeddingMember(session);
    return success({ data: await listWeddingMembers(member) });
  } catch (error) {
    const problem = accessFailure(error);
    return problem ? failure(problem.status, problem.code, problem.message) : unavailable();
  }
}
