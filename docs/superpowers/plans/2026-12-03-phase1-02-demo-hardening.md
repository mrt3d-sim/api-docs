# api-docs M1.8 demo hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline, owner-chosen in
> `../platform/prompts/02-demo-hardening.md`). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close item A1: the mock-modes guide gives real viewer mock-mode content (command, URL, fixture).

**Architecture:** One guide edit in `src/content/docs/guides/mock-modes.md`, pinned by a new case in
`test/guides.test.ts`. Content comes from viewer README/SETUP and `viewer/scripts/sync-upstream.ts`
(viewer HEAD 5564ca0); no viewer or contract change.

**Tech Stack:** Astro Starlight, vitest, Playwright.

**Spec:** `../platform/prompts/02-demo-hardening.md` (item A1), PRD DOCS-03.

## Global Constraints

- Disclaimer verbatim: "Concept/demo — not an official MRT Jakarta product; data simulated."
- Guide commands copy-paste runnable; fences `sh` or `text` only; localhost ports from the port map
  (viewer 5174).
- No "official", "real-time data", "live data", "operational", "TODO", "coming soon" in guides.
- Docs in English. No contract change. Never `CI=1` with pnpm in this checkout.

## Review Focus

- Viewer section still points to "see the viewer README" instead of giving the command → test asserts
  `pnpm dev:mock` in an `sh` block inside the viewer section and that the pointer sentence is gone.
- URL drift from the viewer port (5174) → test asserts `http://localhost:5174` and `?mockRate=10`.
- Fixture provenance unclear → test asserts the section names `public/mock/bhi-weekday-am-peak.ndjson`
  and `pnpm sync:upstream`.
- Command run from the wrong folder → `sh` block starts with `cd ../viewer`, like the dashboard section.

---

### Task 1: A1 — viewer mock-mode content

**Files:**
- Modify: `src/content/docs/guides/mock-modes.md` (section "viewer mock mode")
- Test: `test/guides.test.ts`

- [ ] **Step 1: Failing test** `it('gives the viewer mock-mode command, URL and fixture')`: slice
  `mock-modes` from `## viewer mock mode` to the next `## ` or end; expect `sh` block lines to include
  `cd ../viewer`, `pnpm install`, `pnpm dev:mock`; text to contain `http://localhost:5174`,
  `http://localhost:5174/?mockRate=10`, `public/mock/bhi-weekday-am-peak.ndjson`, `pnpm sync:upstream`;
  not to match `/see the viewer README/i`.
- [ ] **Step 2:** `pnpm test -- guides` → FAIL on the new case.
- [ ] **Step 3:** Rewrite the section: command block, 5174 URL, `?mockRate=10`, desktop Chrome
  ≥ 1280×800 or ~720 px beside the dashboard, copied fixture path and `pnpm sync:upstream`,
  placeholder scene without `../assets`.
- [ ] **Step 4:** `pnpm test` → PASS.
- [ ] **Step 5:** Full gate: `pnpm typecheck`, `pnpm test`, `pnpm test:dist`, `pnpm e2e`,
  `bash ../platform/scripts/check-secrets.sh .` (with `dist/` absent).
- [ ] **Step 6:** Commit `docs(guides): give real viewer mock-mode steps`, push, CI green on HEAD.

### Task 2: Handoff

- [ ] Write `docs/acceptance/2026-12-03-m1.8-api-docs.md` with output and CI run; commit, push.
- [ ] Print the PROGRESS handoff block for the owner (never commit in `../platform`).
