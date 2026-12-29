import "server-only";
import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { expiredSessionCookie, SESSION_COOKIE, sessionCookie } from "@/server/auth/session";
import { readJson } from "@/server/http/validation";
import { isSameOrigin } from "@/server/security/origin";
import { createAuthLimiter } from "@/server/security/rate-limit";
import { fieldErrors, INVALID_CREDENTIALS, parseAuthInput, type AuthErrors, type AuthMode } from "./auth.schema";
import { getCurrentUser, login, signup } from "./auth.service";
import { logout, UnauthenticatedError } from "./session.service";

const limits = { login: createAuthLimiter(), signup: createAuthLimiter() };

function authResponses(operation: AuthMode | "me" | "logout") {
  const started = Date.now();
  const requestId = randomUUID();
  const headers = { "Cache-Control": "private, no-store", "X-Request-Id": requestId };

  function log(status: number, code?: string) {
    console.info({
      requestId, route: "/api/auth/" + operation, operation,
      durationMs: Date.now() - started, status, code,
    });
  }

  function failure(status: number, code: string, message: string, details?: AuthErrors) {
    log(status, code);
    return NextResponse.json({ error: { code, message, details } }, { status, headers });
  }

  function success(body: object, status = 200) {
    log(status);
    return NextResponse.json(body, { status, headers });
  }

  function unavailable() {
    return failure(503, "INTERNAL_ERROR", "Authentication is temporarily unavailable.");
  }

  return { success, failure, unavailable };
}

export async function handleAuth(request: Request, operation: AuthMode) {
  const { success, failure, unavailable } = authResponses(operation);
  const limiter = limits[operation];
  const isLogin = operation === "login";

  function throttled() {
    return failure(429, "RATE_LIMITED", "Please wait before trying again.");
  }

  try {
    if (!isSameOrigin(request)) return failure(403, "FORBIDDEN", "Invalid request origin.");
    if (!limiter.allowRequest()) return throttled();

    const input = parseAuthInput(operation, await readJson(request, 8192));
    if (!input.success) {
      return failure(400, "VALIDATION_ERROR", "Invalid request data.", fieldErrors(input.error));
    }
    if (!limiter.allowEmail(input.data.email)) return throttled();

    const result = input.mode === "login" ? await login(input.data) : await signup(input.data);
    if (!result) {
      if (isLogin) return failure(401, "UNAUTHENTICATED", INVALID_CREDENTIALS);
      return failure(409, "EMAIL_ALREADY_EXISTS", "An account already uses this email address.");
    }

    const response = success({ data: result.data }, isLogin ? 200 : 201);
    response.cookies.set(sessionCookie(result.token, result.expiresAt));
    return response;
  } catch {
    return unavailable();
  }
}

const emptyPayload = z.strictObject({});

export async function handleSession(request: NextRequest, operation: "me" | "logout") {
  const { success, failure, unavailable } = authResponses(operation);
  const isLogout = operation === "logout";
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  try {
    if (isLogout && !isSameOrigin(request)) {
      return failure(403, "FORBIDDEN", "Invalid request origin.");
    }
    if (request.nextUrl.search || (isLogout && !emptyPayload.safeParse(await readJson(request, 1024, true)).success)) {
      return failure(400, "VALIDATION_ERROR", "This endpoint accepts no parameters.");
    }

    if (!isLogout) return success({ data: await getCurrentUser(token) });
    await logout(token);
    const response = success({ success: true });
    response.cookies.set(expiredSessionCookie());
    return response;
  } catch (error) {
    if (!(error instanceof UnauthenticatedError)) return unavailable();
    const response = failure(401, "UNAUTHENTICATED", "Please sign in to continue.");
    if (isLogout && token !== undefined) response.cookies.set(expiredSessionCookie());
    return response;
  }
}
