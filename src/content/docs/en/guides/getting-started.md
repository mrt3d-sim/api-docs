---
title: Getting started
description: Start the simulated station stack with make up, open each service, and run this docs site on its own.
---

This guide starts the whole simulation on one machine. Everything it shows is simulated data. To look at it without
installing anything, open https://mrt3d.didapatria.com in a browser; watching needs no account.

## Before you clone

The whole stack needs the `platform` repository, which is private: only members of the `mrt3d-sim`
organization can clone it. The other nine are public. Without access to `platform` you can still run:

- the [dashboard](https://github.com/mrt3d-sim/dashboard) and the
  [viewer](https://github.com/mrt3d-sim/viewer) in [mock mode](/en/guides/mock-modes/); both carry a copy
  of the recorded fixture
- the [simulator](https://github.com/mrt3d-sim/simulator) with `go run ./cmd/simulator --stdout`
- the [api](https://github.com/mrt3d-sim/api) in replay mode, with the short recording in its repository:
  `go run ./cmd/api --replay testdata/mini.ndjson`
- the [web](https://github.com/mrt3d-sim/web) landing page
- the [cms](https://github.com/mrt3d-sim/cms) with Docker and its own PostgreSQL, as its README shows
- the [auth](https://github.com/mrt3d-sim/auth) service the same way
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
git clone https://github.com/mrt3d-sim/auth.git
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
- Go, only to run the api or the simulator outside Docker (see [Mock modes](/en/guides/mock-modes/)).

## Start the stack

Continue in the `mrt3d-sim` folder from the previous step. `make up` builds and starts every service plus RabbitMQ and PostgreSQL, and
exits only when all health checks pass (it waits up to 180 seconds).

```sh
cd platform
make up
make ps
```

The first time, `make up` also fills the empty cms with the content of the landing page, from
`web/src/content/bundle.json`. It does so once: a draft or a release that is there is never changed.

Each service has its own role in PostgreSQL and its own user in RabbitMQ; there is no guest login. `make up` makes their keys
once and writes them to the file `.env` in `platform`. Git ignores that file. Start the stack with `make up`, not with
`docker compose up`, because only `make up` prepares the roles and users.

`make ps` shows the status of the stack. Read the simulated station once to see that it runs:

```sh
curl -sS http://localhost:8080/api/v1/state
```

To send any request of the api, the cms and auth without writing it yourself, import the
[Bruno or Postman collection](https://github.com/mrt3d-sim/api-docs/tree/main/collections).

The commands below start with `cd ../<repo>`, which works from any of the cloned repositories.

Stop everything with:

```sh
cd ../platform
make down
```

## Make the first account

Watching the simulation needs no account. The live controls and the admin do, and there is no sign-up page. Make
your own account once, with your username instead of `me`:

```sh
cd ../platform
docker compose exec auth /auth user create --login me --role owner
```

The command asks for the credentials twice and shows nothing while you type; they need at least 15 characters.
Then press "Sign in" in the dashboard, or open the admin at http://localhost:8082. The viewer, the landing page and this
site [have no sign-in button](/en/guides/sign-in/#where-the-sign-in-shows). Use `localhost` in every address, not `127.0.0.1`: the sign-in belongs to the name.

Other people get an account from you, as an invitation in the admin. The mail stays on this machine; read it at
http://localhost:8025. See [Sign-in and permissions](/en/guides/sign-in/).

### The signing key

`auth` signs every token, also the ones for scripts. The compose file of `platform` sets `AUTH_DEV_MODE` to `true`, because the
stack is for one machine: without a key, `auth` then makes one at its start and keeps it inside its container, so you can skip
this step. A new container, for example after `make up` built a new version, makes a new key:
tokens for scripts from before stop counting, and browsers refresh by themselves. To keep one key, print it:

```sh
cd ../platform
docker compose exec -T auth /auth key generate
```

Put the value in the file `.env` in `platform` as `AUTH_SIGNING_KEY`, then run `make up` again. Never commit it.

Without `AUTH_DEV_MODE`, `auth` refuses to start when it has no key. That is what you want
[on a server](/en/guides/sign-in/#on-a-server).

## What starts

All ports are published on `127.0.0.1` only.

<div class="table-scroll" role="region" aria-label="Services and ports" tabindex="0">

| Service | Port | Open |
|---|---|---|
| api | 8080 | REST `/api/v1/*`, WebSocket, `/healthz`, `/readyz` |
| simulator | 8081 | health endpoint only |
| auth | 8083 / 9083 | http://localhost:8083/sign-in, http://localhost:8083/account, `/v1/session`, `/healthz`, `/readyz` / gRPC, for other services and scripts |
| cms | 8082 | admin at http://localhost:8082, content API `/api/v1/*`, `/healthz`, `/readyz` |
| web | 4321 | landing page in Indonesian at http://localhost:4321/, in English at http://localhost:4321/en/ |
| api-docs | 4322 | http://localhost:4322 |
| dashboard | 5173 | http://localhost:5173 |
| viewer | 5174 | http://localhost:5174 |
| RabbitMQ | 5672 / 15672 | AMQP / management UI at http://localhost:15672, user `mrt3d_admin` with `MQ_ADMIN_KEY` from `platform/.env` |
| PostgreSQL | 5432 | database |
| Mailpit | 8025 | mail that auth sends on this machine: http://localhost:8025 |

</div>

`make up` starts an app service only when its repository contains a `Dockerfile`.

### The first visit

The viewer and the dashboard each open a guided tour of six steps the first time you visit them in a browser. "Skip the tour"
closes it, and "Open the tour" in "Help" shows it again.

The simulation follows the time in Jakarta. Outside the weekday morning peak, the viewer therefore opens on a recording of that
peak, and "See real time" shows the station as it is now. The dashboard opens in real time. See
[the peak-hour recording](/en/guides/mock-modes/#the-peak-hour-recording).

## Reset the demo

Return the simulator to the demo start state: seed 42, weekday, 07:35:00, 1x, no incidents. `DEMO_LOGIN` is the username
of an account that may control the simulation (role `owner` or `operator`).

```sh
cd ../platform
make demo-reset DEMO_LOGIN=me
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
- [Sign-in and permissions](/en/guides/sign-in/)
- [REST API reference](/en/reference/rest/)
- [Content API reference](/en/reference/content/)
- [Auth API reference](/en/reference/auth/)
