import { z } from "zod";
import type { AuthMode } from "./auth.schema";

// Add only implemented, non-auth destinations. A destination never grants access.
const destination = z.enum([
  "/create-wedding", "/celebration", "/app/settings/members", "/member-invitations",
  "/", "/#workspace", "/#features", "/#how-it-works", "/#guests", "/#themes", "/#privacy",
]);

export type AuthDestination = z.infer<typeof destination>;

export function postAuthDestination(next: unknown): AuthDestination {
  return destination.safeParse(next).data ?? "/";
}

export function authPath(mode: AuthMode, next: AuthDestination) {
  return next === "/" ? "/" + mode : "/" + mode + "?next=" + encodeURIComponent(next);
}
