# Development conventions

The current application is a scaffold. Apply the feature rules below as the corresponding code arrives. See [Codebase architecture](CODEBASE_ARCHITECTURE.md) for ownership, the planned route inventory and unresolved decisions.

## Files, names and TypeScript

- Use lowercase kebab-case for folders and files. Preserve App Router names such as `page.tsx`, `layout.tsx`, `route.ts`, `(marketing)` and `[taskId]`.
- Name components and types in PascalCase, functions and values in camelCase, booleans with `is`, `has` or `can`, and constants and environment names in UPPER_SNAKE_CASE. Preserve documented enum strings and collection names.
- Use descriptive suffixes where useful, such as `task.service.ts`, `task.repository.ts`, `task.schema.ts`, `task.model.ts`, `task.mapper.ts` and `task.service.test.ts`. Add a file only for a real responsibility.
- Use strict TypeScript. Narrow `unknown` at boundaries. Prefer inferred local types and explicit public contracts. Avoid `any`, unsafe casts and non-null assertions. Preserve meaningful distinctions between omitted, null and zero values.
- Use `@/` from `src/` across modules and short relative imports locally. Use `import type` for types. Match existing two-space indentation, double quotes and semicolons in TypeScript.

## Components and styling

- Start with Server Components. Keep state and browser APIs in small `"use client"` components. Keep domain-specific controls next to their feature. Promote reusable primitives to `src/components/ui` when sharing is useful.
- Mark private modules with `import "server-only"`. Client imports must end at safe types, display utilities, public schemas or the API client. Never mix private exports into shared barrels.
- Tailwind v4 reads theme variables from `src/app/globals.css` via PostCSS. Use semantic utilities such as `bg-background`, `bg-surface`, `text-foreground`, `text-muted`, `text-primary`, `bg-primary-hover`, `bg-soft`, `text-accent` and `border-border`. Keep the palette light. Reserve champagne for decorative accents with sufficient contrast for the intended use.
- Use `font-display` (Instrument Serif) for expressive headings and `font-sans` (Manrope) for interface text. System fallbacks apply when those families are unavailable. No font files or remote requests are configured.
- Use the quarter-rem spacing scale, mobile-first layouts, meaningful headings, visible keyboard focus, associated form labels and readable error text. Never rely on color alone. Retain drafts after retryable failures. Respect reduced-motion preferences when adding motion.

## HTTP, validation and errors

1. Check the relevant [API contract](API_DESIGN.md) and amendments first. Use documented paths and methods under `/api`. Keep handlers small.
2. Check access at the server entry point. For cookie mutations validate the configured origin and host. Bound bodies and parse route parameters, query strings and JSON with Zod. Reject malformed ObjectIds and server-owned fields before querying.
3. Services enforce permissions and business invariants using trusted context and current data. Zod handles input shape, Mongoose protects storage, and the service verifies relationships. Avoid duplicate business logic in the browser.
4. Map results to explicit, endpoint-specific fields. Preserve `{ data }`, `{ data, pagination }`, `{ success: true }` and any documented exceptions. A 204 has no body. Use page/limit for ordinary lists and opaque cursors for photos.
5. Map failures to `{ error: { code, message, details? } }`. Use field details when safe. Distinguish authentication failures, role denials, missing resources, conflicts and throttling. Keep stacks, provider payloads and raw database errors private. Follow generic login, password recovery and token-unavailable responses.

## Persistence and security

- Resolve the current user, membership, active wedding and role on the server. Every protected repository operation needs trusted scope. Include wedding ownership in item queries, updates, deletions, aggregation, association validation and background processing. Return 404 for foreign IDs.
- Reuse the Mongoose connection where possible. Define documented indexes on the owning model. Use transactions for wedding plus first Admin and invitation acceptance. Use atomic version checks for concurrent edits where specified. Model deletion per domain, including photo tombstones.
- Store money as integer paise and render INR. Keep wedding dates as date-only strings. Store event instants in UTC and display in the wedding timezone. Use membership IDs for task assignment. Preserve pending RSVP attendance as null and declined attendance as zero.
- Use established password hashing and random token utilities. Keep session cookies HttpOnly, SameSite=Lax, Secure in production and scoped to `/`. Enforce expiry independently of database cleanup. Preserve the guest-sharing exception in API §44. Resolve gallery token storage before implementing it.
- Keep secrets out of Git, public environment variables, logs and browser props. Log request ID, route template, operation, duration, status and safe error code. Omit tokens, cookies, signed URLs, personal details and raw request bodies. Avoid shared caching of private data.
- Keep uploaded media out of `public/`. Server-authorized, short-lived R2 URLs permit direct transfers. Verify the approved object lifecycle and allow only the documented content and scope.

## Tests and handoff

- Run `npm run typecheck`, `npm run lint` and `npm run build`. Exercise affected pages with `npm run dev`. Report any skipped checks and the reason. Never weaken rules to obtain a passing result.
- As features arrive, colocate unit and component tests. Keep integration and browser tests in `tests/`. Cover success, invalid input, missing sessions, role restrictions, two-wedding isolation, stale edits, safe projections and provider failures as applicable. Use isolated fixtures and mock providers. No test framework is installed yet.
- Inspect `git status` and the diff before handoff, including new untracked files. Keep unrelated work separate. Track `package-lock.json` with manifest changes. Use `npm ci` for repeatable clean installs.
- Use small, focused commit messages such as `chore: scaffold Next.js application`, `feat(tasks): validate wedding assignments` and `test(guests): cover capacity conflicts`. Make commits only when authorized.
