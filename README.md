# Make My Marriage

A shared workspace for couples and families planning an Indian wedding. The product will bring events, tasks, invitations, guest responses, expenses, vendors and private photos together around one wedding.

**Current status** • The homepage links to [Signup](http://localhost:3000/signup) and [Sign In](http://localhost:3000/login). Signed-in visitors can open their wedding or log out. New accounts go to [Wedding Creation](http://localhost:3000/create-wedding). See [project status](docs/PROJECT_STATUS.md) for verified milestones and remaining work.

## Stack and prerequisites

Next.js 16 App Router, React 19, strict TypeScript 6, Tailwind CSS 4 via PostCSS, ESLint and npm. The application uses one Next.js project with `@/*` mapped to `src/*`. The lockfile records exact resolved versions.

Use a supported Node.js release and npm. This setup was verified with Node.js 26.13.0 and npm 11.20.0. Use those versions to reproduce the local toolchain. The first clean install needs access to the npm registry or a populated package cache.

## Local development

From the repository root, install the locked dependencies once and start the development server.

```sh
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The homepage and signed-out forms render without credentials. Stop the server with Ctrl+C before running the type check or build so Next can clean up stale development route types.

### Authentication and wedding configuration

Copy `.env.example` to the Git-ignored `.env.local` and replace the placeholders privately. Restart Next after changes. Do not share credentials in chat or commit them.

- Set `NEXT_PUBLIC_APP_URL` to the browser origin including any nonstandard port. Use HTTPS outside local development.
- Set `MONGODB_DB_NAME` to your isolated development database. Keep `/$MONGODB_DB_NAME` in `MONGODB_URI` as shown in the example so Next expands the name. Signup uses a transaction and requires a replica set or sharded cluster. The database user needs access to create collections and indexes. Compass is optional.
- Set `SESSION_HMAC_KEY` to 32 cryptographically random bytes encoded as 64 hex characters. Keep the key stable across instances. Rotating it invalidates existing sessions.
- Set `GALLERY_TOKEN_ENCRYPTION_KEY` to a separate 32-byte random key encoded as 64 hex characters. Keep it private, stable and backed up separately from the database. Replacing it without re-encrypting stored tokens loses access to existing gallery links.

The dummy values cannot create accounts. The API returns a generic failure until configured. Use a separate test deployment for any live verification.

Signup accepts a name, email and a 15–128 character password. Login normalizes the email, verifies the salted scrypt hash and checks for an existing wedding membership. Both endpoints issue a fresh seven-day HttpOnly cookie and store the token HMAC.

Signup, Login, Forgot Password and Reset Password each limit requests to 60 per process per minute. Each allows five valid submissions per normalized email or, for Reset Password, per token in the same window. These limits reset on restart. Agree on shared counters before running multiple instances.

### Password recovery in development

**Forgot password?** on Login opens `/forgot-password`. Valid requests receive the same response for registered and unknown addresses. Next.js schedules the lookup and delivery after responding. Delivery is best effort. A failed send discards its token and users can request another link.

The local email adapter keeps the latest message per recipient for up to 50 recipients in process memory. There is no inbox route, real delivery, external provider or additional configuration. Use `npm test` to exercise the flow with isolated accounts. The recovery tests take the message directly from memory and never print the link. Restarting the process discards the mailbox. Production recovery requests return 503 until a production transport is supplied.

Links use the configured application origin and a URL fragment. The reset page submits the token in a POST body. The database stores only its HMAC. A link expires after 30 minutes. A successful reset changes the password, consumes outstanding links and revokes that user’s sessions in one transaction. Signup, Login and password changes require transaction support.

### Authentication guards and navigation

The homepage reads the session on the server. By default, Login and Signup send signed-in users to `/create-wedding`. Existing members continue to `/celebration`. The optional `next` parameter accepts only exact paths listed in [navigation.ts](src/modules/auth/navigation.ts), such as `/login?next=%2F%23workspace` for the homepage preview. Both forms use the same destination after success. Unknown paths, external URLs, auth pages and repeated parameters fall back to `/`.

- Call `requirePageSession()` at a signed-in page entry point before fetching private data. This permits accounts without a wedding. Use `requireWeddingPage(path)` or `requireWeddingPage(path, "admin")` for wedding pages. Add destinations to the allowlist only when their routes exist.
- In private API handlers call `requireApiSession(request)`, then pass the verified session to `requireWeddingMember` or `requireAdmin` as needed. Scope repository reads and writes to the returned wedding ID. Use `accessFailure` for 401 and 403 responses. Return 404 for inaccessible resources.
- Keep password recovery, public wedding websites, invitations, RSVP and gallery tokens outside the account guards. Each public or token-based route must enforce its own publication or token rules.

`GET /api/auth/me` returns the signed-in user and their current membership and wedding. Both wedding-related fields are `null` when there is no active wedding. The server checks expiry on each lookup, independently of MongoDB TTL cleanup. Use **Log out** on the homepage to test Login after Signup. It sends a same-origin `POST /api/auth/logout` that deletes only the current session and clears its cookie. Both endpoints return 401 for missing, invalid or expired sessions.

On Windows, `npm.cmd` can be used in place of `npm` in PowerShell. No global project packages are required.

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run typecheck` | Generate route types, then check TypeScript without emitting JS |
| `npm run lint` | Run ESLint with Next.js Core Web Vitals and TypeScript rules |
| `npm test` | Exercise authentication, password recovery and wedding creation with Node's test runner, database substitutes and an in-memory mailbox |
| `npm run build` | Create the production build in `.next/` |
| `npm run start` | Serve an existing production build locally |

## Wedding creation

The form sends the signed-in user ID from the original page in the required `X-Expected-User-Id` header. The server rejects a missing or mismatched value with 403 and derives ownership only from the current session. During session expiry, sign in with the same account in the original tab to recover the draft. Closing or reloading the page or explicitly logging out discards it.

The protected form posts to `/api/wedding`. Enter a city or location manually and choose the local time zone. The countdown compares calendar dates in that zone. The API requires a transaction-capable MongoDB, a valid session and the private gallery key. It creates the wedding and first Admin membership together. The unique membership index prevents multiple weddings for one user. Keep the website unpublished and gallery sharing disabled.

The celebration page reads the signed-in member’s wedding. **View wedding details** expands the saved description, full names and role. Custom uploads, invitations and a dashboard are pending.

## Repository layout

```text
docs/                         Product and engineering references
public/homepage/              Homepage imagery and shared monogram
src/app/
  (marketing)/page.tsx        Public homepage
  (auth)/                     Shared layout, Signup, Login and password recovery
  (onboarding)/               Protected wedding creation and celebration
  api/wedding/                Wedding creation handler
  api/auth/                   Account, session and recovery handlers
  layout.tsx                  Document shell and metadata
  globals.css                 Light-only Tailwind theme, typography and focus styles
src/modules/auth/             Auth forms, validation, account and session persistence
src/modules/email/            Password reset email in HTML and plain text
src/modules/gallery/          Private gallery token generation and encryption
src/modules/members/          Membership lookup and first Admin creation
src/modules/wedding/          Wedding form, countdown, validation and persistence
src/server/                   Configuration, database connection and security helpers
tests/integration/            Isolated API tests
.gitignore                    Local files, credentials and generated output
AGENTS.md                     Instructions for coding assistants
eslint.config.mjs             ESLint flat configuration
next.config.ts                Next.js configuration
package.json                  Scripts and dependency ranges
package-lock.json             Locked npm dependency tree
postcss.config.mjs            Tailwind PostCSS integration
README.md                     Local project guide
tsconfig.json                 Strict type checking and import alias
```

Instrument Serif and Manrope are self-hosted with system fallbacks. Next.js generates `next-env.d.ts` and route declarations locally.

## Engineering references

| Document | Use it for |
| --- | --- |
| [Product requirements](docs/PRD.md) | User journeys, V1 scope and release sequence |
| [System design](docs/SYSTEM_DESIGN.md) | Approved architecture and providers |
| [Database design](docs/DATABASE_DESIGN.md) | Data ownership, relationships and indexes |
| [API design](docs/API_DESIGN.md) | Request and response contracts, including amendments |
| [Codebase architecture](docs/CODEBASE_ARCHITECTURE.md) | Current and future trees, module boundaries and API review |
| [Development conventions](docs/DEVELOPMENT_CONVENTIONS.md) | Coding, security, testing and Git practices |

## Workflow

1. Inspect Git status and read the relevant designs, including dated clarifications. Check the current code before relying on an implementation note.
2. Make one focused change. Create feature modules when their behaviour is needed. Keep the four approved design documents intact.
3. Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Verify affected pages locally.
4. Review the diff, new files and dependency changes. Keep secrets and generated output out of Git. Keep the lockfile alongside dependency changes.
