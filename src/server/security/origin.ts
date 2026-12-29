import "server-only";

export function isSameOrigin(request: Request) {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (!configured && process.env.NODE_ENV === "production") return false;
  const url = new URL(configured || "http://localhost:3000");
  return (
    (url.protocol === "https:" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) &&
    request.headers.get("origin") === url.origin &&
    request.headers.get("host")?.toLowerCase() === url.host
  );
}
