import { NextResponse } from "next/server";
import { invitationCookie } from "@/modules/members/invitation-token";
import { readJson } from "@/server/http/validation";
import { isSameOrigin } from "@/server/security/origin";

// Only exchange the email fragment for a review cookie. This never grants membership.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });
  const token = await readJson(request, 256);
  const response = new NextResponse(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
  response.cookies.set(invitationCookie(typeof token === "string" ? token : ""));
  return response;
}
