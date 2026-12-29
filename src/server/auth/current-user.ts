import "server-only";
import { cookies } from "next/headers";
import type { PageSession } from "@/modules/auth/auth.types";
import { resolveSession } from "@/modules/auth/session.service";
import { SESSION_COOKIE } from "./session";

export async function getPageSession(): Promise<PageSession> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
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
