const KEY = 'command-tent-stats-pinned'
const EVENT = 'command-tent-stats-pin'

export function statsBarPinned(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function setStatsBarPinned(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0')
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new Event(EVENT))
}

export function onStatsBarPin(listener: () => void) {
  window.addEventListener(EVENT, listener)
  window.addEventListener('storage', listener)
  return () => {
    window.removeEventListener(EVENT, listener)
    window.removeEventListener('storage', listener)
  }
}

/** Core pages only. Tools and the Archive do not get the pinned bar. */
export function isCoreStatsPath(pathname: string): boolean {
  if (pathname === '/' || pathname.startsWith('/blueprints')) return true
  return ['/wikelo', '/targets', '/resources', '/smart-hauler', '/mining-tracker', '/command-tent'].some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  )
}
