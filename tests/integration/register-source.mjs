import { registerHooks } from "node:module";

// Node's native TypeScript runner needs the same source aliases as Next.
const src = new URL("../../src/", import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "next/server") return next("next/server.js", context);
    if (specifier.startsWith("@/")) {
      return next(new URL(specifier.slice(2) + ".ts", src).href, context);
    }
    if (context.parentURL?.startsWith(src.href) && specifier.startsWith(".")) {
      return next(specifier + ".ts", context);
    }
    return next(specifier, context);
  },
});
