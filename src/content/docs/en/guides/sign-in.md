---
title: Sign-in and permissions
description: How one sign-in serves every app, which call needs which permission, and how a script gets a token.
---

One service, `auth`, handles sign-in for the dashboard and the admin of `cms`. Watching needs no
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

## Where the sign-in shows

An app shows a way to sign in only when a person can change something in it.

<div class="table-scroll" role="region" aria-label="Sign-in per app" tabindex="0">

| App | Signed out | Signed in |
|---|---|---|
| dashboard | Button "Sign in" | Account menu |
| Admin of `cms`, pages of `auth` | The sign-in page opens by itself | Account menu |
| viewer, landing page, this site | Nothing | Nothing |

</div>

The account menu is a round button in the header, with the picture of the person or their initials. It holds the name and role, "My account", "Admin" for a person with
rights in the admin, and "Sign out".

The viewer shows its live control only when the browser is signed in already, through another app, with the permission `sim.control`.
The landing page links to the admin as "CMS", and the admin itself asks the person to sign in. On this site, the
box "Authentication" of the reference pages only fills a header of a test request and signs nobody in.

## Links and the account page

Nobody chooses credentials for someone else. `auth` makes a link. Its person opens it, chooses credentials or a
[Google account](#sign-in-with-google), and is signed in.

<div class="table-scroll" role="region" aria-label="Links" tabindex="0">

| Link | Made by | Valid for |
|---|---|---|
| Invitation, for a new account | a person with `invitations.invite` | 72 hours |
| Set-up link, for an account that exists | the admin, with each account it makes; later a person with `users.update` | 72 hours |
| Set-up link by mail | the person, at http://localhost:8083/forgot | 1 hour |
| Link to confirm a new e-mail address | the person, on the account page | 1 hour |

</div>

A link works once. A new set-up link from an administrator ends every earlier one of the account, and one from `/forgot`
ends only an earlier one from `/forgot`. Using a set-up link ends every older session and leaves only the way to sign in
that was chosen there.

A link never does more than its maker could do at that moment. It stops working when the maker is disabled, may no longer
make links, or lacks a permission that the account has or would get. Disabling the account or changing its e-mail address
also ends its open set-up links. When `auth` has no mail server, the person who made the link hands it over.

The answer of `/forgot` is the same for every name, so it does not tell which accounts exist. A message goes only to an
active account, and only to an address that its person confirmed, that came from the command line, or that was set by an
administrator who could still make a link for this account. Without a mail server, `/forgot` sends nothing.

Everybody who is signed in has the page http://localhost:8083/account. The picture can be uploaded there; while a Google account
is linked, its picture is shown instead. Changing the e-mail address there, choosing
new credentials, and linking or unlinking Google ask for the current credentials. An account that
has only Google needs a sign-in through Google within the last 15 minutes instead. New credentials and unlinking Google
end all other sessions. Over gRPC, one's own address and a set-up link for oneself are refused with `self_forbidden`.

A new e-mail address of one's own counts only after its person opens the link that `auth` sends to it, signed in with the
same account. Until then the old address stays in use, and gets a message about the request. Without a mail server nobody
can give themselves another address. An address that an administrator sets counts at once.

## Sign-in with Google

Google signs in only an account that is linked to it and never makes an account. A person links it on the account page,
with an invitation (Google must have verified the invited address), or with a set-up link. Unlinking is refused while
Google is the only way to sign in.

It is off until `AUTH_GOOGLE_CLIENT_ID` and `AUTH_GOOGLE_CLIENT_KEY` are both set in `platform/.env`; with only one of
them, `auth` does not start. The redirect address to enter in the Google console is `AUTH_PUBLIC_ORIGIN` followed by
`/google/callback`, on this machine http://localhost:8083/google/callback.

This was tested only with a mock provider, never with Google itself.

## The cookies

<div class="table-scroll" role="region" aria-label="Cookies" tabindex="0">

| Cookie | Holds | Sent to | Counts for |
|---|---|---|---|
| `mrt3d_access` | The access token | Every service (path `/`) | 10 minutes |
| `mrt3d_refresh`, over https `__Host-mrt3d_refresh` | A code that works once, for new cookies | Only `auth` (path `/v1/session`, over https `/`) | 12 hours without use, 7 days in all |

</div>

Both are `HttpOnly`, so no script in a page can read them, and `SameSite=Lax`. They are `Secure` when `auth` is
served over https. A browser drops them when it closes.

Three more cookies sign nobody in: `mrt3d_device` marks a browser that signed in before, so that wrong attempts from
elsewhere do not keep its user out, `mrt3d_google` lasts while a person is at Google, at most 10 minutes, and `mrt3d_prefs`
keeps theme, language and accessibility choices for a year, for example `theme=dark&lang=en&text=large`. Over https the first two
also have the prefix `__Host-`. Every app reads and writes `mrt3d_prefs`, so it is not `HttpOnly`; nothing depends on it.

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

The token can also hold the display name (`name`) and the role codes (`roles`). Both only show who is signed in: a service must
work without them and decides nothing from them. `GET /v1/session` gives `roles` for the same use; what the person may do is in
`permissions`.

## When rights or credentials change

The security version of an account goes up with every change below, and `auth` publishes one
[account event](/en/reference/auth-events/):

<div class="table-scroll" role="region" aria-label="Account events" tabindex="0">

| Event | Published when |
|---|---|
| `user.disabled` | The account was disabled |
| `user.roles_changed` | The roles of the account changed, or what one of its roles may do |
| `user.deleted` | The account was deleted |
| `user.credentials_changed` | New credentials, through the account page, a link or the command line; or Google was linked or unlinked |
| `user.sessions_ended` | Sessions were ended from outside: by an administrator, by the person from another browser, or because a used refresh cookie came back too late |

</div>

All five mean the same to a consumer. The api and the cms read `user_id` and `security_version`, keep that number as the floor for 15
minutes, and refuse a token of that account with a lower `ver`. This takes about a second after the change, also for new
credentials. A browser whose session goes on gets a new token when it refreshes its cookies; a script needs a new one.

An event is sent at most once. Without RabbitMQ it is lost, and an older token counts until its 10 minutes are over.

"Sign out" sends no event. That browser loses its cookies, but the api and the cms accept a copy
of the access token for up to 10 minutes. `auth` refuses it at once, and so do publishing and restoring in the cms, because the cms
asks `auth` first.

## Which call needs which permission

A permission is `<module>.<action>`. Nothing in the simulation that only reads needs one.

<div class="table-scroll" role="region" aria-label="Permissions per call" tabindex="0">

| Call | Needs | Checked by |
|---|---|---|
| `GET` requests and the WebSocket of the api | nothing | |
| `/api/v1/control/*` of the api | `sim.control` | api, in the token |
| Published content of the cms, and sending feedback on the landing page | nothing | |
| `GET /api/v1/preview` of the cms | `content.view` and `station_facts.view` in the cookie, or the preview key in the header | cms |
| A page of the admin | the `view` permission of that page, such as `content.view` | cms, in the token |
| Save a draft | `content.view` and `content.update`, or the same two of `station_facts` | cms, in the token |
| Publish or restore a release | `releases.publish` or `releases.restore` | cms, which asks `auth` at that moment |
| Read the feedback of visitors, set its state, write a note | `content.update` | cms, in the token |
| Publish, take back or delete feedback, and see the e-mail address of its sender | `releases.publish` | cms, which asks `auth` at that moment; for the e-mail address, in the token |
| Users, roles, invitations, audit log | per call, see [Auth gRPC](/en/reference/auth-grpc/#calls) | `auth`, in its database |

</div>

Two rules hold on top of that. Nobody gives or takes away a permission that they do not hold, for example through a role.
And nobody manages an account that holds a permission they lack.

An account gets its permissions from its roles. These four exist at the start:

<div class="table-scroll" role="region" aria-label="Roles" tabindex="0">

| Role | Holds |
|---|---|
| `owner` | Every permission; the role cannot be changed |
| `editor` | `content.view`, `content.update`, `station_facts.view`, `station_facts.update`, `releases.view`, `revisions.view` |
| `operator` | `sim.control` |
| `viewer` | `content.view`, `station_facts.view`, `releases.view`, `revisions.view` |

</div>

Other roles are made in the admin. The code of a new role cannot be a word that the addresses of the admin use, such as `new` or
`matrix`: `auth` refuses it with `reserved_code`. The list is at [CreateRole](/en/reference/auth-grpc/#call-CreateRole).
An account or an invitation has at most 32 roles; more are refused with `too_many_roles`.

An account may send 20 control calls at once, then 5 a second. Beyond that the api answers 429 `rate_limited` and does not
send the command: wait a second and try again. The answers 401, 403 and 429 are explained in
[Demo controls](/en/guides/demo-controls/#status-codes).

## A token for a script

A script sends the same token in a header. The command below prints one for the account `me`; use your own username.
The account needs the permissions of the calls you make.

```sh
cd ../platform
BEARER=$(docker compose exec -T auth /auth token mint --login me)
curl -sS -X POST http://localhost:8080/api/v1/control/pause -H "Authorization: Bearer $BEARER"
```

In the stack of `make up` it works without any setting, see [the signing key](/en/guides/getting-started/#the-signing-key).

The control calls of the api and the gRPC calls of `auth` read the token from the header. The cms and `/v1/session` read
only the cookie: without one, `/v1/session` answers `signed_out`.

The command opens a session of 10 minutes for the token. It is in the list of the account page with the other sessions.
When it is ended there, `auth` refuses the token at once, and the api about a second later.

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
`UNAVAILABLE` (the database does not answer within 2 seconds) and `OUT_OF_RANGE` (a message over 64 KiB) have no reason. All reasons are in
[Auth gRPC](/en/reference/auth-grpc/#rules).

## On a server

`make up` runs the project on one machine. If you host it:

- Give every app a sub-domain of one domain, and name that domain in `AUTH_COOKIE_DOMAIN`. An app on another domain
  never receives the cookie and shows everybody as signed out. Use the domain for nothing else, because every host below it
  receives the access cookie.
- Serve everything over https, and write the https address of `auth` in `AUTH_PUBLIC_ORIGIN`: only then are the cookies
  `Secure`. `AUTH_ALLOWED_ORIGINS` lists the addresses of the apps, and `CONTROL_ALLOWED_ORIGINS` of the api those that
  send controls with the cookie.
- Let the reverse proxy overwrite one header with the address of the browser, and name it in `AUTH_CLIENT_ADDRESS_HEADER`.
  Without it, all people share one limit on attempts to sign in.
- Make a signing key with `auth key generate` and keep it outside the container: as `AUTH_SIGNING_KEY`, or on a volume with the path
  of the file in `AUTH_KEY_FILE`. Do not set `AUTH_DEV_MODE`. Without a key `auth` then refuses to start, so the key never changes
  unnoticed. The compose file of `platform` sets it to `true`; write an empty `AUTH_DEV_MODE=` in `.env`.
- To replace the key, move the old one to `AUTH_SIGNING_KEY_PREVIOUS` for 15 minutes.
- Keep port 9083 (gRPC) closed to the outside; only the cms calls it.

## Reference

- [Auth API reference](/en/reference/auth/) and [examples](/en/reference/auth-examples/)
- [Auth gRPC](/en/reference/auth-grpc/)
- [Account events](/en/reference/auth-events/)
