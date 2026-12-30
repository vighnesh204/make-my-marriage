import "server-only";
import { after } from "next/server";
import { emailTransport } from "@/server/email/transport";
import { readJson } from "@/server/http/validation";
import { isSameOrigin } from "@/server/security/origin";
import { createAuthLimiter } from "@/server/security/rate-limit";
import { authResponses } from "./auth.http";
import { fieldErrors, forgotPasswordSchema, resetPasswordSchema } from "./auth.schema";
import { requestReset, resetPassword } from "./recovery.service";

const limits = {
  "forgot-password": createAuthLimiter(),
  "reset-password": createAuthLimiter(),
};

export async function handleRecovery(
  request: Request,
  operation: keyof typeof limits,
  schedule: (work: () => Promise<void>) => void = after,
) {
  const { success, failure, unavailable, requestId } = authResponses(operation);
  const limiter = limits[operation];
  const throttled = () => failure(429, "RATE_LIMITED", "Please wait before trying again.");

  try {
    if (!isSameOrigin(request)) return failure(403, "FORBIDDEN", "Invalid request origin.");
    if (!limiter.allowRequest()) return throttled();
    if (new URL(request.url).search) return failure(400, "VALIDATION_ERROR", "Unexpected parameters.");

    const body = await readJson(request, 8192);
    if (operation === "forgot-password") {
      const input = forgotPasswordSchema.safeParse(body);
      if (!input.success) return failure(400, "VALIDATION_ERROR", "Invalid email.", fieldErrors(input.error));
      const { email } = input.data;
      if (!limiter.allowAttempt(email.toLowerCase())) return throttled();
      const transport = emailTransport;
      if (!transport) return unavailable();

      // Keep account lookup and delivery latency out of the public response.
      schedule(async () => {
        try {
          await requestReset(email, transport);
        } catch {
          console.error({ requestId, operation, code: "RECOVERY_DELIVERY_FAILED" });
        }
      });
      return success({ success: true });
    }

    const input = resetPasswordSchema.safeParse(body);
    if (!input.success) {
      if (input.error.issues.some((issue) => issue.path[0] === "token")) {
        return failure(400, "INVALID_TOKEN", "This reset link is invalid.");
      }
      return failure(400, "VALIDATION_ERROR", "Invalid password.", fieldErrors(input.error));
    }

    const { token, password } = input.data;
    if (!limiter.allowAttempt(token)) return throttled();
    const result = await resetPassword(token, password);
    if (result === "TOKEN_EXPIRED") return failure(400, result, "This reset link has expired.");
    if (result === "INVALID_TOKEN") return failure(400, result, "This reset link is invalid.");
    return success({ success: true });
  } catch {
    return unavailable();
  }
}
