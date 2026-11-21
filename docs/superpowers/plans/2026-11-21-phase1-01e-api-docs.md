# api-docs (M1.7, sub-lane 01e api-docs) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Concept/demo — not an official MRT Jakarta product; data simulated.

**Goal:** A static Astro Starlight site on :4322 that renders the OpenAPI 3.1 reference (Scalar) and
an AsyncAPI reference from `../platform/contracts`, shows an example for every REST response and
every message, carries guides, shows the disclaimer on every page, and fails its build on an invalid
contract (DOCS-01 … DOCS-06).

**Architecture:** One loader reads `$CONTRACTS_DIR` (default `../platform/contracts`) at build time;
a lint script validates both documents before `astro build`; a model module turns the parsed YAML
into flat lists of REST operations and AsyncAPI messages, which Astro pages render statically
(REST examples, AsyncAPI reference). Scalar (`@scalar/api-reference`, bundled by Vite, no CDN) runs
client-side on one page with the OpenAPI document inlined at build. A Starlight `Banner` override
puts the disclaimer on every page.

**Tech Stack:** Node 26.13.1, pnpm 11.9.0, Astro 7.4.13, @astrojs/starlight 0.43.1,
@scalar/api-reference 1.82.1, lint toolchain identical to platform: @redocly/cli 2.81.0,
@asyncapi/cli 6.3.1 (resolves @asyncapi/parser 3.6.6, @asyncapi/openapi-schema-parser 3.1.0),
ajv 8.20.0 + ajv-formats 3.0.1 (options `{ strict: false, allErrors: true }`), yaml 2.9.1, vitest
5.1.1, @playwright/test 1.65.1, TypeScript 5.9.3 (`@astrojs/check` 0.9.12 needs TS ≤ 6), fonts
`@fontsource/barlow` 5.3.0 + `@fontsource-variable/public-sans` 5.3.0. All exact pins.

**Spec:** `../platform/docs/PRD.md` (DOCS rows, NFR-10, NFR-12…18, NFR-23),
`../platform/docs/DESIGN.md` (Brand, Typography, Disclaimer), `../platform/docs/ARCHITECTURE.md`
(port map, service build contract, standalone modes), `../platform/contracts/README.md`,
`../platform/prompts/01e-frontends.md`.

## Global Constraints

- Disclaimer text verbatim: "Concept/demo — not an official MRT Jakarta product; data simulated."
  Starlight site-wide banner on every page, `--color-sign` `#111721` background, `#FFFFFF` text,
  info icon left, min-height 32 px; fully visible without scrolling at 1280×800 and 1440×900.
- Docs in English (api-docs is not in NFR-09's i18n scope; no ID toggle).
- Never copy or edit contract files; read `$CONTRACTS_DIR` (default `../platform/contracts`).
- No runtime CDN or third-party request: Scalar bundled locally, `withDefaultFonts: false`,
  `telemetry: false`; fonts self-hosted.
- No "official", "real-time data", "live data", "operational" claims outside the disclaimer (NFR-23);
  all values simulated.
- One framework (Astro Starlight); Scalar's internal Vue is a component dependency, not authored code.
  No React, no Go.
- TypeScript strict, named exports (default only where Astro requires).
- Port 4322; `/healthz` answers 200 in the Docker image (busybox-extras httpd, like dashboard).
- Conventional Commits `feat(docs):`, `test:`, `chore:`, `docs:`; check-secrets before every commit;
  push to `main` after each.

## Review Focus

1. Contract `$ref` chains (response `$ref` → `components/responses`, message `$ref` →
   `components/messages`, payload `$ref` → `./openapi.yaml#/components/schemas/X`) — a missed hop
   shows "no example". Pinned by Task 3 counting examples on the real contracts.
2. Scalar renders client-side: an empty page passes the static build. Pinned by the Task 4
   Playwright test that waits for every path text.
3. `CONTRACTS_DIR` missing or wrong path (fresh clone without `platform`): build must exit
   non-zero with a message naming the path, not a stack trace from Astro. Pinned in Task 2.
4. Banner on non-content pages (Scalar page, 404): must still carry the disclaimer. Pinned by Task 1/4
   Playwright tests over every route in the sitemap plus `/404`.
5. Guide commands drift from reality (renamed make target, wrong port). Pinned by Task 6 test that
   cross-checks make targets against `../platform/Makefile` and ports against the port map.

---

### Task 1: Starlight scaffold, design tokens, disclaimer banner (DOCS-06)

**Files:**
- Create: `package.json`, `pnpm-lock.yaml`, `astro.config.mjs`, `tsconfig.json`,
  `src/content.config.ts`, `src/content/docs/index.mdx`, `src/components/Banner.astro`,
  `src/styles/tokens.css`, `playwright.config.ts`, `e2e/disclaimer.spec.ts`, `vitest.config.ts`
- Modify: `.gitignore` (add `test-results/`, `playwright-report/`)

**Interfaces:**
- Produces: `DISCLAIMER` (exact string) exported from `src/disclaimer.ts`; Banner override
  registered as `components: { Banner: './src/components/Banner.astro' }`; scripts `dev` (port
  4322), `build`, `preview` (port 4322), `test` (vitest), `e2e` (playwright), `typecheck`
  (`astro check`).

- [ ] **Step 1:** Write `e2e/disclaimer.spec.ts`: for viewports 1280×800 and 1440×900, for every
  URL in `dist/sitemap-0.xml` (fallback list `['/']` before sitemap exists) plus `/404`, the element
  `[data-testid=disclaimer]` has text equal to `DISCLAIMER`, `boundingBox().y + height <= viewport.height`,
  background `rgb(17, 23, 33)`. Playwright `webServer`: `pnpm build && pnpm preview`.
- [ ] **Step 2:** Run `pnpm e2e` → FAIL (no site).
- [ ] **Step 3:** Scaffold Astro + Starlight (title "MRT 3D Station Simulation — API docs",
  sitemap via `site: 'http://localhost:4322'`), tokens from DESIGN (brand/neutral table, Barlow
  headings, Public Sans body, map `--sl-color-accent` to `--color-primary`), Banner override always
  rendering `DISCLAIMER` with an inline info SVG and `data-testid="disclaimer"`, home page
  explaining what the site documents (simulated data wording).
- [ ] **Step 4:** `pnpm e2e` → PASS; `pnpm typecheck` → 0 errors.
- [ ] **Step 5:** check-secrets, commit `feat(docs): scaffold Starlight site with disclaimer banner`, push.

### Task 2: Contract loader and lint gate (DOCS-04)

**Files:**
- Create: `src/contracts/load.ts`, `scripts/lint-contracts.ts`, `redocly.yaml`,
  `test/lint-contracts.test.ts`, `test/load.test.ts`
- Modify: `package.json` scripts: `lint-contracts`: `node scripts/lint-contracts.ts`;
  `build`: `pnpm lint-contracts && astro build`

**Interfaces:**
- Produces: `contractsDir(): string` (env `CONTRACTS_DIR` or `../platform/contracts`, resolved
  absolute); `loadContracts(dir?: string): { openapi: OpenApiDoc; asyncapi: AsyncApiDoc; dir: string }`
  (throws `ContractsNotFoundError` naming the path); `lintContracts(dir: string): Promise<string[]>`
  (empty = valid) exported from `scripts/lint-contracts.ts`; `AJV_OPTIONS` exported from
  `scripts/check-asyncapi-examples.ts`; CLI exits 1 and prints each problem.

Owner addition (2026-11-21): the lint toolchain must not drift from platform's.

- [ ] **Step 1:** Tests: (a) real contracts → `lintContracts` returns `[]`; (b) temp copy with
  `components.schemas.Snapshot.properties.seq.type` set to `"integr"` → non-empty, and
  `node scripts/lint-contracts.ts` with `CONTRACTS_DIR=<tmp>` exits non-zero; (c) temp copy where an
  AsyncAPI `delta` example payload drops a required field → non-empty; (d) temp copy with a broken
  asyncapi structure (channel `address` number) → non-empty; (e) missing dir → exits non-zero, stderr
  contains the path.
  `test/lint-drift.test.ts` (skipped with a printed notice when `../platform` is absent; CI always
  checks it out): devDependency versions of `@redocly/cli`, `@asyncapi/cli`, `ajv`, `ajv-formats`
  equal `../platform/package.json`; resolved `@asyncapi/parser` and
  `@asyncapi/openapi-schema-parser` versions in `pnpm-lock.yaml` equal those in
  `../platform/pnpm-lock.yaml`; `redocly.yaml` deep-equals `../platform/redocly.yaml`;
  `AJV_OPTIONS` deep-equals the object literal passed to `new Ajv(...)` in
  `../platform/tools/check-asyncapi-examples.ts`.
- [ ] **Step 2:** `pnpm test` → FAIL.
- [ ] **Step 3:** Implement the same three checks as platform's `make lint-contracts`:
  `redocly lint <dir>/openapi.yaml --config redocly.yaml`;
  `asyncapi validate <dir>/asyncapi.yaml --fail-severity warn` (with `CI=true` and an analytics
  config file in `node_modules/.asyncapi-analytics` so it never prompts or phones home);
  `scripts/check-asyncapi-examples.ts` (same algorithm as platform's tool, reimplemented in this repo
  because the Docker build only receives the `contracts` context).
- [ ] **Step 4:** `pnpm test` → PASS; `CONTRACTS_DIR=/nonexistent pnpm build` exits non-zero.
- [ ] **Step 5:** Commit `feat(docs): fail the build on an invalid contract`, push.

### Task 3: Contract model

**Files:**
- Create: `src/contracts/model.ts`, `test/model.test.ts`

**Interfaces:**
- Consumes: `loadContracts()`.
- Produces:
  - `type Example = { name: string; summary?: string; value: unknown }`
  - `type RestOperation = { method: string; path: string; operationId: string; summary: string; tag: string; requestExamples: Example[]; responses: { status: string; description: string; examples: Example[] }[] }`
  - `listOperations(openapi): RestOperation[]` (contract order; follows `components/responses` refs;
    `example` → one `Example` named `default`, `examples` map → one each)
  - `type AsyncMessage = { key: string; name: string; title: string; summary: string; schemaName: string; schema: object; channels: { id: string; address: string | null; protocol: string }[]; operations: { id: string; action: 'send' | 'receive' }[]; examples: Example[] }`
  - `listMessages(asyncapi, openapi): AsyncMessage[]` (one entry per `components/messages` key; a
    message used on several channels lists all of them; `schema` = the openapi component with local
    `#/components/schemas` refs left as names)

- [ ] **Step 1:** Tests on real contracts: 15 operations; `getHealth` first; `injectIncident`
  has ≥ 2 request examples; every operation's every response has ≥ 1 example; 12 messages with keys
  `snapshot, delta, setSpeed, pause, resume, jump, setDayType, injectIncident, clearIncident, reset, commandAck, commandReject`;
  `snapshot` channels include `stream` (address `/api/v1/stream`) and `events`; every message has
  ≥ 1 example; `delta.schemaName === 'Delta'`.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(docs): build a flat model of the contracts`, push.

### Task 4: OpenAPI reference with Scalar + REST examples (DOCS-01, DOCS-05)

**Files:**
- Create: `src/pages/reference/rest.astro` (Scalar, `StarlightPage` with `template: 'splash'`),
  `src/scripts/scalar.ts`, `src/pages/reference/rest-examples.astro`,
  `src/components/ExampleBlock.astro`, `e2e/rest-reference.spec.ts`, `test/dist-rest.test.ts`
- Modify: `astro.config.mjs` sidebar (Reference group)

**Interfaces:**
- Consumes: `listOperations`, `loadContracts`.
- Produces: `ExampleBlock` props `{ title: string; value: unknown }` rendering pretty JSON in a
  `<pre data-example>`; anchors `#op-<operationId>` on rest-examples.

- [ ] **Step 1:** Tests: Playwright — `/reference/rest/` at 1280×800 and 1440×900: after Scalar
  mounts, the disclaimer EN line is inside the viewport, not covered (`elementFromPoint` at its centre
  is inside the banner) and not pushed below the fold by Scalar's sticky header/sidebar; same check
  for `/reference/rest-examples/`. Then, after Scalar
  mounts, text for every `path` from `listOperations`; no request leaves `localhost` (collect
  `page.on('request')` hosts). Vitest on `dist/reference/rest-examples/index.html`: for every
  operation an element `#op-<operationId>` exists, containing `<method> <path>` and one
  `[data-example]` per request example and per response example (count equals model).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Scalar: inline the OpenAPI YAML as `data-spec` / JSON script tag; client script
  `createApiReference(el, { content, withDefaultFonts: false, telemetry: false, hideClientButton: false, layout: 'modern', theme: 'none' })`
  with `@scalar/api-reference/style.css`; tokens mapped to Scalar CSS vars. REST examples page lists
  operations by tag with request and per-status examples.
- [ ] **Step 4:** PASS (`pnpm build && pnpm test && pnpm e2e`).
- [ ] **Step 5:** Commit `feat(docs): render the OpenAPI reference with Scalar`, push.

### Task 5: AsyncAPI reference (DOCS-02, DOCS-05)

**Files:**
- Create: `src/pages/reference/stream.astro`, `src/components/SchemaTable.astro`,
  `test/dist-asyncapi.test.ts`

**Interfaces:**
- Consumes: `listMessages`, `ExampleBlock`.
- Produces: page `/reference/stream/` with sections `#msg-<key>`; intro per channel (WebSocket
  stream, AMQP events exchange `mrt3d.events`, command queue `mrt3d.commands`, replies) using the
  channel `description` from the contract; `SchemaTable` props `{ schema: object }` rendering
  property, type, required, description (one level; `$ref` shown as the schema name linking to the
  Scalar page's model anchor).

- [ ] **Step 1:** Playwright: `/reference/stream/` disclaimer visible and uncovered at 1280×800
  and 1440×900 (same helper as Task 4, `e2e/helpers.ts` `expectDisclaimerAboveFold(page)`).
  Test on dist HTML: a `#msg-<key>` section per message (12), each with its title,
  every channel address, and one `[data-example]` per example (count equals model); page contains
  the stream rules text from the contract (`seq`).
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(docs): render the AsyncAPI stream and command reference`, push.

### Task 6: Guides (DOCS-03)

**Files:**
- Create: `src/content/docs/guides/getting-started.md`, `architecture.md`, `mock-modes.md`,
  `demo-controls.md`; `test/guides.test.ts`

Content facts (from platform docs, no new claims): `make up` / `make down` / `make ps` /
`make demo-reset` / `make lint-contracts` in `platform`; port map (8080, 8081, 4321, 4322, 5173,
5174, 5672/15672, 5432); `docker compose` profiles; standalone modes table; api replay mode via
`REPLAY_FIXTURE` (controls → 409 `replay_mode`); dashboard `pnpm dev:mock`; this site `pnpm dev`;
demo controls as `curl` against `http://localhost:8080/api/v1/control/*` using the contract's own
request examples (speed, pause, resume, jump, day-type, incidents inject/clear, reset); status
mapping 400/404/409/422/503/504; architecture text diagram (simulator → RabbitMQ → api → WebSocket).
Viewer mock mode: one sentence that the viewer plays the same fixture (VIEW-13) and its README has the command; no TODO text in docs. Real viewer content is a handoff follow-up after M1.6.

- [ ] **Step 1:** Test: four pages exist in dist; every fenced `sh` block line starting with
  `make <target>` names a target present in `../platform/Makefile` `.PHONY`; every
  `localhost:<port>` is in the port map; every `curl … /api/v1/<path>` matches a contract path +
  method; every `curl` JSON body validates against the operation's request schema (ajv).
- [ ] **Step 2:** FAIL. **Step 3:** write guides. **Step 4:** PASS.
- [ ] **Step 5:** Commit `docs: add getting started, architecture, mock and demo guides`, push.

### Task 7: Docker, CI, README/SETUP, NFR-23 scan

**Files:**
- Create: `Dockerfile`, `.dockerignore`, `httpd.conf`, `public/healthz`, `test/copy.test.ts`
- Modify: `.github/workflows/ci.yml`, `README.md`, `SETUP.md`, `CLAUDE.md` (commands no longer
  "planned")

- [ ] **Step 1:** `test/copy.test.ts`: in all `dist/**/*.html` text (excluding the disclaimer
  element), no match for `/\bofficial\b|\bresmi\b|real-time data|live data|operational use/i`.
  `public/healthz` served → `dist/healthz` exists.
- [ ] **Step 2:** Dockerfile: `node:26.13.1-alpine3.23` build stage, `npm i -g pnpm@11.9.0`,
  `COPY --from=contracts . /contracts`, `ENV CONTRACTS_DIR=/contracts`, `pnpm build`;
  `alpine:3.23.3` + busybox-extras httpd on 4322 serving `/www`. Skip `redocly.yaml` equality test
  when platform is absent (already in Task 2).
- [ ] **Step 3:** Verify: `cd ../platform && COMPOSE_PROFILES=api-docs docker compose up -d --build --wait`
  → healthy; `curl -fsS localhost:4322/healthz`; `curl -fsS localhost:4322/reference/rest/`.
- [ ] **Step 4:** CI: checkout api-docs + platform (`PLATFORM_READ_TOKEN`, pinned action SHAs as in
  dashboard), pnpm install, typecheck, test, check-secrets, build, playwright e2e.
- [ ] **Step 5:** Commit `chore: add Dockerfile, CI and setup docs`, push.

### Task 8: Acceptance and handoff

- [ ] Full run: `pnpm build && pnpm test && pnpm e2e`; DOCS-04 manual: break a schema in a temp copy
  → `CONTRACTS_DIR=<tmp> pnpm build` exits non-zero; compose healthy; screenshots at both viewports.
- [ ] Write `docs/acceptance/2026-11-21-m1.7-api-docs.md` with outputs; commit, push.
- [ ] Print PROGRESS entry + next prompt (handoff block) for the owner. Follow-up listed there:
  when viewer M1.6 lands, give the mock-modes guide real viewer content (command, URL, fixture).
