import { AsyncLocalStorage } from "node:async_hooks";
import { registerHooks } from "node:module";

// Only substitute the Next request boundary. Session and membership reads still run.
const pageToken = new AsyncLocalStorage();
registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith("/server/auth/current-user.ts") &&
        (specifier === "next/headers" || specifier === "next/navigation")) {
      return { shortCircuit: true, url: import.meta.url };
    }
    return next(specifier, context);
  },
});

export function withPageToken(token, render) {
  return pageToken.run(token, render);
}

export async function cookies() {
  const value = pageToken.getStore();
  return { get: (name) => name === "mmm_session" && value ? { value } : undefined };
}

export function redirect(destination) {
  throw Object.assign(new Error("Redirect"), { destination });
}
