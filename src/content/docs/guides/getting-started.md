---
title: Getting started
description: Start the simulated station stack with make up, open each service, and run this docs site on its own.
---

This guide starts the whole simulation on one machine. Everything it shows is simulated data.

## Clone the repositories side by side

The `platform` repository builds every service from `../<repo>`, so all repositories must sit next
to each other in one folder (any folder name works):

```text
mrt3d-sim/
  platform/   simulator/   api/   web/
  api-docs/   dashboard/   viewer/   assets/
```

## Prerequisites

- A running Docker daemon with the `docker compose` plugin (the Makefile falls back to `docker-compose`).
  OrbStack works.
- Node 26 and pnpm at the version in each repository's `packageManager` field (api-docs
  pins 11.9.0): `brew install node pnpm`. Homebrew Node 26 does not bundle corepack.
- Go, only to run the api outside Docker (see [Mock modes](/guides/mock-modes/)).

## Start the stack

Run these in `platform`. `make up` builds and starts every service plus RabbitMQ and PostgreSQL, and
exits only when all health checks pass (it waits up to 180 seconds).

```sh
cd ../platform
make up
make ps
```

Stop everything with:

```sh
cd ../platform
make down
```

`make ps` shows the status of the stack.

## What starts

All ports are published on `127.0.0.1` only.

<div class="table-scroll" role="region" aria-label="Services and ports" tabindex="0">

| Service | Port | Open |
|---|---|---|
| api | 8080 | REST `/api/v1/*`, WebSocket, `/healthz`, `/readyz` |
| simulator | 8081 | health endpoint only |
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

See [Demo controls](/guides/demo-controls/) for the individual control calls.

## Run this docs site alone

The site is a static build and needs no backend. From the `api-docs` repository:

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

`pnpm build` validates the contracts in `../platform/contracts` first and fails when a contract is
invalid. You can also validate on their own in `platform`:

```sh
cd ../platform
make lint-contracts
```

## Next

- [Architecture](/guides/architecture/)
- [Mock modes](/guides/mock-modes/)
- [Demo controls](/guides/demo-controls/)
- [REST API reference](/reference/rest/)
