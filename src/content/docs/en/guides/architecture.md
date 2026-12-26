---
title: Architecture
description: How the simulator, broker, api and clients exchange snapshots, deltas and commands.
---

A Go simulator owns the simulated station world and publishes events to RabbitMQ. A Go and Gin api
caches the latest snapshot, fans state out over WebSocket, and forwards demo controls back to the
simulator as request-reply commands. The dashboard and the viewer read the same stream, so they show
the same simulated state. Each of them can also play a recording in the browser in place of the stream, and then says so:
see [the peak-hour recording](/en/guides/mock-modes/#the-peak-hour-recording).

```text
simulator -events-> RabbitMQ -events-> api -WebSocket-> dashboard, viewer
    ^                                   | ^                  |
    +-------- commands, replies --------+ +------ REST ------+
                                        |
                                   PostgreSQL
                                        |
                                       cms -latest release, every 30 s-> web
```

Over REST the dashboard reads reference data and sends the demo controls. The viewer reads reference
data and sends one control, return to real time. PostgreSQL holds the reference data and the alert and
incident history.

Each service has its own user in RabbitMQ, and the api, the cms and auth each have their own role in PostgreSQL, which reaches
only its own schema. There is no guest login.

## Events

The simulator publishes two kinds of event to one events exchange:

- **delta**: every tick, only what changed. Each delta carries a monotonically increasing `seq`.
- **snapshot**: every 5 seconds, the full world state with the `seq` it is current at, and what happened in the 110 minutes
  before it.

Alerts carry a message key, parameters and severity, never a sentence; clients resolve the text.

## Joining and reconnecting

The api, not the simulator, answers a new client. On WebSocket connect the first message is a
snapshot (the cached latest one, with deltas applied), then ordered deltas follow. Clients follow
two rules:

1. Drop any delta whose `seq` is less than or equal to the `seq` of the snapshot.
2. On a gap in `seq`, reconnect to get a fresh snapshot.

The stream leaves out the 110 minutes before, so that it stays light. A client with a chart asks for them over REST with
`GET /api/v1/state?history=true`. The answer is the state with the field `history`: how full each side of the platform was every
15 seconds, when the trains stopped and left, and the incidents that ended, all in simulated time. Ask again after each snapshot on
the WebSocket; one comes after every jump too. Call off an open question as soon as a delta jumps in time, so that an answer about
the old day never gets into the new one, and take an answer whose `seq` is ahead of the stream as a new snapshot. The field is
optional: without it, a client counts from its own first message.

The simulator is the single writer of live state. Clients never compute state.

## Controls

Demo controls (speed, pause and resume, jump to a time, day type, return to real time, inject and
clear incident) need a signed-in account with the permission `sim.control`. They go from the client to the api over REST, and from the api to the simulator as
RabbitMQ request-reply commands. The api answers HTTP only after the simulator replies. If there is
no reply within 2 seconds, the api answers 504. See [Demo controls](/en/guides/demo-controls/) for the
calls and the status mapping.

## Content

The cms holds the texts, navigation, footer and station facts of the landing page, and the texts of the pages about the project
and accessibility, in its own schema of the same PostgreSQL. It is
not on the path of the simulation. Publishing makes a release:

1. The cms stores the release. With a key for GitHub, it also commits the content bundle to the `web` repository. That commit
   is the public record, and the content of the next image of `web`.
2. The container of `web` asks the cms for the latest release every 30 seconds. When it is a new one, the container builds the
   static page again and serves it, within about two minutes and without a deploy.
3. The list of releases in the admin shows "Live" at the release that the landing page serves.

Only the container asks the cms for content, never the browser of a visitor. When the cms does not answer, the page stays as it
is. Without the setting `CMS_URL`, the container keeps the content of its image.

Visitors can send feedback from the landing page, without an account. Its feedback page is the only one that calls the cms from
the browser, and the IP address of the sender is never stored. The cms keeps an entry for twelve months, with the name and the
e-mail address if the sender gave them. It becomes public only when the sender agreed and the owner of the site published it, and
never with the e-mail address.

The cms serves the published and draft content and takes the feedback over REST; see the
[Content API reference](/en/reference/content/).

Everything that is published is in one bundle:

<div class="table-scroll" role="region" aria-label="What a bundle holds" tabindex="0">

| Field | Holds |
|---|---|
| `schema_version` | Version of the shape of the bundle, now 2 |
| `texts` | Texts of the page, each key in Indonesian and English |
| `navbar` | Links in the header, in their order |
| `story_order` | Order of the four chapters of the story: `view`, `clock`, `incident`, `dashboard` |
| `app_links` | Cards of the apps, in their order; the first visible one stands out |
| `footer` | A note, the groups of links at the end of the page, and optional profile addresses |
| `pages` | Texts of the pages about the project and accessibility, with headings, lists and links. A page is here only after somebody has changed it in the admin; until then `web` shows its own text |
| `facts` | Station facts with their sources and the date of access |

</div>

- The `target` of a link has one of two forms: `app` (`viewer`, `dashboard`, `api-docs` or `cms`), whose address comes from the
  build settings of `web`, or `href`, an https address or a path on that site.
- A link or card with `visible: false` stays in the bundle and is not shown on the page.
- A release never changes. One from before version 2 keeps `schema_version` 1 and has no `navbar`, `story_order`, `app_links`
  or `footer`. A client that reads releases has to look at `schema_version` first.

## Sign-in

The auth service holds the accounts, roles and permissions, in its own schema of the same PostgreSQL. It is not on
the path of the simulation: watching needs no account.

```text
dashboard, cms  -sign in, in the browser->  auth
           cms  -gRPC, for the admin----->  auth
      api, cms  <-account events, RabbitMQ- auth
```

- The dashboard and the admin send the browser to the sign-in page of auth and get it back signed in. The viewer, the landing
  page and this site have no sign-in button, because they are for watching and reading. No other service sees the credentials.
- The access token is signed and counts for 10 minutes. A browser sends it as a cookie; a script sends it to the
  api in a header. The api and the cms check it themselves, with the public keys of auth.
- The admin of the cms manages users, roles, invitations and the audit log over gRPC. The auth service decides
  each call from its own database.
- When the rights or the credentials of an account change, or its sessions are ended from outside, auth publishes an event, and the api and the cms refuse the older tokens.

See [Sign-in and permissions](/en/guides/sign-in/).

## Reference

- [Stream, events and commands](/en/reference/stream/): every WebSocket and RabbitMQ message with an example
- [REST API reference](/en/reference/rest/): every REST operation
- [Content API reference](/en/reference/content/): texts, navigation, footer, station facts and feedback of the landing page, from a service separate from the simulation
- [Auth API reference](/en/reference/auth/), [gRPC](/en/reference/auth-grpc/) and [account events](/en/reference/auth-events/)
- [Mock modes](/en/guides/mock-modes/): running a part without the rest
