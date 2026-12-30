import "server-only";
import { handleRecovery } from "@/modules/auth/recovery.http";

export function POST(request: Request) {
  return handleRecovery(request, "forgot-password");
}
