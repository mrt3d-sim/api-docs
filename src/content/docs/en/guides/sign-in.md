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
the allowed apps is replaced by a start page: the admin for a person who may do more than control the simulation, the
dashboard for everybody else.

There is no sign-up page. An account comes from the command line (see
[Getting started](/en/guides/getting-started/#make-the-first-account)), from a person with the permissions
`users.create` and `users.assign_roles`, or from an invitation.

## Links and the account page

Nobody chooses credentials for someone else. `auth` makes a link, its person opens it, chooses credentials and is
signed in.

<div class="table-scroll" role="region" aria-label="Links" tabindex="0">

| Link | Made by | Valid for |
|---|---|---|
| Invitation, for a new account | a person with `invitations.invite` | 72 hours |
| Set-up link, for an account that exists | the admin, with each account it makes; later a person with `users.update` | 72 hours |
| Set-up link by mail | the person, at http://localhost:8083/forgot | 1 hour |

</div>

A link works once, and a newer one of the same kind for the same person ends it. Using a set-up link also ends every older session of
the account. When `auth` has no mail server, the person who made the link hands it over, and `/forgot` sends nothing.

The answer of `/forgot` is the same for every name, so it does not tell which accounts exist. Only an active account with
an e-mail address gets a message.

Everybody who is signed in has the page http://localhost:8083/account: display name, credentials and open sessions. New
credentials end all other sessions.

## The cookies

<div class="table-scroll" role="region" aria-label="Cookies" tabindex="0">

| Cookie | Holds | Sent to | Counts for |
|---|---|---|---|
| `mrt3d_access` | The access token | Every service (path `/`) | 10 minutes |
| `mrt3d_refresh` | A code that works once, for new cookies | Only `auth` (path `/v1/session`) | 12 hours without use, 7 days in all |

</div>

Both are `HttpOnly`, so no script in a page can read them, and `SameSite=Lax`. They are `Secure` when `auth` is
served over https. A browser drops them when it closes.

Two more cookies sign nobody in: `mrt3d_device` marks a browser that signed in before, so that wrong attempts from
elsewhere do not keep its user out, and `lang` keeps the language of the pages of `auth`.

When a call answers 401, an app sends `POST /v1/session/refresh` once and repeats the call. If the refresh answers
401 too, the session has ended and the person signs in again. A refresh cookie that comes back more than 10 seconds
after it was used ends the session, because then there is a copy of it.

Cookies belong to a host name and ignore the port, so on one machine every app shares them. Open every app at
`localhost`, never at `127.0.0.1`.

## The access token

The token is a JWT signed with ES256. A service verifies the signature with the public keys at
http://localhost:8083/.well-known/jwks.json and checks type, issuer, audience and expiry. Then it reads the account id
(`sub`), the username (`login`), the security version (`ver`) and the permissions (`perms`). It does not need to
ask `auth`.

When the rights of an account change, or the account is disabled or deleted, its security version goes up and `auth`
publishes an [account event](/en/reference/auth-events/). The api and the cms then refuse older tokens after about a
second. Without RabbitMQ the event is lost, and an older token counts until its 10 minutes are over.

New credentials and an ended session send no event. `auth` refuses their tokens at once; the api and the cms accept a
token that is still around until its 10 minutes are over.

## Which call needs which permission

A permission is `<module>.<action>`. Nothing in the simulation that only reads needs one.

<div class="table-scroll" role="region" aria-label="Permissions per call" tabindex="0">

| Call | Needs | Checked by |
|---|---|---|
| `GET` requests and the WebSocket of the api | nothing | |
| `/api/v1/control/*` of the api | `sim.control` | api, in the token |
| Published content of the cms | nothing | |
| `GET /api/v1/preview` of the cms | `content.view` in the cookie, or the preview key in the header | cms |
| A page of the admin | the `view` permission of that page, such as `content.view` | cms, in the token |
| Save a draft | `content.view` and `content.update`, or the same two of `station_facts` | cms, in the token |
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

It works without any setting, see [the signing key](/en/guides/getting-started/#the-signing-key).

The control calls of the api and the gRPC calls of `auth` read the token from the header. The cms and `/v1/session` read
only the cookie: without one, `/v1/session` answers `signed_out`.

The command opens a session of 10 minutes for the token. It is in the list of the account page with the other sessions.
When it ends early, `auth` refuses the token at once.

The token counts for 10 minutes, so make a new one for each run and store none. In the
[Bruno and Postman collections](https://github.com/mrt3d-sim/api-docs/tree/main/collections) it goes into the
variable `bearer`. `make demo-reset DEMO_LOGIN=me` makes its own.

## A gRPC call from a script

With the same `BEARER`, this asks `auth` whether the account may control the simulation now. Any account may ask about
itself. It needs `pnpm install` in `api-docs` once, which brings `buf`:

```sh
cd ../api-docs
pnpm exec buf curl --schema contracts/auth --protocol grpc --http2-prior-knowledge -H "Authorization: Bearer $BEARER" -d '{"permission":"sim.control"}' http://localhost:9083/mrt3d.auth.v1.AccessService/CheckPermission
```

```text
{
  "allowed": true,
  "securityVersion": 1
}
```

When a rule refuses a call, the trailer `x-reason` names the reason, such as `session_ended`; add `-v` to see it.
`UNAVAILABLE`, the status when the database does not answer within 2 seconds, has no reason. All reasons are in
[Auth gRPC](/en/reference/auth-grpc/#rules).

## On a server

This project runs on one machine and is not hosted. If you host a copy:

- Give every app a sub-domain of one domain, and name that domain in `AUTH_COOKIE_DOMAIN`. An app on another domain
  never receives the cookie and shows everybody as signed out.
- Serve everything over https, and write the https address of `auth` in `AUTH_PUBLIC_ORIGIN`: only then are the cookies
  `Secure`. `AUTH_ALLOWED_ORIGINS` lists the addresses of the apps.
- Keep port 9083 (gRPC) closed to the outside; only the cms calls it.

## Reference

- [Auth API reference](/en/reference/auth/) and [examples](/en/reference/auth-examples/)
- [Auth gRPC](/en/reference/auth-grpc/)
- [Account events](/en/reference/auth-events/)
