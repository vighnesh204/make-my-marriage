import "server-only";
import type { NextRequest } from "next/server";
import { handleSession } from "@/modules/auth/auth.http";

export function GET(request: NextRequest) {
  return handleSession(request, "me");
}
