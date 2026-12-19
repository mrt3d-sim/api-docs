---
title: Mock modes
description: Run each part of the simulation on its own, using one recorded fixture.
---

Each repository can run alone. The parts that consume the stream share one recorded fixture,
`platform/contracts/fixtures/bhi-weekday-am-peak.ndjson` (seed 42, weekday, 06:55:00 to 07:50:00),
recorded from the simulator.

<div class="table-scroll" role="region" aria-label="Standalone mode per part" tabindex="0">

| Part | Standalone mode |
|---|---|
| simulator | `--stdout`: no RabbitMQ, NDJSON events to stdout; record mode writes the fixture |
| api | Replay mode: streams the fixture, controls return 409 |
| dashboard | Mock mode: plays the fixture; the controls act on the playback in your browser |
| viewer | Mock mode: plays the fixture |
| auth | Needs PostgreSQL and a signing key, or `AUTH_DEV_MODE=true` on your own machine; without RabbitMQ it publishes no account events |
| cms | Needs only PostgreSQL; without auth nobody can open the admin |
| web | Static build, no backend needed |
| api-docs | Static build, no backend needed |

</div>

## api replay mode

Replay needs no simulator and no RabbitMQ. From the `api` repository:

```sh
cd ../api
go run ./cmd/api --replay ../platform/contracts/fixtures/bhi-weekday-am-peak.ndjson
```

The fixture is paced by the gaps between its `emitted_at` times, divided by `--replay-speed`
(default 1; 0 means no pacing). Replay stops cleanly at the end of the file: the last state stays
served and WebSocket clients stay connected.

Control endpoints answer 409 with reason `replay_mode`, with or without an access token:

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/pause
```

In the compose stack the api container reads the fixture path from `REPLAY_FIXTURE`; the platform
compose file mounts `contracts/fixtures` at `/fixtures` in that container.

```sh
cd ../platform
REPLAY_FIXTURE=/fixtures/bhi-weekday-am-peak.ndjson make up
```

## dashboard mock mode

From the `dashboard` repository:

```sh
cd ../dashboard
pnpm install
pnpm dev:mock
```

Open http://localhost:5173. The fixture plays at 1x (55 minutes, first alert after about 10
minutes). For a faster demo, open http://localhost:5173/?mockRate=10: 10x playback, first alert
after about 1 minute, full loop about 5.5 minutes.

Mock mode needs no account. The controls pause, speed up and jump inside the recording, and nothing is sent to the
api. In the full stack a visitor who is not signed in can play the same recording from the controls view.

## viewer mock mode

Mock mode needs no api and no account. From the `viewer` repository:

```sh
cd ../viewer
pnpm install
pnpm dev:mock
```

Open http://localhost:5174 in desktop Chrome, at 1280×800 or larger, or about 720 px wide beside
the dashboard. The fixture plays at 1x; http://localhost:5174/?mockRate=10 plays it at 10x, and the
banner shows the rate when it is not 1.

The viewer plays its own copy of the fixture, `public/mock/bhi-weekday-am-peak.ndjson`. Run
`pnpm sync:upstream` in the viewer to copy it again from `platform/contracts/fixtures` after the
fixture changes.

Without the `assets` repository next to the viewer (or with Git LFS pointers instead of the model
files), the viewer shows a placeholder scene with the same IDs, and everything else still works.
