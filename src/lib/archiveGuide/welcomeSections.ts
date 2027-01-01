export const ARCHIVE_GUIDE_META = {
  title: "Dumper's Repo",
  subtitle:
    'A community-driven platform for Star Citizen crafting, resource tracking, and fair-value pricing.',
  documentTitle: "Dumper's Repo - Complete Archive Guide",
}

export const ABOUT_SECTION = {
  id: 'about',
  title: "What is Dumper's Repo?",
  paragraphs: [
    "**Dumper's Repo** is a comprehensive toolkit for Star Citizen players who want to engage with the game's crafting and economy systems without getting ripped off.",
    "Whether you're tracking which blueprints you've unlocked, fitting a ship, planning a cargo run, managing your mined resources, coordinating crafting orders with your org, or just trying to figure out what a fair price is for that pile of Quantanium you just refined — Dumper's Repo has you covered.",
    'The site is designed to be a one-stop shop for crafters, miners, and traders who want transparency and fairness in their in-game economic activities.',
  ],
}

export const OFFLINE_MODE_SECTION = {
  id: 'offline-mode',
  title: 'Offline Mode',
  intro:
    'Want to try out the tools before signing up? From the public home page, choose **Browse tools offline** (or **Continue in Offline Mode**). Offline Mode lets you explore most features without creating an account. That choice is remembered in this browser, so a bookmark opens the tool instead of the sign-in page.',
  worksOffline: [
    '**Blueprints** — every blueprint with its crafting materials, quality sliders, and DFP values. Mark the ones you have unlocked (saved in this browser)',
    '**Mission Tracker** — browse every faction\'s missions and build your tracking list (saved in this browser)',
    '**Inventory Tracker** — log your stock and see which blueprints you can craft and which Wikelo trades you can make with it (saved in this browser)',
    '**Mining Tracker** — RS signature reference, the Rock Calculator, the Mining Guide, and Caves with a route from where you are',
    '**Wikelo** — every barter trade, what to hand in, and what you get back',
    '**UEX Lookup** — where to buy guns, ammo, ship components, armor, clothing, ships, commodities, food, drinks, medpens, and plushies, and where to sell commodities',
    '**Shopping Cart** — a browser list of shop buys, separate from Fuzy\'s Ship Shop. Calculate a route with Fewest Stops, Cheapest, or Efficient',
    '**Fuzy\'s Ship Shop** — build a ship loadout, compare Pilot Burst DPS and Ship Burst DPS, and see where to buy the parts. Builds save in this browser until you sign in',
    '**Loot Finder** — what can drop at Lazarus, Onyx, OLP/PAF, Checkmate / Orbituary / Ruin Contested Zones, Executive Hangar, QV Investigation, and Siege of Orison (including Clothing and NPC Gear enemies wear)',
    '**Executive Timer** — when the five hangar lights are green so the seven compboards can open it',
    '**Information Archive** — site guide plus component, ordnance, faction, and lore references',
    '**Request Services** — call 3rd party services like Medrunner',
    '**The Bazaar** — see how many listings are open',
    '**Notepad** — the pen-and-pad button in the top right corner opens a quick note pad (saved in this browser)',
  ],
  membersOnly: [
    '**Smart Cracker** — sign in to plan mining ship loadouts (a factory Default plus 3 custom slots per ship), load premade builds, and get crack plans, throttle, and gadget advice for each rock. RSI Handle verification is not required',
    '**AI Advisor** (in Smart Cracker) — chat about your mining loadout and ask where to buy mining heads, modules, and gadgets',
    '**Smart Hauler** — plan a cargo run to a profit goal or a number of trades, checked against live UEX stock, or find buyers for cargo you already carry',
    '**Ship Hangar** — save ships from the avatar menu or Fuzy\'s Ship Shop. A signed-in hangar holds 10 ships, and 20 when your RSI handle is verified. Adding from the shop keeps that build',
    '**Help Chat** — ask how anything on the site works, from any page',
    'Both AI chats run on your own free Gemini key — set it up once and it covers both',
    '**Mining Ledgers** — crew payout books for mining runs: shares, deductions, and paid status (verified RSI Handle)',
    '**Crafting Wishlists** — up to 10 named lists of blueprints, checked against your stock at the exact qualities you need',
    '**My Listings + The Bazaar** — post one WTB and one WTS listing, buy and sell with other members, deal chat, and trade ratings (verified RSI Handle)',
    '**Dumper Apps + Live Mission Tracker** — StarOrg-Strings and RSI+ downloads in Offline Mode; BP Dumper (member) syncs unlocks from your game log while Live Tracker watches active missions',
    '**Friends** — see friends\' blueprint collections and resource stock (verified RSI Handle)',
    '**Partner services** — request help from partner orgs through Request Services (verified RSI Handle)',
    '**Notifications + Discord Webhooks** — trade, friend, and BP Dumper alerts in the site and in your own Discord channel',
    '**Partnership + Contribute** — org leaders can offer services to members; members can apply to help build the site on GitHub',
    '**Support tickets** — get help from site staff',
    '**Sync everywhere** — your blueprints, tracker, resources, loadouts, and Notepad follow you to any device',
  ],
  migration:
    'Offline progress is stored in your browser using the same IDs as member accounts. Old offline data from before a recent update is cleared automatically when you visit. On your **first sign-in**, you must finish welcome onboarding before member tools unlock; when that flow appears, valid offline data migrates to your account — unmatched or outdated items are skipped, not forced in. If you already have an account, your offline stash stays separate in the browser.',
  footnote:
    "Offline data is stored in your browser. It persists across sessions but won't sync between devices or browsers until you create an account. If you opened the site from Facebook, Discord, or Instagram, open dumpers-repo.com in Safari (iPhone) or Chrome (Android) before signing in — Offline Mode still works from those apps.",
}

export const DFP_SECTION = {
  id: 'dfp',
  title: "Why Dumper's Fair-Value Price (DFP)?",
  problem: {
    title: 'The Problem',
    body: '"Grey market" trading sites are plagued with price gouging. People asking 5 billion aUEC for items that take maybe an hour to acquire yourself. It\'s predatory, it\'s frustrating, and CIG/RSI rightfully despises these practices.',
  },
  solution: {
    title: 'The Solution',
    intro:
      "**Dumper's Fair-Value Price (DFP)** is a pricing system that calculates what resources and crafted items are actually worth based on:",
    bullets: [
      'Time investment required to acquire/craft',
      'Resource rarity and availability',
      'Quality tier (Q1-1000 scale with exponential value curves; Purchased (Q0) is valued like Q500). Band 6 DFP is 1.5 times the quality curve, Band 7 is 3 times, and Band 8 is 5 times',
      'Blueprint acquisition difficulty and reputation requirements',
    ],
  },
  goal: {
    title: 'The Goal',
    body: 'Create a pricing standard the community can rally behind. When everyone uses DFP, buyers know they\'re getting fair deals, sellers know they\'re being compensated fairly, and the exploitative grey market loses its power.',
  },
}

export const RATINGS_SECTION = {
  id: 'ratings',
  title: 'Buyer & Seller Ratings',
  intro:
    'My Listings and The Bazaar use one **reputation rating system** for both **WTB** (want to buy) and **WTS** (want to sell) listings. There is no separate sell rating — the same 1–5 star archive flow and buyer/seller scores apply to both tags.',
  wtbWts: {
    title: 'WTB vs WTS — who is the buyer?',
    items: [
      '**WTB** — you list items you want; sellers claim lines from your listing on The Bazaar. You are the **buyer**; they are the seller.',
      '**WTS** — you list stock for sale; buyers pick lines from your listing on The Bazaar. You are the **seller**; they are the buyer.',
      'Every purchase or sale claim is a separate child transaction — same rating flow as any other deal.',
      'Ratings always land in the same two buckets: **buyer rep** and **seller rep**, regardless of tag.',
    ],
  },
  asBuyer: {
    title: 'As a Buyer',
    items: [
      '**WTB:** post items on My Listings; after pickup confirm on **Active**, open **Completed** and click **Archive & rate**',
      '**WTS:** buy items on The Bazaar Buy from Sellers tab; confirm pickup on My Listings → **Active**, then **Archive & rate** on **Completed**',
      'Rate the other party 1–5 stars in the archive modal — this is required, not optional',
      'Your buyer rep helps sellers decide whether to trade with you',
    ],
  },
  asSeller: {
    title: 'As a Seller',
    items: [
      '**WTB:** claim lines on The Bazaar Sell to Buyers tab, complete craft, then **Archive & rate** the buyer from **Rate completed orders** or My Listings → **Completed**',
      '**WTS:** mark ready on The Bazaar when the buyer can pick up; after they confirm pickup, **Archive & rate** from **The Bazaar → Rate completed orders** or My Listings → **Completed**',
      'Your seller rep is visible on listings and buy requests',
      'Higher ratings build trust for both crafting for buyers and direct sales',
    ],
  },
  note: 'Both buyers and sellers must have a verified RSI Handle to participate in the order system. This ensures accountability and helps prevent scams.',
}

export const ORDER_LIFECYCLE_SECTION = {
  id: 'order-lifecycle',
  title: 'How a WTB/WTS Deal Finishes',
  intro:
    'Every marketplace trade follows the same stages on **My Listings** and **The Bazaar**. The physical handoff happens in Star Citizen; the site tracks status, deadlines, and reputation.',
  steps: [
    {
      title: '1. Pick items to buy or sell',
      body: 'A **WTB** seller claims lines on The Bazaar **Sell to Buyers** tab, or a buyer picks items from a **WTS** listing on the **Buy from Sellers** tab. Each selection becomes its own transaction, and both sides see the other party’s **in-game name** on the order card — add them in Star Citizen to coordinate. After both are on the deal, **Message** opens a private chat (verified RSI Handle required on both sides).',
    },
    {
      title: '2. Seller prepares the order',
      body: 'WTB: seller crafts and marks ready. WTS: seller marks ready for pickup. All seller actions appear **directly on the order card** on The Bazaar — status callouts explain what to do next.',
    },
    {
      title: '3. Buyer confirms pickup',
      body: 'After the seller marks ready, the buyer clicks **Confirm pickup** on **My Listings → Active**. The order moves to **Completed** — pickup is not the final step.',
    },
    {
      title: '4. Both archive & rate (required)',
      body: 'Each party must click the purple **Archive & rate** button to submit a 1–5 star rating. Buyers: **My Listings → Completed**. Sellers: **The Bazaar → Rate completed orders** or **My Listings → Completed**. Until both rate, new trades on The Bazaar stay paused.',
    },
  ],
  reminders: [
    'Header **Notifications** include clickable links (Confirm pickup, Archive & rate, Browse the Bazaar, Open chat, etc.)',
    'If the other party rates first, you have **24 hours** to archive & rate or a 5-star rating is auto-applied on your behalf',
    'Use **Report Problem** on Active if goods were not received — do not wait for the 72-hour auto-complete',
  ],
}

export const PENDING_REP_SECTION = {
  id: 'pending-rep',
  title: 'Building Your Reputation',
  intro:
    'New members start with **"Pending" reputation** until they complete **5 items** as a buyer or as a seller (WTB or WTS). Quantity on a craft line counts — two of the same item on one deal is two. During this time, limits apply by **role**, not by tag:',
  buyerLimits: {
    title: 'Pending Buyer Limits',
    items: [
      'Applies when you are the **buyer** — WTB transactions in progress and WTS purchases',
      'Maximum of 2 active buyer-side transactions at a time',
      'Total buyer-side value capped at 1,000,000 aUEC (site limit while reputation is pending)',
      'Your open WTB/WTS **listings** do not count — only transactions someone has started',
      'Limits lift after 5 completed items as a buyer',
    ],
  },
  sellerLimits: {
    title: 'Pending Seller Limits',
    items: [
      'Applies when you are the **seller** — WTB sale claims and active WTS sales (each selected item counts toward the 5)',
      'Can only have 1 active seller-side job at a time',
      'Complete or release it before starting another WTB or WTS handoff',
      'Limits lift after 5 completed items as a seller',
      'After that, others see your star rating (X.X) plus average delivery time (ddd:HH:mm from accept to ready). Click a visible star rating to read optional comments (reviewers stay anonymous); filter the list by star',
    ],
  },
  important:
    'Everyone must **archive & rate** completed WTB and WTS transactions before starting new ones on The Bazaar. Until you do, those actions are paused — you can still browse listings and manage any trades already in progress. Open **My Listings → Completed** or **The Bazaar → Rate completed orders** and click the purple **Archive & rate** button on each finished deal.',
}

/** Site-wide usage rules (Archive Overview + WelcomeModal onboarding). */
export const SITE_RULES_SECTION = {
  id: 'site-rules',
  title: 'Site Rules',
  intro:
    "Dumper's Repo is for fair industry play — crafting, mining, trading, and coordination. Using the site to harm players, abuse members, or attack the platform is banned. Marketplace detail still lives under **Order System Rules** below.",
  groups: [
    {
      id: 'fair-play',
      title: 'Fair play & in-game conduct',
      items: [
        "Do not use Dumper's Repo data, tools, listings, Discord alerts, member directories, or mission intel to locate, stalk, grief, pirate, pad-ram, or otherwise harm players in Star Citizen.",
        'Do not use the site to organize or advertise piracy, scams, real-money trading (RMT), account selling, or other CIG/RSI Terms of Service violations.',
        'RSI Handle verification is for accountability. You prove control by putting a site code in your public RSI Bio, then verifying in Settings or welcome onboarding. Banned: claiming a handle you do not control; impersonating another citizen; **stealing, hijacking, or transferring another member\'s RSI verification** (including forcing a verify onto an account that does not own that handle, or displacing someone\'s verified handle through exploits or API abuse).',
      ],
    },
    {
      id: 'marketplace',
      title: 'Marketplace integrity (WTB / WTS)',
      items: [
        'List **WTB** only for items you genuinely want; list **WTS** only for stock you actually have.',
        'No fake, bait, or throwaway listings, claims, or purchases to farm ratings, clog The Bazaar, or harass members.',
        '**Multiple site logins tied to different RSI-verified handles are allowed** (some players legitimately own more than one RSI account). What is banned: using those accounts (or any sockpuppets) to **inflate reputation, evade bans or strikes, self-deal, or otherwise abuse** the marketplace — for example trading with yourself across alts to farm stars.',
        'No abandoning accepted jobs without cause; complete archive-and-rate after pickup.',
        'Order System Rules (caps, deadlines, strikes) remain in force — see that section for marketplace detail.',
      ],
    },
    {
      id: 'partnership-services',
      title: 'Partnership services',
      items: [
        '**Request Services** (next to notifications) is available in guest/offline preview too — **3rd Party FREE** / **3rd Party FEE** sit at the top (e.g. **Call Medrunner** is FREE → their portal; hover for what they offer).',
        '3rd Party links open external sites in a new tab. They are not Discord Accept jobs; you may need an account on that org’s portal.',
        'Signed-in members with a verified RSI Handle also see partner org **FREE** / **FEE** services — Discord ping, first Accept wins (not a marketplace listing).',
        'Members pick **FREE** or **FEE** for each partner service type; only orgs whose listed pricing matches that choice get the Discord ping (FREE = label FREE; anything else = FEE).',
        'Actionable jobs use Discord **Accept** (first wins). Intel tips (salvage / pirate reports) post a screenshot with **no Accept**.',
        'Any service you enable and the **pricing label** you set must be **transparent, honest, and upheld** when you Accept a request.',
        'Default pricing is FREE unless you publish clear aUEC / materials / other terms. Bait pricing or refusing the listed terms can revoke the partnership.',
        'When a request is Accepted, the requester sees a modal with the accepting org and that service’s listed pricing — treat it as a commitment.',
        'Cooldown per member per service type × FREE/FEE after each request.',
      ],
    },
    {
      id: 'support',
      title: 'Support & reporting',
      items: [
        'Support is for real account or site issues **and for reporting members** who break these rules. Use it in good faith.',
        '**False reporting is banned** — do not file Support tickets that knowingly invent or exaggerate misconduct against another member to harass them, tank their standing, or waste officer time.',
        'No spam tickets, duplicate floods, bait tickets, or using Support to harass officers or the people you report.',
        'Notifications, questionnaires, and site messaging are not for abuse, spam, or social engineering.',
      ],
    },
    {
      id: 'technical',
      title: 'Technical misuse',
      items: [
        'No reverse-engineering, probing, or exploiting the site, Supabase APIs, Edge Functions, security gaps, or Discord integrations to hijack delivery, steal webhooks, spam members or staff channels, steal RSI verifications, or escalate privileges.',
        'No scraping or redistributing member PII (emails, Discord webhook URLs, API keys, private order details).',
        'BP Dumper API keys are personal credentials — do not share, publish, or use another member\'s key.',
        'Do not attempt to bypass Offline Mode locks, role gates, or officer / super-admin controls.',
      ],
    },
    {
      id: 'enforcement',
      title: 'Enforcement',
      items: [
        'Violations may result in reputation reset, marketplace locks, API-key revocation, Discord webhook removal, temporary suspension, or permanent ban.',
        'Officers and super-admins may act immediately for severe abuse (piracy facilitation, Discord hijack, RSI-verification theft, false-report campaigns, privilege escalation).',
      ],
    },
  ],
}

export const ORDER_RULES_SECTION = {
  id: 'order-rules',
  title: 'Order System Rules & Expectations',
  intro:
    'The order system is built on **trust and fairness**. To protect all members, we enforce the following rules — especially for users still building their reputation. Site-wide conduct is covered under **Site Rules** above.',
  expected: {
    title: "What's Expected",
    items: [
      'List **WTB** items only when you genuinely want them crafted or supplied',
      'List **WTS** items only for stock you actually have on hand',
      'All listings are item-by-item — buyers and sellers pick exactly the lines they want',
      'Complete transactions in good faith on both My Listings and The Bazaar',
      'Archive & rate promptly after pickup — purple button on Completed / Rate completed orders',
      'Add the other party in-game using the name shown on each order card',
      'Communicate clearly with your buyer or seller',
      'Use your verified RSI Handle for all in-game trades',
    ],
  },
  notAllowed: {
    title: "What's Not Allowed",
    items: [
      'Making artificially small **WTB** claims or purchases to farm reputation quickly',
      'Repeatedly trading with the same person to inflate ratings (WTB or WTS)',
      'Using multiple RSI-verified (or unverified) accounts to manipulate the marketplace — alts are allowed when each is RSI-verified; self-dealing and rep farming across them is not',
      'Abandoning accepted jobs without good reason',
      'Refusing to rate completed WTB or WTS transactions',
    ],
  },
  pendingRep: {
    title: 'Pending Rep Requirements',
    items: [
      '**Buyer limits:** Max 2 active buyer-side transactions / 1M aUEC total (your WTB listings being filled + WTS purchases)',
      '**Seller limits:** Max 1 active seller-side job (selling to a WTB listing or a WTS sale in progress; each transaction counts)',
      'Open WTB/WTS **listings** do not count toward these caps — only started transactions do',
    ],
  },
  timeLimits: {
    title: 'Time Limits',
    items: [
      '**Seller deadline:** 72 hours to mark ready after a trade starts (WTB craft or WTS handoff), or the items return to the listing',
      '**Cancel/release:** Cancelling a transaction restores its items and quantities to the parent listing',
      '**Buyer pickup:** 72 hours to confirm after ready, or auto-complete (buyer may receive a strike)',
      '**Archive & rate:** Required after pickup — both parties must click **Archive & rate** on completed orders',
      '**Rating deadline:** 24 hours after the other party rates, or a 5-star rating is auto-applied on your behalf',
      '**3 strikes in 30 days** may lead to account restrictions',
      '**Ghosting** a trade (buyer or seller missing a 72-hour deadline) shows a warning on your next sign-in; repeated ghosting can lead to an account ban',
    ],
  },
  consequences: {
    title: 'Consequences for Violations',
    items: [
      '**Reputation reset:** All ratings cleared, returning you to "Pending" status with limits',
      '**Order history cleared:** Archived orders may be removed along with your reputation',
      '**Account ban:** Severe or repeated violations — including repeated ghosting on order deadlines — may result in permanent removal from the platform',
      '**Account delete during an accepted deal:** the live order closes and the other party receives an automatic 5-star (counts toward their 5-item reputation unlock). Unused WTS/WTB postings are cancelled with no rating',
    ],
    note: 'Repeated or serious violations may result in account review and disciplinary action by site staff.',
  },
}

export const ORDERING_TIPS_SECTION = {
  id: 'ordering-tips',
  title: 'Best Ordering Practices',
  intros: [
    'These tips focus on **WTB** buy listings (Add to my WTB listing). See the My Listings page guide for the item builder and line management.',
    'For **WTS** sell listings: list only stock you have on hand — every listing is item-by-item, so buyers cherry-pick lines and quantities. Mark ready promptly once a buyer picks items.',
    'For WTB listings, follow these tips to get filled faster and make it easier for sellers to help you.',
  ],
  tips: [
    {
      title: 'Use Live Stat Preview',
      body: 'Expand cart lines in the order builder to set per-slot material qualities. The live DFP total and effective stat preview update as you go — match what you actually have or expect to craft with.',
      variant: 'emerald' as const,
    },
    {
      title: 'Sellers Pick Line by Line',
      body: 'Sellers only need the blueprints for the **lines they claim** — your easy Q500–Q700 items can get crafted right away even if harder Q800+ lines wait for a specialist. Mixing them on one listing no longer blocks anything.',
      variant: 'emerald' as const,
    },
    {
      title: 'Check Blueprint Ownership',
      body: 'Each blueprint card shows how many members own it. If **no one owns a blueprint**, that line may sit unfilled until someone acquires it — the rest of your listing stays claimable. You\'ll see a warning when posting such lines.',
      variant: 'emerald' as const,
    },
  ],
  closingTip:
    'Keep your listing tidy — remove lines you no longer need and keep quantities realistic. Sellers can quickly see what they can help with and jump in immediately.',
}

export const TRADE_PROTECTION_SECTION = {
  id: 'trade-protection',
  title: 'Protecting Yourself in Trades',
  intro:
    'In-game trades happen outside the site. Keep your own records so disputes can be resolved fairly.',
  items: [
    'Screenshot aUEC transfers before and after handoff',
    'Record video of the exchange when possible',
    "Note the other party's RSI Handle, location, and time",
    'Keep Spectrum or in-game chat logs',
    'If a seller marked ready but you didn\'t receive goods, use **Report Problem** on the order — do not wait for the 72-hour auto-complete',
  ],
  evidenceNote:
    'Evidence is **not uploaded on the site**. If support needs proof during a dispute, they may ask you to email screenshots or share a cloud storage link (Google Drive, Imgur, etc.).',
}

export const EXTERNAL_RESOURCES = [
  { title: 'Star Citizen Wiki', description: 'Community wiki with comprehensive game information' },
  { title: 'Universal Item Finder', description: 'Search for in-game items and their locations' },
  { title: 'Cornerstone', description: 'Trading and economy tracker' },
  { title: 'Star Citizen Trade Tools', description: 'Mining and trading calculators' },
  { title: 'RSI Website', description: 'Official Star Citizen website' },
]

export const ARCHIVE_TIPS = [
  {
    title: 'Blueprint Rewards',
    content:
      "Blueprints are awarded from contracts at specific reputation levels. Use Mission Tracker to plan targets and browse missions; BP Dumper + Live Tracker on that page sync unlocks and show what is still dropping from active contracts.",
  },
  {
    title: 'Mining workflow',
    content:
      'On Mining Tracker: look up an ore in RS Tracker or the Mining Guide, click a card to seed the Rock Calculator, enter scanner stats manually, then open Smart Cracker for breakability and gadget advice. RSI-verified members can push yields into Ledgers for crew splits.',
  },
  {
    title: 'Resource Tracking',
    content:
      "Use the Inventory Tracker to keep inventory of your mined and refined materials. Dumper's Fair-Value Price (DFP) calculates fair market values based on quality tiers.",
  },
  {
    title: 'Quality Tiers',
    content:
      'Resource quality runs from Q1 to Q1000. Purchased (Q0) materials are valued like Q500 but cannot be used for crafting; Dismantled: Q500 materials are exactly Q500. Higher quality resources have exponentially higher DFP values. Band 6 is 1.5 times that curve, Band 7 is 3 times, and Band 8 is 5 times. A crafted item is valued at least as much as the materials that go into it.',
  },
  {
    title: 'Standing Progression',
    content:
      'Each faction can have more than one reputation line. Standing runs from Neutral to Elite Contractor. Hauling jobs run from Trainee to Master, and Courier, Salvage, Security, and Bounty Hunting have their own titles. A mission uses the line that matches its mission type. Higher ranks unlock better-paying contracts and exclusive blueprint rewards.',
  },
]

export const DATA_SOURCES = [
  {
    title: 'Game catalog data',
    content:
      'Blueprints, components, ordnance, mining spawns, factions, Archive lore, and RS signature references are kept in sync with Star Citizen game data when the site is updated.',
  },
  {
    title: 'DFP pricing',
    content:
      "Dumper's Fair-Value Price (DFP) is a proprietary pricing engine loaded from the official site bundle. The site does not pull live prices from third-party market APIs.",
  },
  {
    title: 'Not included here',
    content:
      "Live in-game shop inventories are not part of Dumper's Repo. For item locations and market lookup, use the external tools listed in the General Archive section.",
  },
]

export const ORGANIZATIONS = [
  {
    title: 'RSI Organization Hub',
    description: 'Browse all Star Citizen organizations on the official RSI site',
  },
  {
    title: 'Sinedrone Sentinel',
    badge: 'Site Sponsor',
    description: 'Site operator of Dumper\'s Repo — extraction, production, and trade tools for the verse',
  },
]

export const ARCHIVE_DISCLAIMER =
  'This site is not affiliated with Cloud Imperium Games or Roberts Space Industries. All game content and materials are trademarks and copyrights of their respective owners.'

/** Table of contents for the printable guide (anchor ids + labels). */
export const PRINTABLE_TOC = [
  { id: 'about', label: "What is Dumper's Repo?" },
  { id: 'site-rules', label: 'Site Rules' },
  { id: 'offline-mode', label: 'Offline Mode' },
  { id: 'dfp', label: "Why Dumper's Fair-Value Price (DFP)?" },
  { id: 'order-lifecycle', label: 'How a Deal Finishes' },
  { id: 'ratings', label: 'Buyer & Seller Ratings' },
  { id: 'pending-rep', label: 'Building Your Reputation' },
  { id: 'order-rules', label: 'Order System Rules' },
  { id: 'ordering-tips', label: 'Best Ordering Practices' },
  { id: 'trade-protection', label: 'Protecting Yourself in Trades' },
  { id: 'page-guides', label: 'Page-by-Page Guide' },
  { id: 'archive-tips', label: 'Quick Tips' },
  { id: 'data-sources', label: 'Data Sources' },
  { id: 'external-resources', label: 'External Resources' },
]
