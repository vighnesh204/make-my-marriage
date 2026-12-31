import "server-only";
import type { NextRequest } from "next/server";
import { handleInvitations } from "@/modules/members/invitation.http";

export async function DELETE(request: NextRequest, context: RouteContext<"/api/members/invitations/[invitationId]">) {
  const { invitationId } = await context.params;
  return handleInvitations(request, "revoke", invitationId);
}
