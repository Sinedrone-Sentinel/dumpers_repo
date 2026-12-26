# Third-party blueprint sync

This is the developer contract for an approved app that reads and adds blueprints a member already owns. It is not the BP Dumper webhook.

StarOrg Codex is the first approved app. Other apps need their own approved client id from the site maintainer.

## Two checks

Every request needs both:

| Check | Who holds it | What it does |
|---|---|---|
| App id | The approved app | Names an app on the site allowlist |
| Member sync key (`tp_…`) | The member, pasted into that app | Proves the member opted in |

A member sync key alone is rejected. An unknown or disabled app id is rejected. A BP Dumper `dr_` key is rejected.

There is no app secret. A public desktop download cannot keep one. The member key, the allowlist, rate limits, and revoke are the controls.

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
| `Content-Type` | `application/json` on POST |

This API does not check the app's version and does not tell the app to update.

## Blueprint names

The site stores the **key name**, also called `internalName`. Example: `behr_rifle_ballistic_01`.

The **display name** is what members see. Example: `P4-AR Rifle`.

| Direction | Format |
|---|---|
| Pull (`GET`) | Each row has both `internalName` and `blueprintName` |
| Upload (`blueprint` or `blueprints`) | Prefer the key name. The display name is accepted when it matches exactly one blueprint |

Upload also accepts the same key variants BP Dumper uses, such as `BP_CRAFT_behr_rifle_ballistic_01`. Prefer the plain key name.

If a display name matches more than one blueprint, the API returns HTTP 202 and does not guess. Send the key name instead.

Do not send a made-up label, a localization key such as `@item_Name…` unless that is the only string you have, or a raw JSON object.

## Pull the member's blueprint list

`GET` returns every blueprint currently marked owned for that member.

```json
{
  "success": true,
  "client": "starorg-codex",
  "blueprints": [
    {
      "internalName": "behr_rifle_ballistic_01",
      "blueprintName": "P4-AR Rifle"
    }
  ]
}
```

Use this before an upload so the app can skip blueprints the member already has.

## Add one blueprint

`POST`

```json
{
  "type": "blueprint_received",
  "blueprint": "behr_rifle_ballistic_01"
}
```

`blueprint` may be the key name or the display name. A duplicate returns `success: true` and `duplicate: true`.

## First sync

`POST`

```json
{
  "type": "blueprint_sync",
  "blueprints": ["behr_rifle_ballistic_01", "behr_pistol_ballistic_01"]
}
```

One request may include every awardable blueprint on the site. A longer list is rejected. The site sends one notification for the batch.

## Example

```bash
curl -X GET "https://dcyugmcvlmhlfmillzma.supabase.co/functions/v1/third-party-blueprints" \
  -H "Authorization: Bearer tp_MEMBER_SYNC_KEY" \
  -H "X-Client-Id: starorg-codex"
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
- A disabled or unknown app id cannot call it.

## Errors

| Status | Meaning |
|---|---|
| 401 | Missing or unknown app id, missing / invalid `tp_` key, or key issued for a different app |
| 403 | Banned or pending approval |
| 429 | Too many failed auth attempts from this address, or this key hit the per-minute sync limit |
| 400 | Bad JSON, unknown blueprint, unsupported `type`, or batch longer than the awardable catalog |
| 202 | Display name matches more than one blueprint; send the key name instead |
