import "server-only";
import type { NextRequest } from "next/server";
import { handleAcceptance } from "@/modules/members/acceptance.http";

export async function GET(request: NextRequest, context: RouteContext<"/api/public/member-invitations/[token]">) {
  return handleAcceptance(request, (await context.params).token, "review");
}
