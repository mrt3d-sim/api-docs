# api-docs

## Purpose

Static documentation site for the MRT Jakarta 3D station simulation: renders the OpenAPI 3.1 and
AsyncAPI contracts from `../platform/contracts`, plus guides and example payloads. Concept/demo — not an official MRT Jakarta product; data simulated.

## Stack

- **Astro Starlight** (the one main framework) with the **Scalar** component for the OpenAPI reference.
- TypeScript strict, pnpm, Node LTS. Static build; no backend, no Go (NFR-16).
- Port 4322 in the local stack (ARCHITECTURE port map).

## Commands

All planned — Phase 1 (no product code exists yet):

```bash
pnpm install        # planned — Phase 1
pnpm dev            # planned — Phase 1: dev server on :4322
pnpm lint-contracts # planned — Phase 1: validate ../platform/contracts, non-zero on invalid (DOCS-04)
pnpm build          # planned — Phase 1: runs lint-contracts first, then static build
pnpm test           # planned — Phase 1: checks every path/message and example is rendered
bash ../platform/scripts/check-secrets.sh .   # available now; run before every commit
```

## Contracts

- Source of truth: `../platform/contracts` (single OpenAPI 3.1 + AsyncAPI documents, PLAT-04; ADR 0010).
  Never copy or edit contract files here; change them in `platform` first.
- Mock / standalone mode: static build, no backend needed (ARCHITECTURE standalone table, `proposed`).
  Committed copy of the rendered inputs must let the site build without the sibling present.
- Docs: [PRD](../platform/docs/PRD.md), [ARCHITECTURE](../platform/docs/ARCHITECTURE.md),
  [DESIGN](../platform/docs/DESIGN.md) (api-docs banner, DOCS-06),
  [ADR 0003](../platform/docs/decisions/0003-repo-split-and-org.md),
  [ADR 0009](../platform/docs/decisions/0009-i18n-id-first.md),
  [ADR 0010](../platform/docs/decisions/0010-contracts-in-platform.md).

## Rules

- No credentials in any file, prompt, commit or log; no internal MRT hosts, internal systems or internal DB.
- Data only from public https://www.jakartamrt.co.id or cited public sources.
- Disclaimer "Concept/demo — not an official MRT Jakarta product; data simulated." on every page via a Starlight site-wide banner (DOCS-06, NFR-10), visible without scrolling at 1280x800 and 1440x900.
- No official-product impression (NFR-23): nothing implies operational use or real data.
- One framework only (Astro Starlight); Go never in frontend. Docs in English.
- Conventional Commits, one logical change per commit, no `Co-Authored-By`.
- Run `bash ../platform/scripts/check-secrets.sh .` before every commit; push to `main` after each.
- All repos stay private; no deploy or hosting.

## Requirements

Owned (PRD "API docs"):

- DOCS-01 Render OpenAPI 3.1 reference (Scalar) from `../platform/contracts`.
- DOCS-02 Render AsyncAPI reference for WebSocket messages, events, commands.
- DOCS-03 Guides: getting started (`make up`), architecture, mock modes, demo controls.
- DOCS-04 Build fails if a contract is invalid.
- DOCS-05 Example payload for each event, command and REST response.
- DOCS-06 Disclaimer on every page (NFR-10).
- DOCS-07 Station-scoped API (API-14) documented (Phase 2).
- DOCS-08 Line-level API (API-15) documented (Phase 3).

Applicable NFRs: NFR-10 (disclaimer), NFR-12 (data provenance), NFR-13 (no credentials),
NFR-14 (private only), NFR-15 (contract-first, CI drift check), NFR-16 (one framework),
NFR-17 (README + SETUP, runs alone), NFR-18 (CI lint, tests, check-secrets), NFR-23 (no official impression).
