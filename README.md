# api-docs

Astro Starlight site (with the Scalar API reference component) that documents the MRT Jakarta
3D station simulation APIs: the OpenAPI 3.1 REST reference, the AsyncAPI reference for WebSocket
messages, events and commands, plus guides and example payloads.

> Concept/demo — not an official MRT Jakarta product; data simulated.

## Why

Contracts live in one place (`../platform/contracts` in the private companion repo `platform`,
members only; ADR 0010). This repo renders them so the
documentation cannot disagree with the code, and fails its build when a contract is invalid.

## How it fits

Part of the `mrt3d-sim` org (eight sibling repos). Public repo; no deploy, no hosting. Consumes
`../platform/contracts` from the private companion repo `platform` (members only; sibling clone
required).
Static build, no backend needed; runs alone (port 4322 in the local stack, compose profile `api-docs`).

## Owned requirement IDs

| ID | Status |
| --- | --- |
| DOCS-01 OpenAPI 3.1 reference (Scalar) | Implemented (Phase 1) |
| DOCS-02 AsyncAPI reference (messages, events, commands) | Implemented (Phase 1) |
| DOCS-03 Guides | Implemented (Phase 1) |
| DOCS-04 Build fails on invalid contract | Implemented (Phase 1) |
| DOCS-05 Example payload for every event, command and REST response | Implemented (Phase 1) |
| DOCS-06 Disclaimer on every page | Implemented (Phase 1) |
| DOCS-07 Station-scoped API | Phase 2 |
| DOCS-08 Line-level API | Phase 3 |

Details in [CLAUDE.md](CLAUDE.md).

## Commands

| Command | What it does |
| --- | --- |
| `pnpm install` | Install dependencies |
| `pnpm dev` | Dev server on http://localhost:4322 |
| `pnpm lint-contracts` | Validate `$CONTRACTS_DIR` (default `../platform/contracts`); non-zero if invalid |
| `pnpm build` | Lint contracts, then static build into `dist/` |
| `pnpm preview` | Serve `dist/` on :4322 |
| `pnpm typecheck` | `astro check` |
| `pnpm test` | Unit tests |
| `pnpm test:dist` | Build, then check rendered pages (every path/message, examples, wording) |
| `pnpm e2e` | Build, then Playwright tests |

## Pages

- `/` home
- `/guides/getting-started/`, `/guides/architecture/`, `/guides/mock-modes/`, `/guides/demo-controls/`
- `/reference/rest/` OpenAPI reference (Scalar)
- `/reference/rest-examples/` REST example payloads
- `/reference/stream/` AsyncAPI reference for WebSocket messages, events and commands

## Docker

From the sibling clone of the private companion repo `platform` (members only):
`docker compose --profile api-docs up -d --build --wait api-docs` serves the site on
http://127.0.0.1:4322 (health check `/healthz`). The image build runs `pnpm build`, so an invalid
contract fails the build.

## Links

Links below point into the private companion repo `platform` (members only).

- [PRD](../platform/docs/PRD.md) · [Architecture](../platform/docs/ARCHITECTURE.md) · [Design](../platform/docs/DESIGN.md)
- [SETUP.md](SETUP.md)

## Licence

Code: MIT (`LICENSE`). Docs, Markdown and generated assets: CC BY 4.0 (`LICENSE-docs`).
Third-party sources keep their own licence. Concept/demo — not an official MRT Jakarta product;
data simulated.

Status: Phase 1 implemented.
