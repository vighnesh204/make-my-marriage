import "server-only";
import type { NextRequest } from "next/server";
import { createWeddingSchema, weddingErrors } from "@/modules/wedding/wedding.schema";
import { createWedding } from "@/modules/wedding/wedding.service";
import { accessFailure, requireApiSession } from "@/server/auth/authorization";
import { apiResponses } from "@/server/http/responses";
import { readJson } from "@/server/http/validation";
import { isSameOrigin } from "@/server/security/origin";

export async function POST(request: NextRequest) {
  const { success, failure, unavailable } = apiResponses(
    "/api/wedding", "createWedding", "Wedding creation is temporarily unavailable.",
  );
  try {
    if (!isSameOrigin(request)) return failure(403, "FORBIDDEN", "Invalid request origin.");
    const { userId } = await requireApiSession(request);
    // A stale tab may send a newer account's cookie. Only the session supplies ownership.
    if (request.headers.get("X-Expected-User-Id") !== userId.toHexString()) {
      return failure(403, "FORBIDDEN", "Your account changed. Reopen the wedding form.");
    }
    if (request.nextUrl.search) return failure(400, "VALIDATION_ERROR", "Unexpected query parameters.");
    const input = createWeddingSchema.safeParse(await readJson(request, 16384));
    if (!input.success) {
      return failure(400, "VALIDATION_ERROR", "Check your wedding details.", weddingErrors(input.error));
    }
    const data = await createWedding(userId, input.data);
    if (!data) return failure(409, "ALREADY_HAS_WEDDING", "You already belong to a wedding.");
    return success({ data }, 201);
  } catch (error) {
    const problem = accessFailure(error);
    return problem ? failure(problem.status, problem.code, problem.message) : unavailable();
  }
}
