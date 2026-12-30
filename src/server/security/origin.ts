import "server-only";

export function applicationOrigin() {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (!configured && process.env.NODE_ENV === "production") throw new Error("Missing application origin.");
  const url = new URL(configured || "http://localhost:3000");
  const local = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !local) throw new Error("Invalid application origin.");
  return url.origin;
}

export function isSameOrigin(request: Request) {
  const origin = applicationOrigin();
  return request.headers.get("origin") === origin &&
    request.headers.get("host")?.toLowerCase() === new URL(origin).host;
}
