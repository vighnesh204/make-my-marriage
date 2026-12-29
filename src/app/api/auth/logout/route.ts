import "server-only";
import type { NextRequest } from "next/server";
import { handleSession } from "@/modules/auth/auth.http";

export function POST(request: NextRequest) {
  return handleSession(request, "logout");
}
