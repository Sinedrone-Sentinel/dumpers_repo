# Third-party blueprint sync

StarOrg Codex can add blueprints a member already owns. This is a separate API from BP Dumper.

## Member setup

1. Sign in on Dumper's Repo.
2. Open **Dumper Apps → StarOrg Codex**.
3. Click **Create sync key** and paste that key into StarOrg Codex.
4. **Revoke sync key** stops StarOrg Codex. It does not change the BP Dumper key.

The sync key starts with `tp_`. The BP Dumper key starts with `dr_`. Each key is rejected by the other API.

## Endpoint

`https://dcyugmcvlmhlfmillzma.supabase.co/functions/v1/third-party-blueprints`

Send these headers on every request:

| Header | Value |
|---|---|
| `Authorization` | `Bearer <tp_ sync key>` |
| `Content-Type` | `application/json` on POST |
| `X-Client-Version` | StarOrg Codex version, for example `1.2.3` |

A missing or outdated `X-Client-Version` returns HTTP 426 with `minVersion` and `updateUrl` for StarOrg Codex.

## Read owned blueprints

`GET` with the headers above.

```json
{
  "success": true,
  "blueprints": ["behr_rifle_ballistic_01"],
  "client": "starorg-codex",
  "minVersion": "0.0.0",
  "updateUrl": "https://github.com/voidput/starorg-strings/releases"
}
```

## Add one blueprint

`POST`

```json
{
  "type": "blueprint_received",
  "blueprint": "P4-AR Rifle"
}
```

`blueprint` may be the internal name or the display name. A duplicate returns `success: true` and `duplicate: true`.

## First sync

`POST`

```json
{
  "type": "blueprint_sync",
  "blueprints": ["P4-AR Rifle", "S-38 Pistol"]
}
```

At most 250 names per request. The site sends one notification for the batch.

## Rate limits

A valid key is refused with HTTP 429 and `Retry-After` when it goes over these windows:

| Call | Limit |
|---|---|
| `GET` owned blueprints | 20 per minute |
| `blueprint_received` | 40 per minute |
| `blueprint_sync` | 4 per minute |

Wait for `Retry-After` seconds, then try again. Failed key attempts are limited separately by address.

## What this key cannot do

- It cannot call the BP Dumper webhook.
- It cannot send live-tracker events such as `session_start`, `session_ping`, `game_tracking`, or `missions_snapshot`.
- It cannot upload Command Tent telemetry.

## Errors

| Status | Meaning |
|---|---|
| 401 | Missing or invalid `tp_` key |
| 403 | Banned, pending approval, or client disabled |
| 426 | StarOrg Codex version missing or too old |
| 429 | Too many failed key attempts from this address, or this key hit the per-minute sync limit |
| 400 | Bad JSON, unknown blueprint, or unsupported `type` |
| 202 | Name matches more than one blueprint; mark it on the site |
