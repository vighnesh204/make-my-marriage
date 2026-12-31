import type { NextRequest } from "next/server";
import { handleMemberChange } from "@/modules/members/administration.http";

async function update(request: NextRequest, context: RouteContext<"/api/members/[membershipId]">) {
  return handleMemberChange(request, (await context.params).membershipId);
}

export { update as PATCH, update as DELETE };
