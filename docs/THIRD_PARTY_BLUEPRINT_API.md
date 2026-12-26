# Third-party blueprint sync

This is the developer contract for an approved app that adds blueprints a member already owns. It is not the BP Dumper webhook.

StarOrg Codex is the first approved app. Other apps need their own approved client id and app secret from the site maintainer.

## Two credentials

Every request needs both:

| Credential | Who holds it | What it proves |
|---|---|---|
| App id + app secret | The approved app | The caller is an app the site has approved |
| Member sync key (`tp_…`) | The member, pasted into that app | The member opted in |

A member sync key alone is rejected. An app secret alone is rejected. A BP Dumper `dr_` key is rejected.

The app secret is issued by the maintainer and is not shown on the member site. Do not put it in a public repo, a log, or a member-facing screen. A desktop build can still be unpacked, so treat a leaked secret as compromised and ask the maintainer to rotate it.

## Member setup

1. The member signs in on Dumper's Repo.
2. They open **Dumper Apps → StarOrg Codex**.
3. They click **Create sync key** and paste that `tp_` key into the approved app.
4. **Revoke sync key** stops that app. It does not change the BP Dumper key.

## Endpoint

`https://dcyugmcvlmhlfmillzma.supabase.co/functions/v1/third-party-blueprints`

Headers on every request:

| Header | Value |
|---|---|
| `Authorization` | `Bearer <tp_ member sync key>` |
| `X-Client-Id` | Approved app id, currently `starorg-codex` |
| `X-Client-Secret` | App secret issued for that id |
| `Content-Type` | `application/json` on POST |

This API does not check the app's version and does not tell the app to update.

## Read owned blueprints

`GET`

```json
{
  "success": true,
  "blueprints": ["behr_rifle_ballistic_01"],
  "client": "starorg-codex"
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

One request may include every awardable blueprint on the site. A longer list is rejected. The site sends one notification for the batch.

## Example

```bash
curl -X GET "https://dcyugmcvlmhlfmillzma.supabase.co/functions/v1/third-party-blueprints" \
  -H "Authorization: Bearer tp_MEMBER_SYNC_KEY" \
  -H "X-Client-Id: starorg-codex" \
  -H "X-Client-Secret: APP_SECRET_FROM_MAINTAINER"
```

## Rate limits

A valid member key is refused with HTTP 429 and `Retry-After` when it goes over these windows:

| Call | Limit |
|---|---|
| `GET` owned blueprints | 20 per minute |
| `blueprint_received` | 40 per minute |
| `blueprint_sync` | 4 per minute |

The batch limit counts requests, not the number of names in one batch. Wait for `Retry-After` seconds, then try again. Failed app or key checks are limited separately by address.

## What this API cannot do

- It cannot call the BP Dumper webhook.
- It cannot send live-tracker events such as `session_start`, `session_ping`, `game_tracking`, or `missions_snapshot`.
- It cannot upload Command Tent telemetry.
- An unapproved app cannot call it, even with a stolen member sync key.

## Errors

| Status | Meaning |
|---|---|
| 401 | Missing or invalid app credentials, or missing / invalid `tp_` key, or key issued for a different app |
| 403 | Banned or pending approval |
| 429 | Too many failed auth attempts from this address, or this key hit the per-minute sync limit |
| 400 | Bad JSON, unknown blueprint, unsupported `type`, or batch longer than the awardable catalog |
| 202 | Name matches more than one blueprint; the member marks it on the site |
