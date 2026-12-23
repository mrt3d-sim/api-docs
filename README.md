# api-docs

The documentation site for MRT3D Sim's REST API, WebSocket stream, events and commands, its content API, and its sign-in service.

> **Concept/demo — not an official MRT Jakarta product. All operational data is simulated.**

![MRT3D Sim — simulated Bundaran HI station, 3D view; the train's arrival is sped up 3x](https://raw.githubusercontent.com/mrt3d-sim/viewer/main/docs/media/demo-light.gif)

*Simulation recording: a train arrives (sped up 3x), an escalator goes out of service, and the dashboard alert leads to it in 3D (real time, with cuts).*

Read it online: <https://docs.mrt3d.didapatria.com>, in English at <https://docs.mrt3d.didapatria.com/en/>. The simulation itself
is at <https://mrt3d.didapatria.com>.

## What it is

MRT3D Sim is a concept demo that simulates a Jakarta MRT station (Bundaran HI) with trains,
crowds and incidents, and shows it in a 3D viewer and a dashboard. This repo is its API documentation:
a static Astro Starlight site in Indonesian (at `/`) and English (under `/en/`). It has the OpenAPI 3.1 REST
reference (with Scalar), the AsyncAPI reference for the WebSocket stream, events and commands, the gRPC
contract of `auth`, guides, and an example payload for every message. The contracts are rendered as they are, so the docs cannot disagree with the code, and the
build fails when a contract is invalid. Part of the [mrt3d-sim](https://github.com/mrt3d-sim) system,
next to `simulator`, `api`, `viewer`, `dashboard`, `cms`, `auth`, `web` and `assets`.

| | |
| --- | --- |
| ![Home page of the API docs, light theme: sidebar with guides and reference, and a "Where to start" list](docs/media/home-light.webp) | ![REST API reference rendered with Scalar, dark theme: API overview with the hosted server address, status mapping table and the operations sidebar](docs/media/rest-dark.webp) |
| Home, light | REST reference (Scalar), dark |
| ![Stream, events and commands page, light theme: the WebSocket station state stream at its hosted address and the list of messages](docs/media/stream-light.webp) | ![The Indonesian getting-started guide ("Memulai"), dark theme, with the note that its localhost addresses are for a copy on your own machine, and the flag-only language button in the header](docs/media/getting-started-id-dark.webp) |
| Stream, events and commands, light | Getting started in Indonesian, dark |

## Run it

Standalone (static site, no backend, no other repo). Node 24 or newer; `.nvmrc` pins 26.

```bash
git clone https://github.com/mrt3d-sim/api-docs && cd api-docs
pnpm install
pnpm dev          # http://localhost:4322 (--port to change); if it runs in the background, stop it with: pnpm exec astro dev stop
```

The contracts in `contracts/` are synced copies; their source is the private companion repo `platform`, and
CI fails when they differ. `CONTRACTS_DIR` points the site at another folder.

Full stack: `make up` in the private companion repo `platform` (members only). Step-by-step setup is in
[SETUP.md](SETUP.md).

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
| `pnpm dev` | Dev server on http://localhost:4322 (`--port <port>` to change it) |
| `pnpm lint-contracts` | Validate `$CONTRACTS_DIR` (default `contracts/`); non-zero if invalid |
| `pnpm sync:upstream` | Copy the contracts and design tokens from `../platform` and the project mark from `../assets`; `--check` only compares (sha256) |
| `pnpm gen:collections` | Write the Bruno and Postman collections in `collections/` from the OpenAPI contracts |
| `pnpm build` | Lint contracts, then static build into `dist/`; `--force` because Astro's Markdown cache ignores token changes |
| `pnpm preview` | Serve `dist/` on :4322 (`--port <port>` to change it) |
| `pnpm typecheck` | `astro check` |
| `pnpm test` | Unit tests |
| `pnpm test:dist` | Build, then check rendered pages (every path/message, examples, wording) |
| `pnpm e2e` | Build, then Playwright tests on port 4332 (`PW_PORT=<port>` to change it; compose holds 4322) |

## Pages

Indonesian at these paths, English at the same paths under `/en/` (the generated reference stays English, with an
Indonesian note). `?lang=id|en` and `?theme=light|dark|system` from the other apps are applied, kept and stripped. A path
without `/en/` that is opened from outside the site leads to the English page when English was chosen, here or in another app.

- `/` home
- `/guides/getting-started/`, `/guides/architecture/`, `/guides/mock-modes/`, `/guides/demo-controls/`,
  `/guides/sign-in/`
- `/reference/rest/` OpenAPI reference (Scalar)
- `/reference/rest-examples/` REST example payloads
- `/reference/stream/` AsyncAPI reference for WebSocket messages, events and commands
- `/reference/content/`, `/reference/content-examples/` the same two pages for the content API of `cms`. That service
  is separate from the simulation. The container of the landing page reads each new release from it; the browser of a visitor
  calls it only on the feedback page
- `/reference/auth/`, `/reference/auth-examples/` the same two pages for `auth`, the service that handles sign-in
- `/reference/auth-grpc/` the gRPC calls of `auth`, each with the permission it needs. The page is generated from the proto and
  its comments with `buf build`
- `/reference/auth-events/` AsyncAPI reference for the account events of `auth`
- `/openapi.yaml`, `/openapi.json`, the same two files under `/cms/` and `/auth/`, and `/auth/auth.proto`: the contracts, written
  from `$CONTRACTS_DIR` at build time; a build with other service addresses names those as the servers

The pages leave out the contracts' requirement and decision codes (`stripCodes`); the downloads keep them.

## Bruno and Postman collections

`collections/` has every request of the simulation API, the content API and the auth API. Parameters and bodies come from the
examples in the contracts. The responses are on the three example pages of the site. Clone this repo, then import one of the two:

| App | Where | How to import |
| --- | --- | --- |
| Bruno 3 or newer | Folder [`collections/bruno`](collections/bruno) | *Open Collection*, choose the folder, then the environment `local` |
| Postman | File [`collections/postman/mrt3d-sim.postman_collection.json`](collections/postman/mrt3d-sim.postman_collection.json), format v2.1 | *Import*, choose the file. The variables are in the tab *Variables* of the collection |

The variables below are ready for the local stack (`make up` in `platform`). Only `bearer` and `previewKey` are empty.

| Variable | Default | Meaning |
| --- | --- | --- |
| `apiUrl` | `http://localhost:8080` | Address of `api` |
| `cmsUrl` | `http://localhost:8082` | Address of `cms` |
| `authUrl` | `http://localhost:8083` | Address of `auth` |
| `origin` | `http://localhost:5173` | `Origin` header of the `POST` requests of `auth`; must be an app that `auth` allows |
| `webOrigin` | `http://localhost:4321` | `Origin` header of "Send feedback" of `cms`; must be the landing page |
| `bearer` | empty | Access token of an account with `sim.control`, for the control requests. A secret like `previewKey` |
| `previewKey` | empty | The `CMS_PREVIEW_KEY` of your own `cms`, only for "Draft bundle". A secret in Bruno; the Postman format cannot mark one. Never commit a real value |

The control requests change the running simulation: send "Reset the simulation" first. They answer 401 without `bearer`, and 409
while `api` replays a recording. To print a token that is valid for 10 minutes, run this in the folder of `platform`:

```bash
docker compose exec -T auth /auth token mint --login <username>
```

"Send feedback" works as it is in the stack of `make up`: its `cms` has the test keys of Cloudflare Turnstile, the check against
robots. With other keys the token in the example is refused, and without keys `cms` answers 503.

Requests that answer with a redirect do not follow it, so the cookies and the target stay visible.

**gRPC.** The collections have no gRPC requests, but both apps can make one from the proto:

1. Make a new gRPC request to the server `localhost:9083`, without TLS.
2. Import `contracts/auth/proto/mrt3d/auth/v1/auth.proto` and choose the call.
3. Add the metadata `authorization` with the value `Bearer <token>`. The command above prints the token.

The page `/reference/auth-grpc/` lists the permission that each call needs. `/guides/sign-in/` has an example for the command line.

Both collections are generated: never edit them here, run `pnpm gen:collections` after a contract changed. `pnpm test` fails
when a file differs, is missing or is left over.

## Design

The look follows the shared MRT3D Sim design system. Values come only from
`src/styles/tokens.css`, a verbatim copy of `../platform/design/tokens.css`: change it there, then run
`pnpm sync:upstream`. CI fails on drift; the marks in `src/assets/brand/` are compared only where
`../assets` is cloned.

- `src/styles/docs.css` maps the tokens to Starlight `--sl-*`, `src/styles/scalar.css` to Scalar
  `--scalar-*` and `src/styles/code-theme.ts` to the code highlighter.
- The header theme menu (sun / moon / monitor) is the only theme control: `light`, `dark` or `system`
  (default). Scalar follows `data-theme`. A theme change cross-fades over 200 ms.
- Theme and language are one choice for all apps, in the cookie `mrt3d_prefs` of the base domain, for example
  `theme=dark&lang=en`. A choice in a menu writes it, and so do `?theme=` and `?lang=` from another app, which then
  leave the address bar; a page that is only shown does not. It counts before the site's own copy in `localStorage`.
- The brand links back to the landing page (`PUBLIC_WEB_URL`, default http://localhost:4321/) with both
  parameters; the links to the apps in the guides carry them too.
- Archivo is self-hosted from `@fontsource-variable/archivo`.

## Docker

From the sibling clone of the private companion repo `platform` (members only):
`docker compose --profile api-docs up -d --build --wait api-docs` serves the site on
http://localhost:4322 (health check `/healthz`). The image build runs `pnpm build`, so an invalid
contract fails the build. The build arguments `PUBLIC_WEB_URL`, `PUBLIC_DOCS_URL`, `PUBLIC_API_URL`,
`PUBLIC_CMS_URL` and `PUBLIC_AUTH_URL` set the addresses; the defaults are the local ones (see `.env.example`).

CI publishes the image `ghcr.io/mrt3d-sim/api-docs` from green `main`. It takes its domain from `BASE_DOMAIN` when the
container starts; see "Hosting" in [SETUP.md](SETUP.md).

A push to `main` takes about 3 minutes in CI (December 2026). One that changes only documents (this README, `docs/`) skips the
browser tests, the image and publishing. The guides in `src/` are pages of the site, so they count as code.

## Licence

Code: MIT ([LICENSE](LICENSE)). Docs, Markdown and the built site: CC BY 4.0 ([LICENSE-docs](LICENSE-docs)).
Third-party parts keep their own licence: the Archivo font (SIL OFL 1.1, via `@fontsource-variable/archivo`)
and the npm dependencies under theirs.
