import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { invitationCookie } from "@/modules/members/invitation-token";

// Redirect before rendering so the original URL never enters the React payload or auth flow.
export async function GET(_request: NextRequest, context: RouteContext<"/member-invitations/[token]">) {
  const { token } = await context.params;
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: "/member-invitations", "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
  response.cookies.set(invitationCookie(token));
  return response;
}
