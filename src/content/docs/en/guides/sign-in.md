---
title: Sign-in and permissions
description: How one sign-in serves every app, which call needs which permission, and how a script gets a token.
---

One service, `auth`, handles sign-in for the dashboard, the viewer and the admin of `cms`. Watching needs no
account: the stream, the reference data and the published content are open. An account is needed to control the
simulation and to open the admin.

## How sign-in works

1. The app sends the browser to http://localhost:8083/sign-in with its own address in `return_to`.
2. The person signs in on that page. No other service sees the credentials.
3. `auth` sends the browser back to `return_to` with two cookies set.

The app then calls `GET /v1/session` to learn who is signed in and what that person may do. A `return_to` outside
the allowed apps is replaced by the default page.

There is no sign-up page. An account comes from the command line (see
[Getting started](/en/guides/getting-started/#make-the-first-account)), from a person with the permission
`users.create`, or from an invitation.

## The cookies

<div class="table-scroll" role="region" aria-label="Cookies" tabindex="0">

| Cookie | Holds | Sent to | Lives |
|---|---|---|---|
| `mrt3d_access` | The access token | Every service (path `/`) | 10 minutes |
| `mrt3d_refresh` | A code that works once, for new cookies | Only `auth` (path `/v1/session`) | 12 hours without use, 7 days in all |

</div>

Both are `HttpOnly`, so no script in a page can read them, and `SameSite=Lax`. They are `Secure` when `auth` is
served over https.

When a call answers 401, an app sends `POST /v1/session/refresh` once and repeats the call. If the refresh answers
401 too, the session has ended and the person signs in again.

Cookies belong to a host name and ignore the port, so on one machine every app shares them. Open every app at
`localhost`, never at `127.0.0.1`.

## The access token

The token is a JWT signed with ES256. A service verifies the signature with the public keys at
http://localhost:8083/.well-known/jwks.json and checks issuer, audience and expiry. Then it reads the account id
(`sub`), the username (`login`), the security version (`ver`) and the permissions (`perms`). It does not need to
ask `auth`.

When the rights of an account change, its security version goes up and `auth` publishes an
[account event](/en/reference/auth-events/). The api and the cms then refuse older tokens after about a second.
Without RabbitMQ the event is lost, and an older token counts until its 10 minutes are over.

## Which call needs which permission

A permission is `<module>.<action>`. Nothing in the simulation that only reads needs one.

<div class="table-scroll" role="region" aria-label="Permissions per call" tabindex="0">

| Call | Needs | Checked by |
|---|---|---|
| `GET` requests and the WebSocket of the api | nothing | |
| `/api/v1/control/*` of the api | `sim.control` | api, in the token |
| Published content of the cms | nothing | |
| `GET /api/v1/preview` of the cms | `content.view`, or the preview key | cms, in the token |
| A page of the admin | the `view` permission of that page, such as `content.view` | cms, in the token |
| Save a draft | `content.update` or `station_facts.update` | cms, in the token |
| Publish or restore a release | `releases.publish` or `releases.restore` | cms, which asks `auth` at that moment |
| Users, roles, invitations, audit log | per call, see [Auth gRPC](/en/reference/auth-grpc/#calls) | `auth`, in its database |

</div>

An account gets its permissions from its roles. These four exist at the start:

<div class="table-scroll" role="region" aria-label="Roles" tabindex="0">

| Role | Holds |
|---|---|
| `owner` | Every permission; the role cannot be changed |
| `editor` | `content.view`, `content.update`, `station_facts.view`, `station_facts.update`, `releases.view`, `revisions.view` |
| `operator` | `sim.control` |
| `viewer` | `content.view`, `station_facts.view`, `releases.view`, `revisions.view` |

</div>

The answers 401 and 403 of the control calls are explained in
[Demo controls](/en/guides/demo-controls/#status-codes).

## A token for a script

A script sends the same token in a header. The command below prints one for the account `me`; use your own username.
The account needs the permissions of the calls you make.

```sh
cd ../platform
BEARER=$(docker compose exec -T auth /auth token mint --login me)
curl -sS -X POST http://localhost:8080/api/v1/control/pause -H "Authorization: Bearer $BEARER"
```

The command needs `AUTH_SIGNING_KEY` in `platform/.env`, see
[Getting started](/en/guides/getting-started/#make-the-first-account). The api and the cms accept such a token; `auth`
does not, because no session belongs to it.

The token counts for 10 minutes, so make a new one for each run and store none. In the
[Bruno and Postman collections](https://github.com/mrt3d-sim/api-docs/tree/main/collections) it goes into the
variable `bearer`. `make demo-reset DEMO_LOGIN=me` makes its own.

## On a server

This project runs on one machine and is not hosted. If you host a copy:

- Give every app a sub-domain of one domain, and name that domain in `AUTH_COOKIE_DOMAIN`. An app on another domain
  never receives the cookie and shows everybody as signed out.
- Serve everything over https.
- Keep port 9083 (gRPC) closed to the outside; only the cms calls it.

## Reference

- [Auth API reference](/en/reference/auth/) and [examples](/en/reference/auth-examples/)
- [Auth gRPC](/en/reference/auth-grpc/)
- [Account events](/en/reference/auth-events/)
