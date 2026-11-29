import { SITE_DESCRIPTION, SITE_OG_IMAGE, SITE_TITLE, SITE_URL } from './site'
import { SEO_LANDING_FAQS } from './seoFaqs'
import {
  blueprintSeoDescription,
  blueprintSeoTitle,
  getBlueprintBySeoSlug,
} from '../lib/blueprintSeoContent'
import { blueprintSeoPath } from '../lib/blueprintSeoSlug'

export type SeoPageConfig = {
  title: string
  description: string
  canonicalPath: string
  /** Optional og:image override (absolute or site path) */
  ogImage?: string
}

/** Paste Google Search Console HTML-tag content value here when verifying the property. */
export const SEO_GOOGLE_SITE_VERIFICATION = '' as const

export const SEO_PRERENDER_PATHS = [
  '/',
  '/blueprints',
  '/wikelo',
  '/targets',
  '/resources',
  '/mining-tracker',
  '/star-map',
  '/commodity-lookup',
  '/shop-cart',
  '/ship-shop',
  '/ship-rentals',
  '/loot-finder',
  '/executive-hangar',
  '/archive',
  '/bazaar',
] as const

export const SEO_SITEMAP_PATHS = [
  '/',
  '/blueprints/',
  '/wikelo/',
  '/targets/',
  '/resources/',
  '/mining-tracker/',
  '/star-map/',
  '/commodity-lookup/',
  '/shop-cart/',
  '/ship-shop/',
  '/ship-rentals/',
  '/loot-finder/',
  '/executive-hangar/',
  '/archive/',
  '/bazaar/',
  '/archive-guide.html',
  '/privacy/',
] as const

const pages: Record<string, SeoPageConfig> = {
  '/': {
    title: "Star Citizen Blueprint Tracker & Crafting Tools | Dumper's Repo",
    description:
      "The all-in-one Star Citizen companion for ship fitting, cargo hauling, mining, crafting blueprints, and Wikelo trades. Also flight profiles, shop runs, the Star Map, cave routes, and a member marketplace. Most tools work signed out.",
    canonicalPath: '/',
  },
  '/blueprints': {
    title: "Star Citizen Crafting Blueprint Database & Tracker | Dumper's Repo",
    description:
      'Free Star Citizen crafting blueprint database — browse craftable blueprint names by category from game data. Open Offline Mode for the full blueprint tracker with materials, mission rewards, and Dumper\'s Fair-Value Price (DFP).',
    canonicalPath: '/blueprints/',
  },
  '/wikelo': {
    title: "Wikelo Favors, Rep & Barter Trades Guide — Star Citizen | Dumper's Repo",
    description:
      'Complete Wikelo Emporium barter guide for Star Citizen — favors, reputation (rep), hand-in costs, rewards, customer rank, ships, armor, weapons, and gear. Search every trade in one place.',
    canonicalPath: '/wikelo/',
  },
  '/targets': {
    title: "Star Citizen Blueprint Mission Tracker | Dumper's Repo",
    description:
      'Star Citizen blueprint mission tracker — find which reputation contracts reward crafting blueprints, build a wishlist, track unlock progress, and sync with BP Dumper Live Tracker.',
    canonicalPath: '/targets/',
  },
  '/resources': {
    title: "Star Citizen Resource Tracker — Crafting Materials Stock | Dumper's Repo",
    description:
      'Track Star Citizen crafting resources in this browser. My Resources logs cargo and materials with notes and Dumper\'s Fair-Value Price (DFP). Can Craft shows blueprints you can make from that stock.',
    canonicalPath: '/resources/',
  },
  '/star-map': {
    title: "Star Map | Dumper's Repo",
    description:
      'Star Citizen star map for Stanton, Pyro, and Nyx. Click a planet, moon, or station for gravity, temperature, atmosphere, services, ores, gems, caves, trade terminals, and stores. Works signed out.',
    canonicalPath: '/star-map/',
  },
  '/mining-tracker': {
    title: "Star Citizen Mining Tracker — Ore Guide, RS & Ledgers | Dumper's Repo",
    description:
      'Star Citizen mining tracker with ore properties, location guide, cluster RS reference, spawn-weighted chances, and cave routes from where you are. RS Tracker, Mining Guide, and Caves work in Offline Mode.',
    canonicalPath: '/mining-tracker/',
  },
  '/commodity-lookup': {
    title: "Star Citizen UEX Lookup — Shops, Ships & Commodities | Dumper's Repo",
    description:
      'Look up Star Citizen shops for guns, ammo, ship components, armor, clothing, ships, commodities, food, drinks, medpens, and plushies. UEX prices and buy locations, plus commodity sell terminals.',
    canonicalPath: '/commodity-lookup/',
  },
  '/shop-cart': {
    title: "Shopping Cart | Dumper's Repo",
    description:
      'A browser shopping cart for Star Citizen shop goods from UEX Lookup. Separate from Fuzy\'s Ship Shop.',
    canonicalPath: '/shop-cart/',
  },
  '/ship-shop': {
    title: "Fuzy's Ship Shop | Dumper's Repo",
    description:
      "Build a Star Citizen ship loadout in Fuzy's Ship Shop, compare Pilot DPS and Burst DPS, and see where to buy the parts. Offline Mode keeps four builds in this browser.",
    canonicalPath: '/ship-shop/',
  },
  '/ship-rentals': {
    title: "Ship Rentals | Dumper's Repo",
    description:
      'Every Star Citizen ship rental counter in Stanton, Pyro, and Nyx, the ships each one rents, and the rental price. Works signed out.',
    canonicalPath: '/ship-rentals/',
  },
  '/loot-finder': {
    title: "Loot Finder | Dumper's Repo",
    description:
      'Search Star Citizen site loot by item or named site for Lazarus, Onyx, OLP/PAF, Checkmate / Orbituary / Ruin Contested Zones, Executive Hangar, QV Investigation, and Siege of Orison.',
    canonicalPath: '/loot-finder/',
  },
  '/executive-hangar': {
    title: "Executive Timer | Dumper's Repo",
    description:
      'Executive Timer — see when the Star Citizen Executive Hangar lights are green so the seven compboards can open it. The same clock on every server.',
    canonicalPath: '/executive-hangar/',
  },
  '/archive': {
    title: "Star Citizen Guides, Components & Lore Archive | Dumper's Repo",
    description:
      'Star Citizen information archive — member guides, faction standings, component database, ordnance reference, and resource lore for Dumper\'s Repo tools.',
    canonicalPath: '/archive/',
  },
  '/bazaar': {
    title: "Star Citizen Community Marketplace — WTB & WTS | Dumper's Repo",
    description:
      'The Bazaar — Star Citizen member WTB and WTS marketplace for crafted gear and blueprints. Sign in to buy, sell, and list with your community.',
    canonicalPath: '/bazaar/',
  },
  '/orders': {
    title: "My Listings — WTB & WTS Orders | Dumper's Repo",
    description:
      'Manage your Star Citizen WTB and WTS listings, sales, and marketplace history on Dumper\'s Repo.',
    canonicalPath: '/orders/',
  },
  '/smart-hauler': {
    title: "Smart Hauler — Cargo Runs | Dumper's Repo",
    description:
      'Plan Star Citizen cargo runs to a profit goal or a number of trades, or find buyers for cargo you already carry. Sign-in required.',
    canonicalPath: '/smart-hauler/',
  },
  '/flight-profile': {
    title: "Flight Profile — Sticks, Throttles & Maps | Dumper's Repo",
    description:
      "Map a Star Citizen joystick and HOTAS profile onto the VKB or Virpil controls you have mounted. Sign-in required.",
    canonicalPath: '/flight-profile/',
  },
  '/dumper-apps': {
    title: "Dumper Apps — BP Dumper, StarOrg-Strings & RSI+ | Dumper's Repo",
    description:
      'Download StarOrg-Strings and RSI+ in Offline Mode; BP Dumper downloads and API key need a free member account.',
    canonicalPath: '/dumper-apps/',
  },
  '/privacy': {
    title: "Privacy Policy | Dumper's Repo",
    description:
      "Privacy Policy for Dumper's Repo — how we collect, use, and share account, analytics, marketplace, and BP Dumper data.",
    canonicalPath: '/privacy/',
  },
}

export function getSeoForPath(pathname: string): SeoPageConfig {
  const path = normalizePath(pathname)

  const blueprintMatch = path.match(/^\/blueprints\/([^/]+)$/)
  if (blueprintMatch) {
    const slug = blueprintMatch[1]
    const bp = getBlueprintBySeoSlug(slug)
    if (bp) {
      return {
        title: blueprintSeoTitle(bp),
        description: blueprintSeoDescription(bp),
        canonicalPath: blueprintSeoPath(slug),
      }
    }
  }

  return (
    pages[path] ?? {
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      canonicalPath: path === '/' ? '/' : path,
    }
  )
}

export function absoluteUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path
  const base = SITE_URL.replace(/\/$/, '')
  if (!path || path === '/') return `${base}/`
  const withSlash = path.startsWith('/') ? path : `/${path}`
  return `${base}${withSlash}`
}

export function resolveOgImage(seo: SeoPageConfig): string {
  if (!seo.ogImage) return SITE_OG_IMAGE
  return absoluteUrl(seo.ogImage)
}

function normalizePath(pathname: string): string {
  if (!pathname) return '/'
  const bare = pathname.split('?')[0]?.split('#')[0] || '/'
  if (bare.length > 1 && bare.endsWith('/')) return bare.slice(0, -1)
  return bare || '/'
}

export function buildJsonLdGraph(): Record<string, unknown> {
  const url = absoluteUrl('/')
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${url}#website`,
        url,
        name: "Dumper's Repo",
        description: pages['/'].description,
        inLanguage: 'en',
        publisher: { '@id': `${url}#organization` },
      },
      {
        '@type': 'Organization',
        '@id': `${url}#organization`,
        name: "Dumper's Repo",
        url,
        logo: absoluteUrl('/favicon.png'),
        description: pages['/'].description,
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${url}#app`,
        name: "Dumper's Repo",
        applicationCategory: 'GameApplication',
        operatingSystem: 'Web',
        url,
        description: pages['/'].description,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        featureList: [
          'Blueprints',
          'Mission Tracker',
          'Wikelo',
          'Resource Tracker',
          'Smart Hauler',
          'Mining Tracker — ore guide, rock calculator, and cave routes',
          'Star Map',
          'Smart Cracker',
          'Flight Profile',
          "Fuzy's Ship Shop",
          'Ship Rentals',
          'UEX Lookup',
          'Loot Finder',
          'Shopping Cart',
          'Executive Timer',
          'The Bazaar',
          'My Listings',
          'Info Archive',
          "Dumper's Fair-Value Price (DFP)",
          'BP Dumper',
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        mainEntity: SEO_LANDING_FAQS.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.a,
          },
        })),
      },
    ],
  }
}
