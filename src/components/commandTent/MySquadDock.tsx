import { useRouterState } from '@tanstack/react-router'
import MySquadSlots from './MySquadSlots'
import { useAuth } from '../../contexts/AuthContext'
import { useMySquad } from '../../hooks/useMySquad'
import { isCoreStatsPath, statsBarPinned } from '../../lib/statsBarPin'
import { useEffect, useState } from 'react'
import { onStatsBarPin } from '../../lib/statsBarPin'

/** Short squad cards on Core pages other than Command Tent, while the stats bar is pinned. */
export default function MySquadDock() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { profile, canUseFeature } = useAuth()
  const { open } = useMySquad()
  const [pinned, setPinned] = useState(() => statsBarPinned())
  const allowed = Boolean(profile?.rsi_handle_verified) && canUseFeature('command_tent')
  const show =
    allowed &&
    pinned &&
    open &&
    isCoreStatsPath(pathname) &&
    !pathname.startsWith('/command-tent')

  useEffect(() => onStatsBarPin(() => setPinned(statsBarPinned())), [])

  if (!show) return null
  return (
    <div
      className="fixed right-3 z-30"
      style={{ bottom: 'calc(var(--site-ticker-height, 0px) + var(--site-stats-pin-height, 0px) + 0.75rem)' }}
    >
      <MySquadSlots mode="watch" />
    </div>
  )
}
