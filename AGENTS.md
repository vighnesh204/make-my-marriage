# Make My Marriage

Indian wedding workspace for couples, families and trusted organisers. Guests participate through private links without accounts.

## Project progress

- Read [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) before starting feature work. Check the current code and Git state before relying on recorded progress.
- Whenever a major feature or milestone is built, update that file in the same change before handoff. Append a dated entry for a new milestone or update the existing entry as the feature progresses. Preserve earlier milestones and refresh the current phase and remaining work.
- Record what works, what was verified and any important gaps. Distinguish implemented work from committed or deployed work. Include a commit reference only when it exists. Keep routine edits out of the log and never include credentials or personal data.

## Before editing

- Inspect Git status. Preserve existing user work and keep the task focused. Implement only the requested feature. Discuss significant architectural, dependency, schema or contract changes before proceeding.
- Read the relevant sections and amendments in `docs/PRD.md`, `docs/SYSTEM_DESIGN.md`, `docs/DATABASE_DESIGN.md` and `docs/API_DESIGN.md`. Preserve these baselines. Check the checkout before assuming an implementation note describes working code.
- Follow `docs/CODEBASE_ARCHITECTURE.md` and `docs/DEVELOPMENT_CONVENTIONS.md`. Surface conflicts before implementing affected behaviour. Check version-specific Next.js guidance in `node_modules/next/dist/docs/`.

## Architecture

- Use npm, the lockfile, Next.js App Router, React, strict TypeScript, Tailwind CSS and ESLint. Keep a modular monolith with explicit REST handlers. Install only necessary approved dependencies. Introduce Mongoose, Zod and managed provider clients when their features are authorized.
- `src/app` owns routes and layouts, `src/modules` owns feature logic and persistence, `src/server` owns shared guards and provider adapters, `src/components` holds shared UI, and `src/lib` holds browser-safe utilities. Grow directories as needed.
- Keep handlers thin. Authenticate, authorize, validate, call a service and map explicit response fields. Use scoped repositories. Auth owns identity, members owns roles, guests owns Guest data, invitations coordinates RSVP, gallery controls access, photos owns object lifecycle and email owns jobs. Keep Resend, R2 and Places behind server adapters.
- Default to Server Components. Add `import "server-only"` to private helpers, models, repositories, services and environment readers. Pass safe serializable data to client components. Use `@/*` imports, kebab-case files, PascalCase components and descriptive camelCase functions.

## Privacy, UI and verification

- Derive the wedding from the active session and membership. Scope every private operation and related ID. Hide foreign resources with 404. Guard membership administration and preserve the final Admin. Keep guest token access separate. Never log secrets, token URLs, signed URLs or personal data.
- Use the light-only burgundy and ivory theme in `src/app/globals.css`. Prefer semantic Tailwind utilities, Instrument Serif headings, Manrope body text, system fallbacks, mobile layouts and visible focus.
- Run `npm run typecheck`, `npm run lint` and `npm run build`. Exercise changed pages locally and run relevant tests when present. Cover tenant isolation and permissions for backend changes. Report skipped checks and warnings. Never suppress errors to pass checks.
- Review the final diff and untracked files. Do not commit, push, deploy or connect to live resources without authorization.
