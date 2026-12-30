# Make My Marriage codebase architecture

The repository currently implements a minimal Next.js scaffold and a temporary home page. All business modules, backend endpoints, persistence, integrations and tests below are **planned**. Dated implementation notes in the design documents describe expected behaviour. They do not establish the contents of this checkout.

## Design baseline

- [PRD](PRD.md) defines the wedding workspace, roles, journeys and V1 scope.
- [System design](SYSTEM_DESIGN.md) defines the modular monolith, providers and deployment.
- [Database design](DATABASE_DESIGN.md) defines collection ownership, indexes and invariants.
- [API design](API_DESIGN.md) defines HTTP contracts and detailed amendments.

Read the relevant amendments alongside the numbered sections. Preserve explicit supersessions and ask about unresolved differences before implementing the affected behaviour. Keep the four baselines intact.

## Initial scaffold

```text
make-my-marriage/
├── docs/                         Four baselines and two engineering guides
├── public/                       Empty until the first public static asset
├── src/app/
│   ├── (marketing)/page.tsx      Temporary GET / page
│   ├── globals.css               Light theme and Tailwind tokens
│   └── layout.tsx                Root document and metadata
├── .gitignore
├── AGENTS.md
├── README.md
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── package-lock.json
├── postcss.config.mjs
└── tsconfig.json
```

Next.js generates `next-env.d.ts` and route types. Git omits generated output and empty directories.

## Target structure

Keep one Next.js application and one deployment. Wedding creation, invitations, tasks and gallery access often need consistent decisions across domains. In-process calls and selective MongoDB transactions keep those operations understandable. REST remains the browser's business API. The target deployment is Vercel with the Node.js runtime, MongoDB Atlas and the approved managed providers.

Grow this tree one working feature at a time. The route table below expands `app/api` completely. Braces in the tree group sibling paths. A route group such as `(dashboard)` selects a layout without adding a URL segment.

```text
make-my-marriage/
├── docs/
│   ├── PRD.md
│   ├── SYSTEM_DESIGN.md
│   ├── DATABASE_DESIGN.md
│   ├── API_DESIGN.md
│   ├── CODEBASE_ARCHITECTURE.md
│   └── DEVELOPMENT_CONVENTIONS.md
├── public/                         Public application images and icons only
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   ├── error.tsx
│   │   ├── not-found.tsx
│   │   ├── (marketing)/page.tsx
│   │   ├── (auth)/
│   │   │   ├── layout.tsx
│   │   │   └── {signup,login,forgot-password,reset-password}/page.tsx
│   │   ├── (onboarding)/
│   │   │   ├── create-wedding/page.tsx
│   │   │   └── member-invitations/[token]/page.tsx
│   │   ├── (dashboard)/app/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   ├── {events,tasks,expenses,website,livestream}/page.tsx
│   │   │   ├── guests/page.tsx
│   │   │   ├── guests/{invitations,rsvp}/page.tsx
│   │   │   ├── vendors/page.tsx
│   │   │   ├── vendors/discover/page.tsx
│   │   │   ├── photos/page.tsx
│   │   │   ├── photos/qr/page.tsx
│   │   │   ├── settings/page.tsx
│   │   │   └── settings/members/page.tsx
│   │   ├── (public)/
│   │   │   ├── w/[slug]/page.tsx
│   │   │   ├── invite/[token]/page.tsx
│   │   │   └── gallery/[token]/page.tsx
│   │   └── api/                     See HTTP inventory below
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── user.model.ts
│   │   │   ├── session.model.ts
│   │   │   ├── password-reset-token.model.ts
│   │   │   ├── auth.schema.ts
│   │   │   ├── auth.service.ts
│   │   │   └── auth.repository.ts
│   │   ├── wedding/
│   │   ├── members/
│   │   ├── dashboard/
│   │   ├── events/
│   │   ├── tasks/                   Representative feature
│   │   │   ├── components/task-form.tsx
│   │   │   ├── task.types.ts
│   │   │   ├── task.schema.ts
│   │   │   ├── task.service.ts
│   │   │   ├── task.repository.ts
│   │   │   ├── task.model.ts
│   │   │   ├── task.mapper.ts
│   │   │   └── task.service.test.ts
│   │   ├── guests/
│   │   ├── invitations/
│   │   ├── expenses/
│   │   ├── vendors/
│   │   ├── website/themes/{classic,minimal,modern}.tsx
│   │   ├── livestream/
│   │   ├── gallery/
│   │   ├── photos/
│   │   └── email/
│   │       ├── email-job.model.ts
│   │       ├── email-job.service.ts
│   │       ├── email.service.ts
│   │       └── templates/
│   ├── server/
│   │   ├── env.ts
│   │   ├── db/mongoose.ts
│   │   ├── auth/{session,authorization,password,tokens}.ts
│   │   ├── http/{validation,responses,errors,handle-error}.ts
│   │   ├── security/{origin,rate-limit}.ts
│   │   ├── email/resend.ts
│   │   ├── storage/r2.ts
│   │   ├── places/google-places.ts
│   │   └── logger.ts
│   ├── components/{ui,layout}/
│   └── lib/{api-client,dates,money}.ts
├── tests/{integration,e2e,fixtures,helpers}/
├── .env.example                     Placeholder names when first needed
├── .gitignore
├── AGENTS.md
├── README.md
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── package-lock.json
├── postcss.config.mjs
├── tsconfig.json
└── vercel.json                      When scheduling is agreed
```

## Ownership and dependency direction

| Location | Owns |
| --- | --- |
| `app` | URL structure, layouts, rendering, Route Handlers and HTTP translation |
| `modules` | Domain workflows, domain-specific UI, validation, queries and persistence |
| `server` | Server-only infrastructure, request guards, HTTP helpers and provider adapters |
| `components` | Shared accessible controls and app layouts, free of persistence concerns |
| `lib` | Pure shared formatting and small browser-safe utilities, including the HTTP client |
| `tests` | Tests spanning modules, isolated fixtures and browser journeys |

```text
Client UI → same-origin REST handler → access guard + Zod → domain service
Server-rendered read → same access guard → authorized query service
Domain service → scoped repository → model → reused Mongoose connection
Domain service → provider adapter → managed service
Service result → explicit mapper → permitted response fields → UI
```

Use focused functions. Add a repository for repeatable queries and ownership filters, a mapper for a real projection, and an adapter where provider details would leak. Avoid generic CRUD classes. Keep business decisions out of routes, models, components and SDK wrappers.

| Domain | Ownership and handoff |
| --- | --- |
| Auth and members | Auth owns accounts, password resets and sessions. Members owns roles, memberships, invitation acceptance and the last-Admin invariant. Request guards compose auth and membership reads. Low-level password and token utilities never import guards. |
| Wedding | Owns the wedding document, structured location, stable slug and bounded settings. Coordinates creation of the first Admin through the membership module in one transaction. |
| Dashboard | Aggregates scoped reads. Calculate totals from source records. |
| Events and tasks | Events owns active/archive rules. Tasks references an event and a membership through scoped lookups. Use membership IDs for assignment. |
| Guests and invitations | Guests owns the Guest model, capacity, event links, delivery fields and conditional writes. Invitations resolves the stable link, selects permitted event data and coordinates RSVP. There is one RSVP per guest group. No separate guest invitation collection. |
| Expenses and vendors | Expenses records integer INR paise and validates event/vendor ownership. Vendors owns selected records, archive rules and discovery. Resolve external details server-side before saving. |
| Website and livestream | Apply settings through wedding-owned persistence. All themes use the same published projection. Validate YouTube links and embed only supported streams. |
| Gallery and photos | Gallery resolves wedding-level access, upload flags and QR sharing. Photos owns reservations, event associations, storage operations, publication, pagination and deletion. Pass resolved access to photo operations. |
| Email and providers | Email owns templates, delivery policy, jobs, idempotency, claims and retries. Resend handles transport. R2 handles signing and object operations. Places handles external search and details. Adapters translate provider failures without exposing raw responses. |

Call another domain through a narrow exported operation. Keep dependencies one-way. For example, invitations can call guest queries and email delivery. The email worker can use guest persistence operations for eligibility and delivery updates without calling invitation workflows. Coordinate deletion and job cancellation above both repositories. Do not import an entire module through an index file that re-exports client and server code together.

## Server and client boundary

The current layout uses `import "server-only"`. The temporary page renders on the server. There is no client state or private data yet.

- Default pages and layouts to Server Components. Add `"use client"` at the smallest interactive entry point for forms, filters or upload controls. Its runtime imports join the client graph.
- Put `import "server-only"` directly in every private entry point, including services, repositories, Mongoose models, guards, environment readers and provider clients. [Next.js enforces this boundary at build time](https://nextjs.org/docs/app/getting-started/server-and-client-components#preventing-environment-poisoning). A directory name alone offers no protection.
- Share serializable response types, pure values and safe schemas. Use type-only imports from neutral files. Never send a Mongoose document, private configuration, or an unrestricted domain object to a Client Component.
- Keep database and service credentials in validated server configuration. Public invitation URLs use the configured `NEXT_PUBLIC_APP_URL` origin. Keep local, test and production resources isolated.
- Browser mutations go through the REST contract. Server-rendered initial reads may call the same authorized query and mapper without a loopback request. Page redirects are navigation aids. Each server entry point checks access independently.

## Authentication and isolation

1. Normalize account emails. Use an established password hashing library. Signup requires no verification in V1. Create a random opaque token and store the session HMAC in MongoDB. Use an HttpOnly, SameSite=Lax cookie at `/` with Secure in production. Check expiry on access and invalidate the session on logout. TTL cleanup is separate.
2. `requireSession()` permits authenticated onboarding. Creation requires no current membership. Accepting a member invitation checks the token, expiry, matching normalized email and absence of another membership. Create membership and consume the invitation atomically. Reset tokens are expiring and single-use. Reset and member invitation tokens use HMAC-SHA-256, like sessions.
3. `requireWeddingMember()` derives `{ userId, membershipId, weddingId, role }` from the active session, current membership and active wedding. Never accept tenant or role claims from a body, URL or cookie. Removal must take effect on the next protected request. The unique user membership index enforces one wedding per user.
4. `requireAdmin()` protects membership changes and pending invitations. Protect the final Admin against concurrent removals and demotions. Both roles can read the member list and manage ordinary wedding data.
5. Pass the trusted context to each protected operation. Include `weddingId` in every child lookup, mutation, join, count, aggregation and batch status query. Scope the wedding itself by its own ID. Validate related IDs in the same wedding. A foreign resource receives the same 404 as a missing resource.
6. Public routes use separate projections. Return 404 for unpublished websites. Invitation links reveal only their guest group, safe wedding fields and active invited events. A gallery token cannot confer membership or invitation access. Cron uses its own secret.
7. Keep cookie mutations same-origin, validate Origin/Host, bound payloads, apply the endpoint quotas in API §§51 and 99 and the photo amendment, and use no-store for private responses. Token pages also need no-referrer and noindex. Redact secrets, token paths, signed URLs and provider payloads from logs and errors.

### Example request — POST /api/tasks

1. The handler checks the request origin, resolves membership and parses the bounded body with the task Zod schema. Reject server-owned fields.
2. The service validates a current assignee and an active event within the same wedding. It sets defaults and derives `completedAt` from status.
3. The repository writes through the Task model using the trusted wedding ID. The mapper returns only permitted fields, including safe summaries.
4. Return 201 with `{ data }`. The shared error mapper handles invalid input (400), missing session (401), role denial (403), unavailable resources (404), conflicts (409), quotas (429) and sanitized failures. The client refreshes the list on success.

## Planned HTTP inventory

API Design §106 lists 73 method/path pairs. Each has a matching detailed heading in §§11–87. The September 18 clarification adds one download operation, giving 74 operations across 50 paths. **None are implemented here.** A path maps directly to `src/app` plus its segments plus `/route.ts`, converting `:name` to `[name]`. For example, `/api/tasks/:taskId` maps to `src/app/api/tasks/[taskId]/route.ts`. Export each listed method from that file.

| Path | Methods |
| --- | --- |
| `/api/auth/signup` | POST |
| `/api/auth/login` | POST |
| `/api/auth/logout` | POST |
| `/api/auth/me` | GET |
| `/api/auth/forgot-password` | POST |
| `/api/auth/reset-password` | POST |
| `/api/wedding` | POST, GET, PATCH |
| `/api/dashboard` | GET |
| `/api/members` | GET |
| `/api/members/:membershipId` | PATCH, DELETE |
| `/api/members/invitations` | POST, GET |
| `/api/members/invitations/:invitationId` | DELETE |
| `/api/public/member-invitations/:token` | GET |
| `/api/member-invitations/:token/accept` | POST |
| `/api/events` | GET, POST |
| `/api/events/:eventId` | GET, PATCH, DELETE |
| `/api/tasks` | GET, POST |
| `/api/tasks/:taskId` | GET, PATCH, DELETE |
| `/api/guests` | GET, POST |
| `/api/guests/:guestId` | GET, PATCH, DELETE |
| `/api/guests/rsvp-summary` | GET |
| `/api/guests/:guestId/invitation-link` | GET |
| `/api/guests/:guestId/send-invitation` | POST |
| `/api/guests/:guestId/send-reminder` | POST |
| `/api/guests/actions/send-invitations` | POST |
| `/api/guests/actions/send-reminders` | POST |
| `/api/public/invitations/:token` | GET |
| `/api/public/invitations/:token/rsvp` | POST |
| `/api/expenses` | GET, POST |
| `/api/expenses/summary` | GET |
| `/api/expenses/:expenseId` | GET, PATCH, DELETE |
| `/api/vendors` | GET, POST |
| `/api/vendors/from-place` | POST |
| `/api/vendors/:vendorId` | GET, PATCH, DELETE |
| `/api/vendor-discovery/search` | GET |
| `/api/wedding/website` | GET, PATCH |
| `/api/public/weddings/:slug` | GET |
| `/api/wedding/livestream` | GET, PATCH |
| `/api/gallery/settings` | GET, PATCH |
| `/api/gallery/qr` | GET |
| `/api/photos` | GET, POST |
| `/api/photos/upload-url` | POST |
| `/api/photos/:photoId` | DELETE |
| `/api/public/galleries/:token` | GET |
| `/api/public/galleries/:token/photos` | GET, POST |
| `/api/public/galleries/:token/upload-url` | POST |
| `/api/email-batches/:batchId` | GET |
| `/api/email-batches/:batchId/retry-failed` | POST |
| `/api/internal/jobs/email` | POST |
| `/api/photos/:photoId/download` | GET |

### Contract review and decision points

- **Inventory gaps.** The conceptual §105 tree omits the invitation revocation child `[invitationId]` and the optional `retry-failed` child (§86). Both occur in §106. The amended download route is missing from §§105–106. §83 suggests `POST /api/wedding/cover/upload-url` and `POST /api/events/:eventId/cover/upload-url`. Neither has a finalized contract in §106. Agree on issuance and PATCH confirmation before adding either. Guest import is mentioned in PRD §8 but lacks a route and format.
- **Paths and methods.** Use the plural public API names in §§50–51 and 79–82 over the system design's illustrative singular paths. Livestream removal uses PATCH (§72). QR generation can use the URL returned by §84. §87 specifies a protected POST, whereas [Vercel Cron invokes GET](https://vercel.com/docs/schedules/cron-jobs). Agree on the scheduler interface before implementation. Preserve POST until a decision is recorded.
- **Access.** PRD §9.4 restricts administration. API §§21 and 107 allow Managers to read members. Keep pending invitation listing Admin-only under §23 despite its omission from the §97 summary. Enforce membership on private operations even when a heading omits the access label.
- **Sharing.** API §44 and database §43 override general hash-only language for guest invitations. Generate 32 random bytes encoded as base64url, uniquely index the stable secret and exclude it from ordinary reads, CRUD and logs. Only the scoped sharing operation returns the organizer URL.
- **Gallery storage decision, 2026-12-30.** Keep the unique `gallery.tokenHash` index from database §§19–22. To support repeat sharing under API §§17, 73, 84 and 108, also store `gallery.encryptedToken`. Generate 32 random bytes and hash the base64url token with SHA-256. Use AES-256-GCM with a separate server key, a fresh 12-byte IV and the wedding ID as authenticated data. Exclude both fields from ordinary reads, responses and logs. Keep galleries and guest uploads disabled until their milestone. Clarify what published websites may reveal about private galleries (PRD §§9.18–20, API §69). Never infer permission to publish a gallery secret from an enabled flag.
- **Ordering and validation.** Detailed §§34–39 specify newest-first tasks and name-ordered guests with ID tie-breakers, overriding generic examples in §92. Respect event offset requirements and merged time checks (§§30–32). Use `invitedEventIds` for Guest despite shorthand elsewhere. Decide how to map date-only expense input to the database Date. Confirm the bulk selection shape in §47.
- **RSVP.** Enforce capacity and version conditions on writes. Identical repeat responses still consume quota. Resolve token, active wedding and capacity before consuming the invitation counter (20 per 15 minutes), then shared quota (300 per minute). The references to MongoDB rate counters lack a supporting schema in the 13 primary collections. Resolve storage before introducing limits.
- **Organiser photos.** The September 18 notes refine §§75–78 and database §64. Bind the reservation to membership and wedding, upload directly to a staged R2 key, verify metadata and signature, conditionally copy against the inspected ETag and atomically publish a separate final key. Only READY rows appear. Confirm idempotently. Delete the object first, then retain a hidden DELETED tombstone. Use the amended limit of 24 by default and 48 maximum, filter-bound cursor and filtered total. Deletion returns `{ data: { success: true } }`. Guest uploads and cover handling need their own reviewed rules.
- **Delivery.** Keep individual sends immediate. For bulk sends, create one idempotent job per recipient and aggregate progress by wedding and batch. Claim atomically, recover stale claims and bound retries. An emailed invitation, a copied URL and an RSVP represent different events.

## Incremental development and tests

Follow PRD §16. Begin with backend configuration, HTTP errors and an isolated test approach, then implement accounts, wedding creation, members and the dashboard. Follow with planning, guests and delivery, finances and vendors, the website and livestream, then photos and guest sharing. Finish with production readiness. Introduce each provider only when the feature needs it.

Colocate pure service and component tests. Put API/database integration tests in `tests/integration` and user journeys in `tests/e2e`. Test two weddings, both roles, removed members, token misuse, response projections, retries and concurrent writes. Use controlled provider substitutes by default. Live checks require isolated resources and explicit authorization. No test runner or provider is configured yet.
