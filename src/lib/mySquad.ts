const EVENT = 'my-squad-changed'
export const MY_SQUAD_SIZE = 4
export const MY_SQUAD_DRAG = 'application/x-my-squad-user'

export interface MySquadSlot {
  userId: string
  handle: string
}

export interface MySquadState {
  slots: (MySquadSlot | null)[]
  open: boolean
}

const EMPTY: MySquadState = {
  slots: [null, null, null, null],
  open: true,
}

function storageKey(userId: string) {
  return `my-squad:${userId}`
}

function normalize(raw: unknown): MySquadState {
  const slots: (MySquadSlot | null)[] = [null, null, null, null]
  if (!raw || typeof raw !== 'object') return { ...EMPTY, slots }
  const row = raw as { slots?: unknown; open?: unknown }
  if (Array.isArray(row.slots)) {
    for (let i = 0; i < MY_SQUAD_SIZE; i++) {
      const slot = row.slots[i]
      if (!slot || typeof slot !== 'object') continue
      const userId = 'userId' in slot && typeof slot.userId === 'string' ? slot.userId.trim() : ''
      const handle = 'handle' in slot && typeof slot.handle === 'string' ? slot.handle.trim() : ''
      if (userId) slots[i] = { userId, handle: handle || 'Member' }
    }
  }
  return { slots, open: row.open !== false }
}

export function readMySquad(userId: string | undefined): MySquadState {
  if (!userId || typeof localStorage === 'undefined') return { ...EMPTY, slots: [null, null, null, null] }
  try {
    return normalize(JSON.parse(localStorage.getItem(storageKey(userId)) || 'null'))
  } catch {
    return { ...EMPTY, slots: [null, null, null, null] }
  }
}

function writeMySquad(userId: string, state: MySquadState) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(state))
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new Event(EVENT))
}

export function setMySquadOpen(userId: string, open: boolean) {
  const current = readMySquad(userId)
  writeMySquad(userId, { ...current, open })
}

export function assignMySquadSlot(userId: string, index: number, member: MySquadSlot) {
  if (index < 0 || index >= MY_SQUAD_SIZE) return
  const current = readMySquad(userId)
  const slots = current.slots.map((slot) => (slot?.userId === member.userId ? null : slot))
  slots[index] = { userId: member.userId, handle: member.handle }
  writeMySquad(userId, { ...current, slots })
}

export function clearMySquadSlot(userId: string, index: number) {
  if (index < 0 || index >= MY_SQUAD_SIZE) return
  const current = readMySquad(userId)
  const slots = [...current.slots]
  slots[index] = null
  writeMySquad(userId, { ...current, slots })
}

export function clearMySquadUser(userId: string, memberId: string) {
  const current = readMySquad(userId)
  writeMySquad(userId, {
    ...current,
    slots: current.slots.map((slot) => (slot?.userId === memberId ? null : slot)),
  })
}

export function onMySquad(listener: () => void) {
  window.addEventListener(EVENT, listener)
  window.addEventListener('storage', listener)
  return () => {
    window.removeEventListener(EVENT, listener)
    window.removeEventListener('storage', listener)
  }
}
