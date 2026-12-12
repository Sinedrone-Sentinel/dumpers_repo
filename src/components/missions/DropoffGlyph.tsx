import React from 'react'
import type { DropoffKind } from '../../lib/missionDropoff'

const PATHS: Record<DropoffKind, string> = {
  harvestable: 'M12 3v13M7 12l5 7 5-7',
  hauling: 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7.5 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3zm10 0a1.5 1.5 0 100-3 1.5 1.5 0 000 3z',
  courier: 'M3 7h18v11H3zM3 7l9 7 9-7',
  delivery: 'M12 3l8 4v10l-8 4-8-4V7zM12 3v8M4 7l8 4 8-4',
  supply: 'M4 8h16v11H4zM4 8l8-4 8 4M12 4v15',
}

export default function DropoffGlyph({ kind, className = 'h-4 w-4' }: { kind: DropoffKind; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d={PATHS[kind]} />
    </svg>
  )
}
