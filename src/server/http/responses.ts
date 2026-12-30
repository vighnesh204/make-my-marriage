import "server-only";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

export function apiResponses(route: string, operation: string, unavailableMessage: string) {
  const started = Date.now();
  const requestId = randomUUID();
  const headers = { "Cache-Control": "private, no-store", "X-Request-Id": requestId };

  function log(status: number, code?: string) {
    console.info({
      requestId, route, operation,
      durationMs: Date.now() - started, status, code,
    });
  }

  function failure(status: number, code: string, message: string, details?: Record<string, string>) {
    log(status, code);
    return NextResponse.json({ error: { code, message, details } }, { status, headers });
  }

  function success(body: object, status = 200) {
    log(status);
    return NextResponse.json(body, { status, headers });
  }

  function unavailable() {
    return failure(503, "INTERNAL_ERROR", unavailableMessage);
  }

  return { success, failure, unavailable, requestId };
}
