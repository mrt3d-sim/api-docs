# Astro Starlight rules

- Astro Starlight is the only framework; Scalar is used as a component for OpenAPI, not a second framework.
- TypeScript strict; named exports (default exports only where Astro requires them, e.g. pages).
- Contracts are read from `../platform/contracts`; never duplicate them. Validate before build; invalid contract fails the build (DOCS-04).
- Every OpenAPI operation and AsyncAPI message must render with an example payload (DOCS-05).
- Site-wide banner (Starlight component override) shows: "Concept/demo — not an official MRT Jakarta product; data simulated." (DOCS-06). Once per page, same text and tokens as DESIGN.md.
- Guides live in `src/content/docs/`; commands in guides must be copy-paste runnable (DOCS-03).
- Docs in English. Do not describe real or live data; everything is simulated.
- Colours, type and spacing come from `src/styles/tokens.css` only (synced, never edited). Font: Archivo.
- Wrap every table in `<div class="table-scroll" role="region" aria-label="..." tabindex="0">`.
