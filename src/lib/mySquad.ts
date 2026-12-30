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
  /** Empty slots hidden from My Squad on other pages. Command Tent still shows them. */
  hiddenEmpty: boolean[]
}

const EMPTY: MySquadState = {
  slots: [null, null, null, null],
  open: true,
  hiddenEmpty: [false, false, false, false],
}

function storageKey(userId: string) {
  return `my-squad:${userId}`
}

function emptyHidden(): boolean[] {
  return [false, false, false, false]
}

function normalize(raw: unknown): MySquadState {
  const slots: (MySquadSlot | null)[] = [null, null, null, null]
  const hiddenEmpty = emptyHidden()
  if (!raw || typeof raw !== 'object') return { ...EMPTY, slots, hiddenEmpty }
  const row = raw as { slots?: unknown; open?: unknown; hiddenEmpty?: unknown }
  if (Array.isArray(row.slots)) {
    for (let i = 0; i < MY_SQUAD_SIZE; i++) {
      const slot = row.slots[i]
      if (!slot || typeof slot !== 'object') continue
      const userId = 'userId' in slot && typeof slot.userId === 'string' ? slot.userId.trim() : ''
      const handle = 'handle' in slot && typeof slot.handle === 'string' ? slot.handle.trim() : ''
      if (userId) slots[i] = { userId, handle: handle || 'Member' }
    }
  }
  if (Array.isArray(row.hiddenEmpty)) {
    for (let i = 0; i < MY_SQUAD_SIZE; i++) {
      hiddenEmpty[i] = row.hiddenEmpty[i] === true
    }
  }
  return { slots, open: row.open !== false, hiddenEmpty }
}

export function readMySquad(userId: string | undefined): MySquadState {
  if (!userId || typeof localStorage === 'undefined') {
    return { slots: [null, null, null, null], open: true, hiddenEmpty: emptyHidden() }
  }
  try {
    return normalize(JSON.parse(localStorage.getItem(storageKey(userId)) || 'null'))
  } catch {
    return { slots: [null, null, null, null], open: true, hiddenEmpty: emptyHidden() }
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

export function setMySquadEmptyHidden(userId: string, index: number, hidden: boolean) {
  if (index < 0 || index >= MY_SQUAD_SIZE) return
  const current = readMySquad(userId)
  const hiddenEmpty = [...current.hiddenEmpty]
  hiddenEmpty[index] = hidden
  writeMySquad(userId, { ...current, hiddenEmpty })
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
