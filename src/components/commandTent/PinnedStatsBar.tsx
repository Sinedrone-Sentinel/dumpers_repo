import { useEffect, useRef, useState } from 'react'
import { useRouterState } from '@tanstack/react-router'
import CommandTentStatsBar from './CommandTentStatsBar'
import { useAuth } from '../../contexts/AuthContext'
import { useCommandTentSelf } from '../../hooks/useCommandTentSelf'
import { frameForView, qtEtaText } from '../../lib/commandTent'
import { isCoreStatsPath, onStatsBarPin, statsBarPinned } from '../../lib/statsBarPin'

/** Pinned stats bar on Core pages other than Command Tent, which already shows its own. */
export default function PinnedStatsBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { profile, canUseFeature } = useAuth()
  const allowed = Boolean(profile?.rsi_handle_verified) && canUseFeature('command_tent')
  const [pinned, setPinned] = useState(() => statsBarPinned())
  const core = isCoreStatsPath(pathname)
  const show = allowed && pinned && core && !pathname.startsWith('/command-tent')
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => onStatsBarPin(() => setPinned(statsBarPinned())), [])

  useEffect(() => {
    const root = document.documentElement
    if (!show) {
      root.style.setProperty('--site-stats-pin-height', '0px')
      return
    }
    const node = barRef.current
    if (!node) return
    const sync = () => root.style.setProperty('--site-stats-pin-height', `${node.offsetHeight}px`)
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(node)
    return () => {
      observer.disconnect()
      root.style.setProperty('--site-stats-pin-height', '0px')
    }
  }, [show])

  if (!show) return null
  return (
    <div
      ref={barRef}
      className="fixed inset-x-0 z-30"
      style={{ bottom: 'var(--site-ticker-height, 0px)' }}
    >
      <PinnedStatsBarBody />
    </div>
  )
}

function PinnedStatsBarBody() {
  const { frame, signal, view } = useCommandTentSelf()
  return (
    <CommandTentStatsBar
      frame={frameForView(frame, view)}
      signal={signal}
      qtEta={view.view_qt_eta && signal !== 'offline' ? qtEtaText(frameForView(frame, { ...view, view_quantum: true, view_qt_eta: true })) : ''}
    />
  )
}
