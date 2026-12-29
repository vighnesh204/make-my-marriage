import "server-only";
import { handleAuth } from "@/modules/auth/auth.http";

export function POST(request: Request) {
  return handleAuth(request, "signup");
}
