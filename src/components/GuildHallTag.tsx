import SiteTooltip from './SiteTooltip'

export const GUILD_HALL_TOOLTIP =
  'You can only accept this contract from a mission terminal at a Guild Hall on Nyx I.'

/** Where to find the contract on the Guild Hall terminal: guild board, then company. */
export function guildHallTooltip(guild?: string | null, faction?: string | null): string {
  if (!guild) return GUILD_HALL_TOOLTIP
  const company = faction && faction !== guild ? `, then ${faction}` : ''
  return `Accept this at a Guild Hall terminal on Nyx I. Open the ${guild} board${company}.`
}

/** Chip for blueprint contracts offered only on Guild Hall terminals. */
export default function GuildHallTag({
  guild = null,
  faction = null,
  className = '',
}: {
  guild?: string | null
  faction?: string | null
  className?: string
}) {
  return (
    <SiteTooltip content={guildHallTooltip(guild, faction)}>
      <span
        className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 bg-teal-950/55 text-teal-200 border border-teal-400/45 rounded font-medium ${className}`}
      >
        <svg className="w-3 h-3 shrink-0" viewBox="0 0 16 16" fill="none" aria-hidden>
          <rect x="2" y="2.5" width="12" height="8.5" rx="1.2" stroke="currentColor" strokeWidth="1.3" />
          <path d="M5 13.5h6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M8 11v2.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M4.5 5.2h7M4.5 7.4h4.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
        {guild ? `Guild Hall · ${guild}` : 'Guild Hall'}
      </span>
    </SiteTooltip>
  )
}
