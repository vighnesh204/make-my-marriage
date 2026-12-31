import "server-only";
import type { NextRequest } from "next/server";
import { handleAcceptance } from "@/modules/members/acceptance.http";

export async function POST(request: NextRequest, context: RouteContext<"/api/member-invitations/[token]/accept">) {
  return handleAcceptance(request, (await context.params).token, "accept");
}
