import "server-only";
import type { NextRequest } from "next/server";
import { handleInvitations } from "@/modules/members/invitation.http";

export function GET(request: NextRequest) {
  return handleInvitations(request, "list");
}

export function POST(request: NextRequest) {
  return handleInvitations(request, "invite");
}
