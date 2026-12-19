import React from 'react'
import {
  SC_DECK_APK_SHA256,
  SC_DECK_APK_SIZE,
  SC_DECK_APK_URL,
  SC_DECK_BRIDGE_SHA256,
  SC_DECK_BRIDGE_SIZE,
  SC_DECK_BRIDGE_URL,
  SC_DECK_DISPLAY_NAME,
  SC_DECK_RELEASE_DATE,
  SC_DECK_SCREENSHOT_BASE,
  SC_DECK_SITE_URL,
  SC_DECK_VERSION,
} from '../../config/dumperApps'
import AppDownloadCard from './AppDownloadCard'

type ScreenshotGroup = { title: string; layout: 'phone' | 'wide'; shots: string[] }

const SCREENSHOT_GROUPS: ScreenshotGroup[] = [
  {
    title: 'Phone (portrait)',
    layout: 'phone',
    shots: [
      'phone-412x915-demo-layout-edit',
      'phone-412x915-demo',
      'phone-412x915-desktop-app',
      'phone-412x915-feedback',
      'phone-412x915-find-check-empty',
      'phone-412x915-find',
      'phone-412x915-settings',
      'phone-412x915-welcome',
    ],
  },
  {
    title: 'Phone, small screen',
    layout: 'phone',
    shots: [
      'phone-360x800-demo-layout-edit',
      'phone-360x800-demo',
      'phone-360x800-desktop-app',
      'phone-360x800-feedback',
      'phone-360x800-find-check-empty',
      'phone-360x800-find',
      'phone-360x800-settings',
      'phone-360x800-welcome',
    ],
  },
  {
    title: 'Phone MFD screens',
    layout: 'wide',
    shots: [
      'phone-comms',
      'phone-debug',
      'phone-flight',
      'phone-power',
      'phone-prospector-work',
      'phone-quantum',
      'phone-status',
      'phone-work',
    ],
  },
  {
    title: 'Tablet: two MFDs per ship',
    layout: 'wide',
    shots: [
      'tablet-cutlass-quantum-comms',
      'tablet-gladius-power-flight',
      'tablet-hullc-flight-comms',
      'tablet-onfoot-status-comms',
      'tablet-prospector-work-flight',
      'tablet-unknown-flight-power',
      'tablet-ursa-flight-power',
    ],
  },
  {
    title: 'MFD screens (tablet size)',
    layout: 'wide',
    shots: [
      'mfd-comms-1280x800',
      'mfd-debug-1280x800',
      'mfd-flight-1280x800',
      'mfd-power-1280x800',
      'mfd-quantum-1280x800',
      'mfd-status-1280x800',
      'mfd-work-1280x800',
    ],
  },
  {
    title: 'Demo mode',
    layout: 'wide',
    shots: [
      'demo-flying-flight',
      'demo-landing-comms',
      'demo-layout-edit',
      'demo-mining-work',
      'demo-qt-quantum',
      'demo-warnings-status',
    ],
  },
  {
    title: 'Manufacturer themes',
    layout: 'wide',
    shots: [
      'theme-aegis-flight',
      'theme-anvil-flight',
      'theme-aopoa-flight',
      'theme-argo-flight',
      'theme-banu-flight',
      'theme-bob-flight',
      'theme-cnou-flight',
      'theme-crusader-flight',
      'theme-drake-flight',
      'theme-esperia-flight',
      'theme-gatac-flight',
      'theme-greycat-flight',
      'theme-kruger-flight',
      'theme-mirai-flight',
      'theme-misc-flight',
      'theme-origin-flight',
      'theme-rsi-flight',
      'theme-tablet-aegis',
      'theme-tablet-drake',
      'theme-tablet-misc',
      'theme-tablet-origin',
      'theme-tumbril-flight',
    ],
  },
  {
    title: 'States: pairing, link, safety',
    layout: 'wide',
    shots: ['state-game-offline', 'state-hold-to-confirm', 'state-no-link', 'state-unpaired'],
  },
]

function screenshotCaption(name: string): string {
  return name
    .replace(/-\d+x\d+/g, '')
    .replace(/-/g, ' ')
    .toUpperCase()
}

const FEATURES: { title: string; body: React.ReactNode }[] = [
  {
    title: 'MFD screens:',
    body: 'FLIGHT (speed, heading, G, altitude, landing), POWER (pips, shields, weapons, coolers), QUANTUM (spool, route, fuel), WORK (mining, salvage and scanning), STATUS (annunciators, damage, warnings), COMMS/ATC (hail, landing and docking requests, hangar) and DEBUG.',
  },
  {
    title: 'Per-ship profiles:',
    body: 'the MFDs follow the ship you sit in: a mining ship gets the mining screen first, a fighter gets power and weapons. Keys a ship does not have are dimmed.',
  },
  {
    title: 'Manufacturer themes:',
    body: 'colours and frames styled after each ship maker (18 looks), chosen automatically.',
  },
  {
    title: 'Soft-keys',
    body: "trigger the game's own triggerable actions (gear, VTOL, doors, lights, quantum, mining modes...).",
  },
  {
    title: 'Safety:',
    body: (
      <>
        dangerous keys (self-destruct, eject, emergency exit, power off) need hold-to-confirm in the app{' '}
        <i>and</i> an armed confirmation at the bridge. The game stays on <b>Local Only</b>: only the bridge on
        your PC talks to it.
      </>
    ),
  },
  {
    title: 'Demo mode:',
    body: 'a full simulated sortie (take-off, quantum, mining, warnings, landing) with no PC at all.',
  },
  {
    title: 'Layout editor:',
    body: 'long-press the ship name on an MFD to move, swap, add or remove keys and pick which MFDs a ship profile shows; export/import as a file, or push the layout to your PC.',
  },
  {
    title: 'Pairing:',
    body: 'Find my PC (network discovery + scan, or type the PC name), then a 6-digit code shown on the PC. Each device gets its own token; revoke a device on the PC at any time.',
  },
  {
    title: 'Updates:',
    body: 'in-app updater with stable and beta channels; every download is checked before Android installs it.',
  },
  {
    title: 'Feedback:',
    body: 'SEND FEEDBACK in the app (a note plus up to 3 screenshots).',
  },
]

const TELEMETRY_OPTIONS: { rawKey: string; label: string; setTo: React.ReactNode }[] = [
  {
    rawKey: '@pause_OptionsLocalServicesAccess',
    label: 'Local Services Access',
    setTo: (
      <>
        <b>Local Only</b> (never External)
      </>
    ),
  },
  { rawKey: '@pause_OptionsGameTelemetryEnabled', label: 'Game Telemetry', setTo: <b>Yes</b> },
  {
    rawKey: '@pause_OptionsGameTelemetryTriggerActions',
    label: 'Game Telemetry Actions',
    setTo: (
      <>
        <b>Yes</b> (otherwise read-only)
      </>
    ),
  },
  {
    rawKey: '@pause_OptionsGameTelemetryDebugInfo',
    label: 'Game Telemetry Debug Info',
    setTo: 'optional (DEBUG screen)',
  },
  {
    rawKey: '@pause_OptionsGameTelemetryPassphrase',
    label: 'Copy passphrase',
    setTo: (
      <>
        <b>click once</b> (copies it)
      </>
    ),
  },
  {
    rawKey: '@pause_OptionsGameTelemetryRegeneratePassphrase',
    label: 'Regenerate passphrase',
    setTo: 'leave alone',
  },
]

const FAQ: { q: string; a: string }[] = [
  {
    q: 'Why do I need something on the PC?',
    a: "The game's Game Telemetry API only listens on the PC itself (127.0.0.1) when Local Services Access is Local Only, which is the safe setting. The bridge is the one program that talks to it and shares the data with your paired devices on your home network. DEMO and app updates do not need it.",
  },
  {
    q: 'Is it allowed?',
    a: 'It uses only the official Game Telemetry API and its triggerable actions, the way the game offers them. It does not read game memory, inject anything, change game files or automate input. Fan-made, not affiliated with Cloud Imperium Games / Roberts Space Industries.',
  },
  {
    q: 'What data leaves my PC?',
    a: 'None. Telemetry goes from the game to the bridge to your paired devices on your own network. The only thing ever sent out is feedback you choose to send (your note, screenshots you pick, and the app version, device model and screen size). Update checks download the update list and the app.',
  },
  {
    q: 'Which devices?',
    a: 'Android 8+ phones and tablets. The PC bridge needs Windows 10/11 64-bit.',
  },
]

const CHANGELOG: { version: string; items: string[] }[] = [
  {
    version: '0.3.3 (versionCode 6, stable) - 2026-12-19',
    items: [
      'Find my PC reworked for phones: BACK and TRY DEMO at the top, the phone\'s back gesture returns to the DEMO / FIND MY PC choice, no error before you press CHECK, compact field with CHECK and SCAN AGAIN below it, "Not on your home Wi-Fi? Try DEMO" hint.',
      'Demo bar, layout editor and Settings fit small phones (360 dp): buttons wrap instead of being cut off.',
      'SEND FEEDBACK can now send straight to Bob (your note + up to 3 screenshots, shrunk before upload); SHARE ELSEWHERE still opens the share sheet.',
      'GET THE DESKTOP APP (Find my PC and Settings): link to the PC bridge download with copy and share buttons.',
      "Updates now also come from Bob's update server, so the app can update without a paired PC (a paired PC still wins).",
    ],
  },
  {
    version: '0.3.2 (versionCode 5, stable) - 2026-12-19',
    items: [
      'First launch: choose DEMO (no PC needed) or FIND MY PC.',
      'Demo works fully offline: simulator, ship + theme picker, layout edit, per-profile save, export/import via the share sheet.',
      'Push layout to PC and Check for updates explain what they need (a paired PC) instead of failing.',
      'New SEND FEEDBACK (demo bar and Settings): shares app version, device model, screen size, current ship and theme for your notes and screenshots.',
    ],
  },
  {
    version: '0.3.1 (versionCode 4, stable) - 2026-12-19',
    items: [
      'Fix: MFD glass background was drawn partly transparent (looked washed out on some screens).',
      "Demo: amber edge + 'DEMO - SIMULATED DATA, NOTHING IS SENT' line under the page instead of a box over the instruments.",
      'Layout edit: edits always apply to the latest layout (no lost edits after several changes in a row).',
      'Includes everything from 0.3.0 (demo mode, layout edit, in-app updates).',
    ],
  },
  {
    version: '0.3.0 (versionCode 3, stable) - 2026-12-19',
    items: [
      'Demo mode (no PC needed): simulator loop with flight, QT spool/travel, mining, warnings and landing; ship + manufacturer preview; DEMO banner, nothing is sent; hide it in Settings.',
      'Layout edit (demo or live): long-press the ship name on an MFD; move/swap, replace, add, remove soft-keys; choose MFDs, order and tablet left/right; saved per ship profile; export/import JSON; push to the PC (backup first).',
      'In-app updates from the paired PC (or a fallback URL): changelog first, SHA-256 + same-signing-key checks, Android installer; beta channel toggle. 0.3.0 is the last manual install.',
      'Header: ship name no longer touches the subtitle.',
    ],
  },
  {
    version: '0.2.0 (versionCode 2, stable) - 2026-12-19',
    items: [
      "Manufacturer MFD themes: 17 manufacturers + the generic Bob theme, picked from the ship's manufacturer (or class prefix), switched live with the ship; owner override in Settings > MFD theme. Themes live in themes.json on the PC.",
      '(Manual install; no updater yet.)',
    ],
  },
  {
    version: '0.1.0 (versionCode 1, stable) - 2026-12-19',
    items: [
      'First native app: MFDs FLIGHT / POWER / QUANTUM / MINING-SALVAGE / STATUS / COMMS-ATC / DEBUG, phone pager and tablet split, Find my PC (mDNS + subnet scan), 6-digit pairing code, per-ship MFD profiles. (Manual install.)',
    ],
  },
]

const H2 = 'text-sm font-semibold uppercase tracking-wide text-orange-400'
const H3 = 'text-sm font-semibold text-white'
const BODY = 'text-sm text-slate-400 leading-relaxed'

export default function ScDeckPanel() {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <span className="site-badge-amber text-[10px] font-semibold uppercase tracking-wide">Fan-made tool</span>
        <h2 className="text-xl font-bold tracking-wide text-white">BOB SC DECK</h2>
        <p className={BODY}>
          Turn a phone or tablet into cockpit MFD touch panels for Star Citizen: live flight, power, quantum,
          mining and status readouts plus soft-keys that press the game&apos;s own actions. Fan-made, free, not
          affiliated with Cloud Imperium Games or Roberts Space Industries.
        </p>
        <a
          href={SC_DECK_SITE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-sm text-orange-400 hover:text-orange-300"
        >
          scdeck.nerdswork.net →
        </a>
      </header>

      <section className="space-y-3">
        <h3 className={H2}>Download</h3>
        <div className="space-y-2">
          <AppDownloadCard
            href={SC_DECK_APK_URL}
            label="Download the Android app (APK)"
            meta={`${SC_DECK_VERSION} · ${SC_DECK_RELEASE_DATE} · ${SC_DECK_APK_SIZE}`}
            description={`SHA-256 ${SC_DECK_APK_SHA256}`}
            recommended
          />
          <AppDownloadCard
            href={SC_DECK_BRIDGE_URL}
            label="Download the PC bridge (Windows zip)"
            meta={`${SC_DECK_VERSION} · ${SC_DECK_RELEASE_DATE} · ${SC_DECK_BRIDGE_SIZE}`}
            description={`SHA-256 ${SC_DECK_BRIDGE_SHA256}`}
          />
        </div>
        <p className="text-xs text-slate-500 leading-relaxed">
          Android 8 or newer. Install the APK, allow &quot;install unknown apps&quot; for your browser once.
          Updates come inside the app afterwards (checked with SHA-256 and the app&apos;s signing key). The PC
          bridge is only needed for live game control; DEMO works without a PC.
        </p>
      </section>

      <section className="space-y-3">
        <h3 className={H2}>About the app</h3>
        <p className={BODY}>
          {SC_DECK_DISPLAY_NAME} draws multi-function displays (MFDs) like the ones in a cockpit. On a phone you
          swipe between screens; on a tablet two MFDs sit side by side. A small bridge on your gaming PC reads the
          game&apos;s official Game Telemetry API (it only answers on the PC itself) and passes the data to the app
          over your home network.
        </p>
        <h4 className={H3}>Features</h4>
        <ul className="space-y-1.5 text-sm text-slate-400">
          {FEATURES.map((f) => (
            <li key={f.title} className="flex gap-2">
              <span className="shrink-0 text-orange-500">•</span>
              <span>
                <b className="text-slate-200">{f.title}</b> {f.body}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-4">
        <h3 className={H2}>Set it up</h3>

        <div className="space-y-1.5">
          <h4 className={H3}>1. Phone or tablet</h4>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-400">
            <li>Download the APK above on the device and open it; allow installs from your browser when Android asks.</li>
            <li>
              Open {SC_DECK_DISPLAY_NAME} and tap <b className="text-slate-200">DEMO</b> to try everything without a
              PC: switch ships and makers, try LAYOUT EDIT.
            </li>
          </ol>
        </div>

        <div className="space-y-1.5">
          <h4 className={H3}>2. Gaming PC (Windows 10/11)</h4>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-400">
            <li>
              Download the PC bridge zip above. Right-click it &gt; Properties &gt; tick{' '}
              <b className="text-slate-200">Unblock</b> &gt; OK, then Extract All.
            </li>
            <li>
              Right-click <b className="text-slate-200">install.ps1</b> &gt;{' '}
              <b className="text-slate-200">Run with PowerShell</b>. Windows asks once to add a firewall rule (TCP
              8742, your home network only). Nothing else is changed and nothing starts with Windows unless you ask
              for it.
            </li>
          </ol>
        </div>

        <div className="space-y-2">
          <h4 className={H3}>3. Star Citizen telemetry options</h4>
          <p className={BODY}>
            In game: <b className="text-slate-200">Esc &gt; Options &gt; Comms, FOIP, VR &amp; Head Tracking</b>, at
            the bottom. Some test builds show raw keys instead of labels; this is what they mean:
          </p>
          <div className="site-table-wrap">
            <table className="site-table text-sm">
              <thead>
                <tr>
                  <th>Raw key on screen</th>
                  <th>Label</th>
                  <th>Set to</th>
                </tr>
              </thead>
              <tbody>
                {TELEMETRY_OPTIONS.map((row) => (
                  <tr key={row.rawKey}>
                    <td>
                      <code className="text-xs text-slate-300 break-all">{row.rawKey}</code>
                    </td>
                    <td>{row.label}</td>
                    <td>{row.setTo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={BODY}>
            Then on the PC: Start menu &gt;{' '}
            <b className="text-slate-200">Bob SC Deck - Save passphrase from clipboard</b>.
          </p>
        </div>

        <div className="space-y-1.5">
          <h4 className={H3}>4. Pair</h4>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-400">
            <li>
              PC: Start menu &gt; <b className="text-slate-200">Bob SC Deck - Show pairing code</b> (6 digits, valid
              2 minutes).
            </li>
            <li>
              App: <b className="text-slate-200">FIND MY PC</b> &gt; tap your PC &gt; enter the code. Phone and PC
              must be on the same home network.
            </li>
          </ol>
        </div>
      </section>

      <section className="space-y-4">
        <div className="space-y-1">
          <h3 className={H2}>Screenshots</h3>
          <p className="text-xs text-slate-500">Rendered from the app itself (demo data). Tap an image for the full size.</p>
        </div>
        {SCREENSHOT_GROUPS.map((group) => (
          <div key={group.title} className="space-y-2">
            <h4 className={H3}>{group.title}</h4>
            <div
              className={
                group.layout === 'phone'
                  ? 'grid grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-8'
                  : 'grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3'
              }
            >
              {group.shots.map((name) => {
                const src = `${SC_DECK_SCREENSHOT_BASE}/${name}.webp`
                const caption = screenshotCaption(name)
                return (
                  <figure key={name} className="space-y-1">
                    <a href={src} target="_blank" rel="noopener noreferrer" className="block">
                      <img
                        src={src}
                        alt={caption}
                        loading="lazy"
                        className="w-full rounded-md border border-slate-700/60 bg-slate-950 transition-colors hover:border-orange-400/60"
                      />
                    </a>
                    <figcaption className="text-center text-[10px] tracking-wide text-slate-500">
                      {caption}
                    </figcaption>
                  </figure>
                )
              })}
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <h3 className={H2}>FAQ</h3>
        {FAQ.map((item) => (
          <details key={item.q} className="site-card rounded-lg px-4 py-2.5">
            <summary className="cursor-pointer text-sm font-medium text-slate-200">{item.q}</summary>
            <p className={`mt-2 ${BODY}`}>{item.a}</p>
          </details>
        ))}
      </section>

      <section className="space-y-3">
        <h3 className={H2}>Changelog</h3>
        {CHANGELOG.map((entry) => (
          <div key={entry.version} className="space-y-1">
            <h4 className={H3}>{entry.version}</h4>
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-400">
              {entry.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <footer className="site-divider pt-4 text-xs text-slate-500 leading-relaxed">
        Bob SC Deck is a fan project. Star Citizen is a trademark of Cloud Imperium Rights LLC; this project is not
        endorsed by or affiliated with Cloud Imperium Games or Roberts Space Industries. No game assets are used;
        all images are drawn by the app.
      </footer>
    </div>
  )
}
