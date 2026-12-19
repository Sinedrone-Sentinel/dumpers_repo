/** Dumper Apps page — BP Dumper, StarOrg-Strings, RSI+, SC Deck. */

export const DUMPER_APPS_PATH = '/dumper-apps' as const

export type DumperAppTabId = 'bp-dumper' | 'starorg-strings' | 'rsi-plus' | 'sc-deck'

export const DUMPER_APP_TABS: {
  id: DumperAppTabId
  label: string
  shortLabel: string
}[] = [
  { id: 'bp-dumper', label: 'BP Dumper', shortLabel: 'BP Dumper' },
  { id: 'starorg-strings', label: 'StarOrg Codex', shortLabel: 'Codex' },
  { id: 'rsi-plus', label: 'RSI+', shortLabel: 'RSI+' },
  { id: 'sc-deck', label: 'SC Deck', shortLabel: 'SC Deck' },
]

export const DEFAULT_DUMPER_APP_TAB: DumperAppTabId = 'bp-dumper'

export function parseDumperAppTab(raw: unknown): DumperAppTabId {
  const value = String(raw || '').trim().toLowerCase()
  if (value === 'starorg-strings' || value === 'starorg' || value === 'codex') return 'starorg-strings'
  if (value === 'rsi-plus' || value === 'rsi+' || value === 'rsi') return 'rsi-plus'
  if (value === 'sc-deck' || value === 'scdeck') return 'sc-deck'
  if (value === 'bp-dumper' || value === 'bp' || value === 'dumper') return 'bp-dumper'
  return DEFAULT_DUMPER_APP_TAB
}

/** StarOrg Codex (starorg-strings) GitHub releases. */
export const STARORG_STRINGS_REPO = 'voidput/starorg-strings' as const
export const STARORG_STRINGS_RELEASES_API =
  `https://api.github.com/repos/${STARORG_STRINGS_REPO}/releases/latest` as const
export const STARORG_STRINGS_RELEASES_PAGE =
  `https://github.com/${STARORG_STRINGS_REPO}/releases` as const
export const STARORG_STRINGS_DISPLAY_NAME = 'StarOrg-Strings' as const
export const STARORG_STRINGS_PRODUCT_NAME = 'StarOrg Codex' as const

/** Microsoft Store product StarOrg Codex. Recommended Windows install. */
export const STARORG_CODEX_STORE_PRODUCT_ID = '9NWHZD6MLMLD' as const

export const STARORG_CODEX_STORE_URL =
  `https://apps.microsoft.com/detail/${STARORG_CODEX_STORE_PRODUCT_ID}` as const

/**
 * RSI+ Chrome Web Store listing (StarOrg).
 * Extension id jpdcafgdkkhgffohcddpebmippacbide — update if the listing URL changes.
 */
export const RSI_PLUS_DISPLAY_NAME = 'RSI+' as const
export const RSI_PLUS_CHROME_STORE_URL =
  'https://chromewebstore.google.com/detail/rsi+/jpdcafgdkkhgffohcddpebmippacbide' as const

/**
 * Bob SC Deck (scdeck.nerdswork.net). Downloads link to the author's site; bump the
 * version, date, sizes and SHA-256 here when a new build ships there.
 * Screenshots are copied into public/dumper-apps/sc-deck/ because the author's site
 * serves images only after its browser check, so hotlinked images would not load.
 */
export const SC_DECK_DISPLAY_NAME = 'Bob SC Deck' as const
export const SC_DECK_SITE_URL = 'https://scdeck.nerdswork.net/' as const
export const SC_DECK_VERSION = '0.3.3' as const
export const SC_DECK_RELEASE_DATE = '2026-12-19' as const
export const SC_DECK_APK_URL =
  `https://scdeck.nerdswork.net/download/bob-sc-deck-${SC_DECK_VERSION}.apk` as const
export const SC_DECK_APK_SIZE = '7.5 MB' as const
export const SC_DECK_APK_SHA256 =
  '2c6e737803e1b143fb0f04fff02f8276779f6ea1090385017786ade28a2f0dd0' as const
export const SC_DECK_BRIDGE_URL =
  `https://scdeck.nerdswork.net/download/bob-sc-deck-bridge-${SC_DECK_VERSION}.zip` as const
export const SC_DECK_BRIDGE_SIZE = '40.1 MB' as const
export const SC_DECK_BRIDGE_SHA256 =
  '60cf356fc65267af9ed4b0565d3ec7878544e5efd35aca32c4ea450c07137403' as const
export const SC_DECK_SCREENSHOT_BASE = '/dumper-apps/sc-deck' as const
