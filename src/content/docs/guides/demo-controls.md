---
title: Demo controls
description: Drive the simulation with curl against the control endpoints, with request bodies from the contract.
---

The control endpoints change the simulated clock and inject simulated incidents. They are served by
the api on http://localhost:8080 and need the stack to be running (see
[Getting started](/guides/getting-started/)). Each request body below is an example from the
OpenAPI contract; the [REST examples](/reference/rest-examples/) page lists them all with responses.

Each call goes to the simulator as a command. The api answers once the simulator replies.

## Speed

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/speed -H 'Content-Type: application/json' -d '{"multiplier":10}'
```

## Pause and resume

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/pause
curl -sS -X POST http://localhost:8080/api/v1/control/resume
```

## Jump to a time

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/jump -H 'Content-Type: application/json' -d '{"time":"07:25:00"}'
```

## Day type

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/day-type -H 'Content-Type: application/json' -d '{"day_type":"weekend_holiday"}'
```

## Return to real time

Leave every demo mode: the simulated clock follows the current WIB time again at 1x, unpaused, with
the day type of the current date. Incidents and alerts are cleared.

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/realtime
```

## Inject an incident

A facility outage:

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/incidents -H 'Content-Type: application/json' -d '{"type":"facility_out_of_service","facility_id":"ESC-P2"}'
```

A train delay:

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/incidents -H 'Content-Type: application/json' -d '{"type":"train_delay","delay_minutes":5}'
```

A successful inject answers 201 with the new `incident_id` in the body.

## Clear an incident

Set `INCIDENT_ID` to the `incident_id` from the inject response (the value below is the contract
example), then clear it:

```sh
INCIDENT_ID=inc-0001
curl -sS -X DELETE http://localhost:8080/api/v1/control/incidents/$INCIDENT_ID
```

## Reset

Return to the demo start state. This is what `make demo-reset` sends.

```sh
curl -sS -X POST http://localhost:8080/api/v1/control/reset -H 'Content-Type: application/json' -d '{"seed":42,"day_type":"weekday","time":"07:35:00","multiplier":1}'
```

## Status codes

Every error body has a stable `reason` key.

<div class="table-scroll" role="region" aria-label="Status codes" tabindex="0">

| Status | Meaning | What to do |
|---|---|---|
| 400 | Invalid input | Correct the fields listed in `details`, then send it again |
| 404 | Unknown id | Use a station id or an active `incident_id`; a cleared incident also answers 404 |
| 409 | `replay_mode`: the api is replaying a fixture, controls are disabled | In `platform`, run `make up` without `REPLAY_FIXTURE` |
| 422 | The simulator rejected the command; `reason` is its reject reason | Change the request to suit the `reason`; `unknown_facility`, for example, needs another `facility_id` |
| 503 | `broker_unavailable`: no connection to RabbitMQ | In `platform`, run `make ps` and wait until RabbitMQ is healthy |
| 503 | `state_unavailable`: no snapshot from the simulator yet | Try again after 5 seconds; if it stays, run `make ps` in `platform` and check the simulator |
| 504 | `simulator_timeout`: no simulator reply within 2 seconds | Read `/api/v1/state` first: the command may have run |

</div>

See the [REST API reference](/reference/rest/) for the full schema of each operation.
