# Security Policy

## Supported software

This repository powers **Dumper's Repo** ([dumpers-repo.com](https://dumpers-repo.com)) and the **BP Dumper** desktop watcher. Canonical Windows `DumperApps.exe` is the Go client in `scripts/bp-dumper-go/` (Python in `scripts/bp-dumper-py/` is the reference / non-Windows zip).

## How long a release is supported

The live site at dumpers-repo.com is the only supported deployment of the website. Security fixes for the site ship to that deployment.

For Dumper Apps, the latest published GitHub Release is the supported release. When a newer release is published, older releases stop receiving separate security builds. Install the latest release. That publication is the end of security support for the previous release.

## Secrets and credentials

Secrets used to build, release, or run this project (GitHub Actions secrets, the Supabase service role, Discord and webhook URLs) are stored in GitHub Actions or Supabase, not in the repository. Only the lead maintainer can read Actions secrets and the production Supabase project. A secret is rotated when it is exposed, when the person who held it should no longer have it, or when a provider tells us to replace it. The same review is required before anyone else is granted that access ([GOVERNANCE.md](GOVERNANCE.md)).

## Dependency and static-analysis thresholds

CI runs `npm audit --audit-level=high` on every pull request. A high or critical npm advisory fails that check, so the change is not merged through the normal rules. The Windows exe is published only after that main-branch history and the VirusTotal gate in [docs/TRUST_AND_SIGNING.md](docs/TRUST_AND_SIGNING.md).

CodeQL runs on every pull request and on every push to `main` (JavaScript/TypeScript, Python, and GitHub Actions). A high or critical CodeQL alert on the project has to be fixed, or dismissed in GitHub code scanning with a written reason, before it is treated as accepted. Findings that do not affect this project are not left as silent exceptions. [docs/vex.openvex.json](docs/vex.openvex.json) records that there are currently no “not affected” statements.

## What BP Dumper does (and does not)

BP Dumper:

- Searches for / accepts a path to your local Star Citizen install (`LIVE` / `Game.log` and log backups)
- Sends blueprint unlock and mission/session events to the official Dumper's Repo webhook using **your** personal API key (`dr_…`)
- Does **not** ask for RSI passwords, email passwords, or CIG account credentials
- Does **not** pull your craft bench or inventory from CIG servers

## Reporting a vulnerability

Please report security issues privately — do not open a public GitHub issue for exploitable vulnerabilities.

1. Use **GitHub private vulnerability reporting** on this repository (Security → Report a vulnerability), **or**
2. Open a Support ticket on dumpers-repo.com (preferred for authenticated members) and mark it as a security / bug report without posting exploit detail publicly.

Include:

- Affected component (site, BP Dumper, Edge Function name if known)
- Steps to reproduce
- Impact assessment
- Whether you have a suggested fix

We aim to acknowledge reports within **7 days** and to ship a fix or mitigation as quickly as practical for confirmed issues.

## Preferred disclosure

Coordinated disclosure: give us a reasonable window to patch before public write-ups. Credit is offered if you want it (unless you request anonymity).

## Response process

1. Acknowledge the report (target: within **7 days**).
2. Triage severity and affected component (site, Dumper Apps, Edge Function).
3. Develop and ship a fix or mitigation as quickly as practical for confirmed issues.
4. Credit the reporter in the advisory or release notes unless anonymity was requested.

## Public vulnerability data

When a vulnerability in **this project's results** is confirmed and addressed, we publish it via **GitHub Security Advisories** for this repository (and release notes when users should upgrade). There are no advisories published to date; that archive will grow as issues are disclosed.

See also [docs/SECURITY_ASSURANCE.md](docs/SECURITY_ASSURANCE.md) and [docs/VERIFY_RELEASE.md](docs/VERIFY_RELEASE.md).
