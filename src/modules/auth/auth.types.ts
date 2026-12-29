export type PageSession =
  | { status: "anonymous" }
  | { status: "unavailable" }
  | { status: "authenticated"; name: string; expiresAt: number };
