# api-docs

Astro Starlight site (with the Scalar API reference component) that documents the MRT Jakarta
3D station simulation APIs: the OpenAPI 3.1 REST reference, the AsyncAPI reference for WebSocket
messages, events and commands, plus guides and example payloads.

> Concept/demo — not an official MRT Jakarta product; data simulated.

## Why

Contracts live in one place (`../platform/contracts`, ADR 0010). This repo renders them so the
documentation cannot disagree with the code, and fails its build when a contract is invalid.

## How it fits

Part of the private `mrt3d-sim` org (eight sibling repos). Consumes `../platform/contracts` (sibling clone required); no backend needed.
Runs alone as a static build (port 4322 in the local stack).

## Owned requirement IDs

DOCS-01 to DOCS-08 (DOCS-07 Phase 2, DOCS-08 Phase 3). Details in [CLAUDE.md](CLAUDE.md).

## Links

- [PRD](../platform/docs/PRD.md) · [Architecture](../platform/docs/ARCHITECTURE.md) · [Design](../platform/docs/DESIGN.md)
- [SETUP.md](SETUP.md)

Status: skeleton only, no product code yet (Phase 1 builds it).
