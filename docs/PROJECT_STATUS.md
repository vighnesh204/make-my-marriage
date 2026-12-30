# Make My Marriage project status

**Last updated 2026-12-30** · **Phase 1 — Foundation in progress** ([PRD §16](PRD.md#16-product-release-strategy))

**[Wedding Creation and Onboarding](PRD.md#92-wedding-creation) is complete on `dev`.** Authentication and wedding creation are complete for Phase 1. The [Phase 1 plan](PRD.md#phase-1-foundation) lists Wedding Members next, followed by the dashboard shell. Deployment remains pending.

Visitors can explore the public homepage, create an account and sign in. Sessions survive refreshes. Signed-in visitors skip Login and Signup and can log out from the homepage on desktop or mobile. Password recovery works with a simulated development mailbox. The homepage preview and Login card use sample data. The signed-in wedding preview, countdown and celebration use the couple’s own details.

## Milestone history

| Date | Milestone | What works | Verification and Git status |
| --- | --- | --- | --- |
| 2026-12-28 | Project scaffold | Next.js App Router, strict TypeScript, Tailwind CSS, ESLint and npm scripts. Added the initial app shell and product and engineering documents. | Local startup verified. Committed in `74e162a`. |
| 2026-12-29 | Public homepage | Responsive `/` with workspace and guest previews, mobile navigation, local imagery and fonts, scroll animations and reduced-motion support. | Compared with Stitch and checked desktop and mobile layouts. Committed in `240fd4c`. |
| 2026-12-29 | Signup | Homepage **Start Planning** links open `/signup`. The form and `POST /api/auth/signup` validate input, create a user and session together, and set an HttpOnly cookie. The latest [Signup design](designs/README.md#signup) adds a desktop wedding portrait and keeps the mobile form in one column. | Verified in Chromium and on development Atlas. Committed in `197a740`. |
| 2026-12-29 | Login | Homepage **Sign In** and Signup link to `/login`. The [Sign In design](designs/README.md#login) shares Signup’s form, fields, branding and motion. `POST /api/auth/login` verifies credentials, checks membership and starts a fresh session. | Verified in Chromium and on development Atlas. Committed in `197a740`. |
| 2026-12-29 | Current user and Logout | `GET /api/auth/me` returns the current user and optional wedding context. The homepage checks the session on the server. `POST /api/auth/logout` revokes the current session and clears its cookie. | Verified in Chromium and on development Atlas. Committed in `197a740`. |
| 2026-12-30 | Password recovery | Login opens [Forgot Password](designs/README.md#password-recovery). The two recovery endpoints support an email link, a password change and revocation of all sessions for the account. | Verified with a simulated mailbox. Committed in `4124c44`. |
| 2026-12-30 | Authentication guards and redirects | Shared server guards verify sessions, active wedding membership and Admin access. Signup and Login use an allowlist of safe destinations. | Verified offline. Committed in `4124c44`. |
| 2026-12-30 | Wedding Creation and Onboarding | The protected [creation form](designs/README.md#wedding-creation-and-onboarding) has a live preview. `POST /api/wedding` creates the wedding and first Admin together. `/celebration` shows saved details and a local-date countdown. | Committed on `dev`. Verified persistence and rollback on development Atlas. Follow-up refinements and all five QA fixes passed offline checks. |

## Signup verification

- **Development database** — Verified account creation, password hashing, session persistence after refresh, cookie flags and indexes on Atlas. Two concurrent requests for the same email produced one account. A forced session write failure rolled back the new user.
- **Latest UI update** — Checked six viewport sizes, validation, password visibility and reduced motion in Chromium. Used simulated responses for loading, error and success states. Type checking, lint, the three original Signup tests and the production build passed.

## Login verification

- **Development database** — Created an isolated account through Signup. Unknown email and incorrect password returned the same 401 error without issuing a cookie or creating a session. Case-insensitive Login returned 200 and a new seven-day session. The stored HMAC matched the browser cookie. Refresh preserved the session.
- **Browser and automated checks** — Verified desktop and mobile navigation, validation, password visibility and reduced motion. Tested throttling and service errors with simulated responses. All seven [authentication tests](../tests/integration/auth.test.mjs), type checking, lint and the production build passed.
- **Verification limits** — The Atlas test account had no wedding. The membership-present response was tested with a substitute. Automatic TTL deletion remains unobserved. Both endpoints still use per-process rate limits.

## Current user and Logout verification

- **Browser and development database** — Used isolated Signup and Login sessions for the same account. Verified the user response, null membership and wedding, signed-in navigation after refresh and mobile Logout. Atlas retained the other session. The revoked cookie returned 401 and a reload showed signed-out navigation.
- **Expiry and invalid sessions** — An expired test session returned 401 while its record was still in Atlas. Logout cleared the stale cookie. Missing, malformed and unknown sessions returned 401. A cross-origin Logout returned 403.
- **Automated checks and limits** — All 11 authentication tests, type checking, lint and the production build passed. Active membership roles, inaccessible weddings and database failures were tested with substitutes. Automatic TTL deletion remains unobserved.

## Password recovery verification

- **Local delivery** — The provider-independent adapter sends HTML and plain text to an in-memory mailbox. No live provider or credentials are configured. Production delivery is disabled.
- **Browser** — Exercised Login navigation, link requests and resends, expiration, password mismatch, reset success, replay rejection and new-password Login in Chromium with isolated substitutes. The old session and old password each returned 401. Checked desktop and mobile layouts against the Stitch references.
- **Automated coverage** — All 15 tests, type checking, lint and the production build passed. Isolated database substitutes exercise expiry before TTL cleanup, single use, concurrent submissions, rollback, generic responses, rate limits, account isolation and sign-in after a password change.
- **Limits** — MongoDB index creation, transactions and concurrent writes have not been verified against a real database for this milestone. No real email was sent.

## Authentication guards and redirects verification

- **Checks** — All 20 tests, type checking, lint and production build passed. The homepage and four authentication pages returned 200 for signed-out requests under `npm run dev`. Production requests with unsafe or repeated destinations redirected signed-in users to `/` with HTTP 307.
- **Navigation** — Chromium verified Signup, Login, signed-in redirects, homepage sections, unsafe destination fallback, refresh and mobile Logout. Recovery remained accessible with an active session. Missing, malformed, unknown and expired sessions returned 401 from `/api/auth/me` and showed signed-out navigation.
- **Authorization** — Offline tests covered accounts without a wedding, two wedding fixtures, Manager and Admin roles, changes to roles and membership, deleted weddings and database outages. The page guard tests substitute Next.js cookies and redirects.
- **Limits** — The guard milestone preceded the first private wedding routes. See the onboarding checks below. Public wedding sites, invitation, RSVP and gallery routes are also pending. Their future entry points must apply the appropriate member or independent guest checks. No live database was used for this milestone.

## Wedding Creation and Onboarding verification

- **Navigation** — Signup and Login default to `/create-wedding`. Existing members proceed to `/celebration`. New users requesting the celebration first return to creation. The homepage opens the protected flow. Archived or unavailable memberships do not grant access or start a redirect loop.
- **Persistence** — The server derives the creator from the session. Unique membership and slug indexes protect concurrent writes. The website starts unpublished. Gallery sharing and uploads stay disabled. The approved [gallery storage decision](CODEBASE_ARCHITECTURE.md) keeps a unique hash and an authenticated encrypted copy under a separate private key.
- **Automated checks** — All 31 tests, type checking, lint and production build passed. [Auth tests](../tests/integration/auth.test.mjs) verify query fields, read counts and authorization. [Wedding tests](../tests/integration/wedding.test.mjs) cover validation, origin, stale account submissions, membership isolation, rollback, duplicate writes, slug collisions, token protection and local date changes across daylight saving transitions. Node still reports `MODULE_TYPELESS_PACKAGE_JSON` when loading TypeScript tests.
- **Browser** — Compared local production pages with Stitch at desktop and mobile widths. Checked 320, 390, 768 and 1280 px, validation focus, draft retention on a failed save, retry, personalized details, reduced motion, repeat visits, Logout, Login, expiry and archived membership.
- **Earlier Atlas verification** — The production build created weddings for three isolated development accounts. A fresh connection confirmed exactly three weddings and three matching ADMIN memberships. Each membership linked its user to the wedding they created. The two-account checks returned only the signed-in wedding even with a foreign ID in the URL or headers. Ordinary Mongoose reads and API responses excluded gallery secrets.
- **Indexes and rollback** — Verified unique database indexes on website slug, gallery token hash, membership user ID and the wedding/user pair, plus indexes on creation time and wedding/role. Three simultaneous submissions for one account returned one 201 and two 409s. The driver recorded three transactional wedding inserts and two aborts. Only one wedding and one Admin membership persisted for that account. A second account with the same names and date received a distinct slug.
- **Earlier Atlas browser checks** — Chromium verified Signup, wedding creation, saved details, refresh, Logout, returning Login and rejection of an expired session before TTL cleanup. The preview and celebration displayed the same local date and countdown.
- **Current offline refinements** — Login and guards check active wedding existence. Current User reads a summary and the celebration reads the overview. One membership lookup distinguishes missing and unavailable records. The countdown follows the selected zone’s date boundary and refreshes when the tab becomes active. These changes were tested using in-memory fixtures only. The Atlas results above predate the refinements.
- **Manual QA follow-up, 2026-12-30** — All five findings (WED-01 through WED-05) were resolved and verified offline in Chromium. A stale form returned 403 without creating a record, and Logout removed the other tab’s private view. Both onboarding pages recovered after simulated database failures. Same-account sign-in restored an expired draft in memory. A different account could not view it. Reload, tab closure and explicit Logout discard the draft. The date field uses one native picker.
- **Scope** — Location is entered manually. Custom cover uploads are deferred to the media milestone.

## Remaining work by milestone

- **Dashboard shell** — Use Screen 17 as the reference. Send returning members directly to the dashboard once it exists. Until then, existing members see the celebration and saved details again.
- **Wedding Members** — Extend authorization tests for Admin and Manager permissions, role changes, removals, the last Admin and cross-wedding access.
- **Integration testing** — Add opt-in automated Atlas tests with isolated accounts and explicit database selection. Keep the default test suite offline.
- **Gallery** — Define secure encryption key backup, recovery and rotation with re-encryption before sharing stable links.
- **Multi-instance deployment** — Introduce shared rate limiting before scaling beyond a single process.
- **Authentication release** — Verify password reset, session revocation after reset and reset-token indexes on a transaction-capable database. Approve a zero-cost production email transport and verify recovery delivery, failures and retries.
