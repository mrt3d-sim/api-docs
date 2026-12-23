# api-docs

## Purpose

Static documentation site for a 3D simulation of an MRT Jakarta station: renders the OpenAPI 3.1 and
AsyncAPI contracts (synced from `../platform/contracts`), plus guides and example payloads. Concept/demo — not an official MRT Jakarta product. All operational data is simulated.

## Stack

- **Astro Starlight** (the one main framework) with the **Scalar** component for the OpenAPI reference.
- TypeScript strict, pnpm, Node 24 or newer (`.nvmrc` pins 26). Static build; no backend, no Go (NFR-16).
- Port 4322 in the local stack (ARCHITECTURE port map).

## Commands

```bash
pnpm install        # install dependencies
pnpm dev            # development server on :4322
pnpm lint-contracts # validate $CONTRACTS_DIR (default contracts/), non-zero on invalid (DOCS-04)
pnpm sync:upstream  # copy contracts and design tokens (../platform) and the project mark (../assets); --check compares (CI)
pnpm gen:collections # write collections/ (Bruno, Postman) from the contracts; run after a contract changed
pnpm build          # runs lint-contracts first, then static build
pnpm typecheck      # astro check
pnpm test           # unit tests
pnpm test:dist      # build, then check dist (every path/message and example rendered, NFR-23 wording)
pnpm e2e            # build, then Playwright on :4332 (PW_PORT=<port> to change; compose holds 4322)
bash ../platform/scripts/check-secrets.sh .   # run before every commit, with dist/ absent
```

## Contracts

- Source of truth: `../platform/contracts` in the private companion repo `platform` (members only;
  OpenAPI 3.1 documents for the simulation API, the content API of `cms` and the auth API of `auth`; AsyncAPI documents
  for the simulation and for the account events of `auth`; the proto of `auth`, read with buf; PLAT-04; ADR 0010, ADR 0014).
  `contracts/` holds synced public copies (decision 166), so the site builds without `platform`. Never edit
  them here: change them in `platform` first, then `pnpm sync:upstream`; CI fails on drift (sha256).
- Mock / standalone mode: static build, no backend needed (ARCHITECTURE standalone table, `proposed`).
- Docs: [PRD](../platform/docs/PRD.md), [ARCHITECTURE](../platform/docs/ARCHITECTURE.md),
  [DESIGN](../platform/docs/DESIGN.md) (api-docs banner, DOCS-06),
  [ADR 0003](../platform/docs/decisions/0003-repo-split-and-org.md),
  [ADR 0009](../platform/docs/decisions/0009-i18n-id-first.md),
  [ADR 0010](../platform/docs/decisions/0010-contracts-in-platform.md).

## Design tokens

- `src/styles/tokens.css` is a verbatim copy of `../platform/design/tokens.css`. Never edit it or redefine a
  token; change it in `platform`, then `pnpm sync:upstream`. No hex colours anywhere else in `src/`.
- Mappings: `src/styles/docs.css` (Starlight), `src/styles/scalar.css` (Scalar), `src/styles/code-theme.ts`
  (code blocks). `test/theme-mapping.test.ts` checks their contrast in both themes.
- One theme control (`src/components/ThemeSelect.astro`), one search, one sidebar; Scalar's own are off.

## Rules

- No credentials in any file, prompt, commit or log; no internal systems, internal hosts or internal DB.
- Data only from public https://www.jakartamrt.co.id, https://bisnis.jakartamrt.co.id or cited public sources.
- Disclaimer "Concept/demo — not an official MRT Jakarta product; data simulated." on every page in a fixed one-line bar at the bottom of the viewport (Starlight `Banner` override; DOCS-06, NFR-10, decisions 131 and 142): once per page, one line in the page language only (ID "Konsep/demo — bukan produk resmi MRT Jakarta; data disimulasikan.", decision 147), 32 px high and never wrapped or truncated down to 360 px, visible without scrolling at 1280x800, 1440x900 and 390x844.
- No official-product impression (NFR-23): nothing implies operational use or real data.
- One framework only (Astro Starlight). Go in simulator and api; Rust in cms and auth (decision 223); neither here. Docs in Indonesian and English (decision 147).
- Conventional Commits, one logical change per commit, no `Co-Authored-By`.
- Changes reach `main` by a pull request (owner, 2026-12-24), which replaces "push to `main`" in older rules: one branch per topic; `gh pr create --assignee @me` with what, why, evidence and before/after; an independent reviewer agent comments and its findings are mended; with green CI a merge commit, then the branch is deleted. Small useful PRs, never a force-push; on conflicts merge `main` into the branch.
- Run `bash ../platform/scripts/check-secrets.sh .` before every commit.
- Public repo. CI publishes the image of green `main` to GHCR; the hosted stack is in `platform/deploy` (ADR 0015). `platform` is the private companion repo (members only).

## Requirements

Owned (PRD "API docs"):

- DOCS-01 Render OpenAPI 3.1 reference (Scalar) from the synced contracts.
- DOCS-02 Render AsyncAPI reference for WebSocket messages, events, commands.
- DOCS-03 Guides: getting started (`make up`), architecture, mock modes, demo controls.
- DOCS-04 Build fails if a contract is invalid.
- DOCS-05 Example payload for each event, command and REST response.
- DOCS-06 Disclaimer on every page (NFR-10).
- DOCS-07 Station-scoped API (API-14) documented (Phase 2).
- DOCS-08 Line-level API (API-15) documented (Phase 3).

Applicable NFRs: NFR-10 (disclaimer), NFR-12 (data provenance), NFR-13 (no credentials),
NFR-14 (public, hosted), NFR-15 (contract-first, CI drift check), NFR-16 (one framework),
NFR-17 (README + SETUP, runs alone), NFR-18 (CI lint, tests, check-secrets), NFR-23 (no official impression).
