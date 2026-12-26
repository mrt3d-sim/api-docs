---
title: Mock modes
description: Run each part of the simulation on its own with one recorded fixture, and what the peak-hour recording in the full stack is.
---

Each repository can run alone. The parts that consume the stream share one recorded fixture,
`platform/contracts/fixtures/bhi-weekday-am-peak.ndjson` (seed 42, weekday, 06:55:00 to 07:50:00),
recorded from the simulator. The file `bhi-weekday-am-peak.history.json` beside it has the 110 minutes before the recording, so
that the charts are full from its first second.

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

The dashboard and the viewer can also play this recording when they are connected to the api. That is not a standalone mode, see
[the peak-hour recording](#the-peak-hour-recording). The three are easy to confuse:

<div class="table-scroll" role="region" aria-label="Three ways to play the recording" tabindex="0">

| Name | Who plays the fixture | Where | Controls |
|---|---|---|---|
| Replay mode | The api, for all its clients | Your machine, with `--replay` or `REPLAY_FIXTURE` | 409 `replay_mode` |
| Mock mode | The dashboard or the viewer, without an api | Your machine, with `pnpm dev:mock` | In the dashboard, for this playback only |
| Peak-hour recording | The dashboard or the viewer, in one browser tab, in place of the stream of the api | The full stack of `make up` and the hosted site | In the dashboard, for this tab only |

</div>

## The peak-hour recording

The simulation follows the time in Jakarta, so for most of the day the station is quiet, and at night it is closed. Both apps
open in real time at any hour. To see a busy station, choose the recording of a weekday morning, in the full stack as on the hosted
site. It runs in the browser: the api, the simulator and other visitors notice nothing.

- **In the viewer**, press the clock, then "See the peak hour". While the station is quiet or closed, a bar at the top has the same
  button. While the recording plays, that bar names it and has the button "See real time".
- **In the dashboard**, the button "See the peak hour" is on the page of a closed station and in the controls view of a person who
  may not control the simulation. It plays the same recording. "See real time" goes back.
- **The mode chip beside the clock always says which one it is**: "Peak-hour recording" or, for example, "Real time".

The parameter `replay` in the address decides it for both apps:

<div class="table-scroll" role="region" aria-label="Values of replay" tabindex="0">

| `replay` | Shows |
|---|---|
| absent, or `off` | The stream of the api, at any hour |
| a Unix time in seconds | The recording. The number is the moment at which its first message would have played, so every tab with the same number shows the same second. After 55 minutes it starts again |

</div>

The buttons keep the address up to date, and the links between the two apps carry `replay`. So a person who follows a link
sees the same thing in both. Two apps opened by hand can differ: one in real time, the other on the recording.

The viewer has one more recording, also from the simulator: a Sunday morning on car-free day, 06:55 to 07:50. Press the clock, then
"Car-free day, Sunday morning". Its mode chip says "Sunday recording", and its parameter is `carfree`, also with a Unix time. The
dashboard does not play it; the link to the dashboard then opens real time.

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
api. There is no "See real time" here, because there is no stream to go back to.

## viewer mock mode

Mock mode needs no api and no account. From the `viewer` repository:

```sh
cd ../viewer
pnpm install
pnpm dev:mock
```

Open http://localhost:5174 in desktop Chrome, at 1280×800 or larger, or about 720 px wide beside
the dashboard. The fixture plays at 1x; http://localhost:5174/?mockRate=10 plays it at 10x. Press the
clock to see the rate. The mode chip says "Recording", there is no bar at the top, and neither `replay` nor `carfree` does anything.

The viewer plays its own copy of the fixture, `public/mock/bhi-weekday-am-peak.ndjson` and the file
beside it. Run `pnpm sync:upstream` in the viewer to copy both again from
`platform/contracts/fixtures` after the fixture changes.

Without the `assets` repository next to the viewer (or with Git LFS pointers instead of the model
files), the viewer shows a placeholder scene with the same IDs, and everything else still works.
