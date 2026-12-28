# Make My Marriage

A shared workspace for couples and families planning an Indian wedding. The product will bring events, tasks, invitations, guest responses, expenses, vendors and private photos together around one wedding.

**Current status — foundation only.** The home page at `/` verifies the application shell and brand styling. Authentication, business screens, API handlers, database access, tests and external integrations are planned. This scaffold needs no accounts, environment variables, database or provider credentials.

## Stack and prerequisites

Next.js 16 App Router, React 19, strict TypeScript 6, Tailwind CSS 4 via PostCSS, ESLint and npm. The application uses one Next.js project with `@/*` mapped to `src/*`. The lockfile records exact resolved versions.

Use a supported Node.js release and npm. This setup was verified with Node.js 26.13.0 and npm 11.20.0. Use those versions to reproduce the local toolchain. The first clean install needs access to the npm registry or a populated package cache.

## Local development

From the repository root, install the locked dependencies once and start the development server.

```sh
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) or the local URL printed by Next.js. Expect the Make My Marriage heading, Wedding Workspace label and initialization message. Stop the server with Ctrl+C.

On Windows, `npm.cmd` can be used in place of `npm` in PowerShell. No global project packages are required.

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run typecheck` | Generate route types, then check TypeScript without emitting JS |
| `npm run lint` | Run ESLint with Next.js Core Web Vitals and TypeScript rules |
| `npm run build` | Create the production build in `.next/` |
| `npm run start` | Serve an existing production build locally |

## Repository layout

```text
docs/                         Product and engineering references
public/                       Empty static asset directory, optional on a fresh checkout
src/app/
  (marketing)/page.tsx        Temporary homepage
  layout.tsx                  Document shell and metadata
  globals.css                 Light-only Tailwind theme, typography and focus styles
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

Instrument Serif and Manrope are font-family preferences. The page falls back to local system fonts, without requesting external font files. Next.js generates `next-env.d.ts` and route declarations locally.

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
3. Run `npm run typecheck`, `npm run lint` and `npm run build`. Verify affected pages locally. There is no automated test runner yet.
4. Review the diff, new files and dependency changes. Keep secrets and generated output out of Git. Keep the lockfile alongside dependency changes.
