# Make My Marriage project status

**Last updated 2026-12-30** · **Phase 1 — Foundation in progress** ([PRD §16](PRD.md#16-product-release-strategy))

**Authentication development is complete.** The next milestone is [Wedding Creation and Onboarding](PRD.md#92-wedding-creation). Production email delivery and database verification remain open.

Visitors can explore the public homepage, create an account and sign in. Sessions survive refreshes. Signed-in visitors skip Login and Signup and can log out from the homepage on desktop or mobile. Password recovery works with a simulated development mailbox. The wedding workspace preview and the celebration card on Login use sample data.

## Milestone history

| Date | Milestone | What works | Verification and Git status |
| --- | --- | --- | --- |
| 2026-12-28 | Project scaffold | Next.js App Router, strict TypeScript, Tailwind CSS, ESLint and npm scripts. Added the initial app shell and product and engineering documents. | Local startup verified. Committed in `74e162a`. |
| 2026-12-29 | Public homepage | Responsive `/` with workspace and guest previews, mobile navigation, local imagery and fonts, scroll animations and reduced-motion support. | Compared with Stitch and checked desktop and mobile layouts. Committed in `240fd4c`. |
| 2026-12-29 | Signup | Homepage **Start Planning** links open `/signup`. The form and `POST /api/auth/signup` validate input, create a user and session together, and set an HttpOnly cookie. The latest [Signup design](designs/README.md#signup) adds a desktop wedding portrait and keeps the mobile form in one column. | Verified in Chromium and on development Atlas. Included in the authentication commit. |
| 2026-12-29 | Login | Homepage **Sign In** and Signup link to `/login`. The [Sign In design](designs/README.md#login) shares Signup’s form, fields, branding and motion. `POST /api/auth/login` verifies credentials, checks membership and starts a fresh session. | Verified in Chromium and on development Atlas. Included in the authentication commit. |
| 2026-12-29 | Current user and Logout | `GET /api/auth/me` returns the current user and optional wedding context. The homepage checks the session on the server. `POST /api/auth/logout` revokes the current session and clears its cookie. | Verified in Chromium and on development Atlas. Included in the authentication commit. |
| 2026-12-30 | Password recovery | Login opens [Forgot Password](designs/README.md#password-recovery). The two recovery endpoints support an email link, a password change and revocation of all sessions for the account. | Verified with a simulated mailbox. Included in the recovery and guards commit. |
| 2026-12-30 | Authentication guards and redirects | Shared server guards verify sessions, active wedding membership and Admin access. Signup and Login use an allowlist of homepage destinations. | Verified offline. Included in the recovery and guards commit. |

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
- **Limits** — There are no private wedding pages or wedding APIs yet. Public wedding sites, invitation, RSVP and gallery routes are also pending. Their future entry points must apply the appropriate member or independent guest checks. No live database was used for this milestone.

## Next milestone — Wedding Creation and Onboarding

1. Prompt signed-in users without a wedding membership for the bride’s name, groom’s name, wedding date and location.
2. Implement [`POST /api/wedding`](API_DESIGN.md#17-wedding-creation). Create the wedding and its first Admin membership in one transaction. Enforce one wedding per user even for concurrent submissions.
3. Update authentication redirects as destinations become available. Wedding Members and the dashboard shell follow in Phase 1.

## Authentication release checks

- Verify the updated Login transaction, password reset, session revocation and reset-token indexes on a transaction-capable database. The earlier Atlas checks covered the previous Login implementation.
- Approve and verify a zero-cost production email transport, including delivery failures and retries. Review shared rate limits before running multiple instances.
