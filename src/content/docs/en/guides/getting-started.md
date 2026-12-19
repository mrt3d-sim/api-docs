---
title: Getting started
description: Start the simulated station stack with make up, open each service, and run this docs site on its own.
---

This guide starts the whole simulation on one machine. Everything it shows is simulated data.

## Before you clone

The whole stack needs the `platform` repository, which is private: only members of the `mrt3d-sim`
organization can clone it. The other eight are public. Without access to `platform` you can still run:

- the [dashboard](https://github.com/mrt3d-sim/dashboard) and the
  [viewer](https://github.com/mrt3d-sim/viewer) in [mock mode](/en/guides/mock-modes/); both carry a copy
  of the recorded fixture
- the [simulator](https://github.com/mrt3d-sim/simulator) with `go run ./cmd/simulator --stdout`
- the [api](https://github.com/mrt3d-sim/api) in replay mode, with the short recording in its repository:
  `go run ./cmd/api --replay testdata/mini.ndjson`
- the [web](https://github.com/mrt3d-sim/web) landing page
- the [cms](https://github.com/mrt3d-sim/cms) with Docker and its own PostgreSQL, as its README shows
- [this docs site](#run-this-docs-site-alone)

## Clone the repositories side by side

`platform` builds every service from `../<repo>`, so all repositories must sit next to each other in
one folder (any folder name works). The model files in `assets` use Git LFS.

```sh
mkdir mrt3d-sim
cd mrt3d-sim
git lfs install
git clone https://github.com/mrt3d-sim/platform.git
git clone https://github.com/mrt3d-sim/simulator.git
git clone https://github.com/mrt3d-sim/api.git
git clone https://github.com/mrt3d-sim/cms.git
git clone https://github.com/mrt3d-sim/web.git
git clone https://github.com/mrt3d-sim/api-docs.git
git clone https://github.com/mrt3d-sim/dashboard.git
git clone https://github.com/mrt3d-sim/viewer.git
git clone https://github.com/mrt3d-sim/assets.git
```

## Prerequisites

- A running Docker daemon with the `docker compose` plugin (the Makefile falls back to `docker-compose`).
  OrbStack works.
- Git with Git LFS: `brew install git git-lfs`.
- Node 24 or newer (`.nvmrc` pins 26) and pnpm at the version in each repository's `packageManager` field
  (api-docs pins 11.9.0): `brew install node pnpm`. Homebrew's Node does not bundle corepack.
- Go, only to run the api outside Docker (see [Mock modes](/en/guides/mock-modes/)).

## Start the stack

Continue in the `mrt3d-sim` folder from the previous step. `make up` builds and starts every service plus RabbitMQ and PostgreSQL, and
exits only when all health checks pass (it waits up to 180 seconds).

```sh
cd platform
make up
make ps
```

`make ps` shows the status of the stack. Read the simulated station once to see that it runs:

```sh
curl -sS http://localhost:8080/api/v1/state
```

To send any request of the api and the cms without writing it yourself, import the
[Bruno or Postman collection](https://github.com/mrt3d-sim/api-docs/tree/main/collections).

The commands below start with `cd ../<repo>`, which works from any of the cloned repositories.

Stop everything with:

```sh
cd ../platform
make down
```

## What starts

All ports are published on `127.0.0.1` only.

<div class="table-scroll" role="region" aria-label="Services and ports" tabindex="0">

| Service | Port | Open |
|---|---|---|
| api | 8080 | REST `/api/v1/*`, WebSocket, `/healthz`, `/readyz` |
| simulator | 8081 | health endpoint only |
| cms | 8082 | content API `/api/v1/*`, `/healthz`, `/readyz` |
| web | 4321 | http://localhost:4321 |
| api-docs | 4322 | http://localhost:4322 |
| dashboard | 5173 | http://localhost:5173 |
| viewer | 5174 | http://localhost:5174 |
| RabbitMQ | 5672 / 15672 | AMQP / management UI at http://localhost:15672 |
| PostgreSQL | 5432 | database |

</div>

`make up` starts an app service only when its repository contains a `Dockerfile`.

## Reset the demo

Return the simulator to the demo start state: seed 42, weekday, 07:35:00, 1x, no incidents.

```sh
cd ../platform
make demo-reset
```

See [Demo controls](/en/guides/demo-controls/) for the individual control calls.

## Run this docs site alone

The site is a static build and needs no backend. It carries its own copies of the contracts:

```sh
cd ../api-docs
pnpm install
pnpm dev
```

The dev server listens on http://localhost:4322. To produce the static site:

```sh
cd ../api-docs
pnpm build
```

`pnpm build` validates the contracts in `contracts/` first and fails when a contract is invalid. The
copies come from `platform`, where you can also validate the originals:

```sh
cd ../platform
make lint-contracts
```

## Next

- [Architecture](/en/guides/architecture/)
- [Mock modes](/en/guides/mock-modes/)
- [Demo controls](/en/guides/demo-controls/)
- [REST API reference](/en/reference/rest/)
- [Content API reference](/en/reference/content/)
