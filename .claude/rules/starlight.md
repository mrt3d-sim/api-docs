# Astro Starlight rules

- Astro Starlight is the only framework; Scalar is used as a component for OpenAPI, not a second framework.
- TypeScript strict; named exports (default exports only where Astro requires them, e.g. pages).
- Contracts are read from `contracts/`: synced copies whose source stays in `../platform/contracts` (decision 166). Never edit them here; change `platform`, then `pnpm sync:upstream`; CI fails on drift (sha256). Validate before build; invalid contract fails the build (DOCS-04).
- Every OpenAPI operation and AsyncAPI message must render with an example payload (DOCS-05).
- Disclaimer bar (Starlight `Banner` override) fixed at the bottom of the viewport, one line, 32 px at every width down to 360 px (decisions 131, 142): "Concept/demo — not an official MRT Jakarta product; data simulated." (DOCS-06), one line in the page's language only (ID "Konsep/demo — bukan produk resmi MRT Jakarta; data disimulasikan.", decision 147). Once per page, same text and tokens as DESIGN.md.
- Guides live in `src/content/docs/`; commands in guides must be copy-paste runnable (DOCS-03).
- Docs in two languages (decision 147): Indonesian at the root, English under `/en/`; guide pages in both; the generated reference may stay English with an Indonesian note. Do not describe real or live data; everything is simulated.
- Only `window.sharePref` in `ThemeProvider.astro` writes the cookie of all apps (580), and the inline head script names no `localhost` address and no decision number.
- Colours, type and spacing come from `src/styles/tokens.css` only (synced, never edited). Font: Archivo.
- Wrap every table in `<div class="table-scroll" role="region" aria-label="..." tabindex="0">`.
