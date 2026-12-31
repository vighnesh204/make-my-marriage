import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getMembershipContext } from "@/modules/members/membership.service";
import { authPath, postAuthDestination } from "@/modules/auth/navigation";
import type { PageSession } from "@/modules/auth/auth.types";
import { resolveSession } from "@/modules/auth/session.service";
import { ForbiddenError, requireAdmin, requireWeddingMember } from "./authorization";
import { SESSION_COOKIE } from "./session";

async function pageToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

// Public pages receive only the fields needed for navigation.
export async function getPageSession(): Promise<PageSession> {
  const token = await pageToken();
  try {
    const session = await resolveSession(token);
    if (!session) return { status: "anonymous" };
    return {
      status: "authenticated",
      name: session.user.name,
      expiresAt: session.expiresAt.getTime(),
    };
  } catch {
    return { status: "unavailable" };
  }
}

export async function guardAuthPage(next: unknown) {
  const destination = next === undefined ? "/create-wedding" : postAuthDestination(next);
  const session = await getPageSession();
  if (session.status === "authenticated") redirect(destination);
  return session.status === "anonymous" ? destination : null;
}

// Use at the private page entry point, including future pre-membership pages.
export async function requirePageSession(next = "/") {
  const token = await pageToken();
  const session = await resolveSession(token).catch(() => {
    throw new Error("Authentication is temporarily unavailable.");
  });
  if (!session) redirect(authPath("login", postAuthDestination(next)));
  return session;
}

export async function requireWeddingPage(next: string, access: "member" | "admin" = "member") {
  const session = await requirePageSession(next);
  try {
    return await (access === "admin" ? requireAdmin(session) : requireWeddingMember(session));
  } catch (error) {
    if (error instanceof ForbiddenError) redirect("/");
    throw new Error("Wedding access is temporarily unavailable.");
  }
}

// Each protected page checks access even when Next reuses a mounted layout.
// React shares this lookup only within the current server render.
export const requireWorkspace = cache(async () => {
  const session = await requirePageSession("/app/settings/members");
  const context = await getMembershipContext(session.userId, "summary").catch(() => {
    throw new Error("Wedding access is temporarily unavailable.");
  });
  if (context.status === "none") redirect("/create-wedding");
  if (context.status === "unavailable") redirect("/celebration");
  return { user: session.user, expiresAt: session.expiresAt, member: context.member, wedding: context.wedding };
});
