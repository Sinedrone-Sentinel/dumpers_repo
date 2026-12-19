import { canonicalizeBlueprintInternalName } from './guestCatalog'
import { supabase } from './supabase'

export const OPEN_FRIENDS_MENU_EVENT = 'dumpers:open-friends-menu'
export const FRIENDS_CHANGED_EVENT = 'dumpers:friends-changed'

export function notifyFriendsChanged() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(FRIENDS_CHANGED_EVENT))
}

export type FriendProfile = {
  id: string
  displayName: string
  rsiHandle: string | null
  rsiHandleVerified: boolean
}

export type FriendListEntry = {
  userId: string
  profile: FriendProfile
  friendshipId: string
  since: string
  /** Always set after migration 171 (Default group if none chosen). */
  groupId: string
}

export type PendingFriendRequest = {
  friendshipId: string
  profile: FriendProfile
  createdAt: string
  fromUserId?: string
  toUserId?: string
}

export type FriendGroup = {
  id: string
  label: string
  sortOrder: number
  isDefault: boolean
}

export type FriendsSnapshot = {
  friends: FriendListEntry[]
  pendingInbound: PendingFriendRequest[]
  pendingOutbound: PendingFriendRequest[]
  groups: FriendGroup[]
}

function asProfile(raw: unknown): FriendProfile {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    id: String(o.id ?? ''),
    displayName: String(o.displayName ?? 'Member'),
    rsiHandle: typeof o.rsiHandle === 'string' ? o.rsiHandle : null,
    rsiHandleVerified: Boolean(o.rsiHandleVerified),
  }
}

export function openFriendsMenu() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(OPEN_FRIENDS_MENU_EVENT))
}

export async function ensurePendingFriendNotifications(): Promise<{ created?: number; error?: string }> {
  const { data, error } = await supabase.rpc('ensure_pending_friend_notifications')
  if (error) return { error: error.message }
  const row = data as { success?: boolean; created?: number; error?: string } | null
  if (!row?.success) return { error: row?.error || 'Failed to sync friend notifications' }
  return { created: Number(row.created ?? 0) }
}

export async function listMyFriends(): Promise<{ data?: FriendsSnapshot; error?: string }> {
  const { data, error } = await supabase.rpc('list_my_friends')
  if (error) return { error: error.message }
  const row = data as Record<string, unknown> | null
  if (!row || row.success === false) {
    return { error: typeof row?.error === 'string' ? row.error : 'Failed to load friends' }
  }
  const friendsRaw = Array.isArray(row.friends) ? row.friends : []
  const inboundRaw = Array.isArray(row.pendingInbound) ? row.pendingInbound : []
  const outboundRaw = Array.isArray(row.pendingOutbound) ? row.pendingOutbound : []
  const groupsRaw = Array.isArray(row.groups) ? row.groups : []

  return {
    data: {
      friends: friendsRaw.map((f) => {
        const o = f as Record<string, unknown>
        return {
          userId: String(o.userId ?? ''),
          profile: asProfile(o.profile),
          friendshipId: String(o.friendshipId ?? ''),
          since: String(o.since ?? ''),
          groupId: String(o.groupId ?? ''),
        }
      }),
      pendingInbound: inboundRaw.map((f) => {
        const o = f as Record<string, unknown>
        return {
          friendshipId: String(o.friendshipId ?? ''),
          profile: asProfile(o.profile),
          createdAt: String(o.createdAt ?? ''),
          fromUserId: typeof o.fromUserId === 'string' ? o.fromUserId : undefined,
        }
      }),
      pendingOutbound: outboundRaw.map((f) => {
        const o = f as Record<string, unknown>
        return {
          friendshipId: String(o.friendshipId ?? ''),
          profile: asProfile(o.profile),
          createdAt: String(o.createdAt ?? ''),
          toUserId: typeof o.toUserId === 'string' ? o.toUserId : undefined,
        }
      }),
      groups: groupsRaw.map((g) => {
        const o = g as Record<string, unknown>
        return {
          id: String(o.id ?? ''),
          label: String(o.label ?? ''),
          sortOrder: Number(o.sortOrder ?? 0),
          isDefault: Boolean(o.isDefault),
        }
      }),
    },
  }
}

export async function sendFriendRequest(rsiHandle: string): Promise<{ error?: string }> {
  const { data, error } = await supabase.rpc('send_friend_request', { p_rsi_handle: rsiHandle })
  if (error) return { error: error.message }
  const row = data as { success?: boolean; error?: string } | null
  if (!row?.success) return { error: row?.error || 'Failed to send request' }
  return {}
}

export async function cancelFriendRequest(friendshipId: string): Promise<{ error?: string }> {
  const { data, error } = await supabase.rpc('cancel_friend_request', { p_friendship_id: friendshipId })
  if (error) return { error: error.message }
  const row = data as { success?: boolean; error?: string } | null
  if (!row?.success) return { error: row?.error || 'Failed to cancel' }
  return {}
}

export async function respondFriendRequest(
  friendshipId: string,
  accept: boolean
): Promise<{ error?: string }> {
  const { data, error } = await supabase.rpc('respond_friend_request', {
    p_friendship_id: friendshipId,
    p_accept: accept,
  })
  if (error) return { error: error.message }
  const row = data as { success?: boolean; error?: string } | null
  if (!row?.success) return { error: row?.error || 'Failed to respond' }
  return {}
}

export async function removeFriend(friendUserId: string): Promise<{ error?: string }> {
  const { data, error } = await supabase.rpc('remove_friend', { p_friend_user_id: friendUserId })
  if (error) return { error: error.message }
  const row = data as { success?: boolean; error?: string } | null
  if (!row?.success) return { error: row?.error || 'Failed to remove friend' }
  return {}
}

export async function createFriendGroup(label: string): Promise<{ id?: string; error?: string }> {
  const { data, error } = await supabase.rpc('create_friend_group', { p_label: label })
  if (error) return { error: error.message }
  const row = data as { success?: boolean; id?: string; error?: string } | null
  if (!row?.success) return { error: row?.error || 'Failed to create group' }
  return { id: row.id }
}

export async function renameFriendGroup(groupId: string, label: string): Promise<{ error?: string }> {
  const { data, error } = await supabase.rpc('rename_friend_group', {
    p_group_id: groupId,
    p_label: label,
  })
  if (error) return { error: error.message }
  const row = data as { success?: boolean; error?: string } | null
  if (!row?.success) return { error: row?.error || 'Failed to rename group' }
  return {}
}

export async function deleteFriendGroup(groupId: string): Promise<{ error?: string }> {
  const { data, error } = await supabase.rpc('delete_friend_group', { p_group_id: groupId })
  if (error) return { error: error.message }
  const row = data as { success?: boolean; error?: string } | null
  if (!row?.success) return { error: row?.error || 'Failed to delete group' }
  return {}
}

export async function reorderFriendGroups(groupIds: string[]): Promise<{ error?: string }> {
  const { data, error } = await supabase.rpc('reorder_friend_groups', { p_group_ids: groupIds })
  if (error) return { error: error.message }
  const row = data as { success?: boolean; error?: string } | null
  if (!row?.success) return { error: row?.error || 'Failed to reorder groups' }
  return {}
}

export async function setFriendGroup(
  friendUserId: string,
  groupId: string
): Promise<{ error?: string }> {
  const { data, error } = await supabase.rpc('set_friend_group', {
    p_friend_user_id: friendUserId,
    p_group_id: groupId,
  })
  if (error) return { error: error.message }
  const row = data as { success?: boolean; error?: string } | null
  if (!row?.success) return { error: row?.error || 'Failed to update group' }
  return {}
}

export async function getFriendAcquiredBlueprints(
  friendId: string
): Promise<{ acquired?: Record<string, boolean>; error?: string }> {
  const { data, error } = await supabase.rpc('get_friend_acquired_blueprints', {
    p_friend_id: friendId,
  })
  if (error) return { error: error.message }
  const row = data as { success?: boolean; acquired?: Record<string, boolean>; error?: string } | null
  if (!row?.success) return { error: row?.error || 'Failed to load friend blueprints' }
  const remapped: Record<string, boolean> = {}
  for (const [id, on] of Object.entries(row.acquired ?? {})) {
    if (!on) continue
    remapped[canonicalizeBlueprintInternalName(id) ?? id] = true
  }
  return { acquired: remapped }
}

export async function getFriendPersonalInventory(
  friendId: string
): Promise<{ inventory?: unknown[]; error?: string }> {
  const { data, error } = await supabase.rpc('get_friend_personal_inventory', {
    p_friend_id: friendId,
  })
  if (error) return { error: error.message }
  const row = data as { success?: boolean; inventory?: unknown[]; error?: string } | null
  if (!row?.success) return { error: row?.error || 'Failed to load friend inventory' }
  return { inventory: row.inventory ?? [] }
}

export type FriendGroupSection<T> = { id: string; label: string; people: T[] }

/**
 * Splits people into the viewer's friend groups, in the viewer's group order. Empty groups are
 * dropped; anyone not found in the friends list lands in the default group.
 */
export function sectionByFriendGroup<T extends { userId: string }>(
  people: T[],
  friends: FriendListEntry[],
  groups: FriendGroup[],
): FriendGroupSection<T>[] {
  const groupOf = new Map(friends.map((f) => [f.userId, f.groupId]))
  const ordered = [...groups].sort((a, b) => a.sortOrder - b.sortOrder)
  const fallback = ordered.find((g) => g.isDefault)?.id ?? ordered[0]?.id ?? ''
  const known = new Set(ordered.map((g) => g.id))
  const sections = ordered.map((g) => ({ id: g.id, label: g.label, people: [] as T[] }))
  if (!known.has(fallback)) sections.push({ id: fallback, label: 'Friends', people: [] })
  for (const person of people) {
    const id = groupOf.get(person.userId)
    const target = sections.find((s) => s.id === (id && known.has(id) ? id : fallback))
    target?.people.push(person)
  }
  return sections.filter((s) => s.people.length > 0)
}

export function friendLabel(profile: FriendProfile): string {
  if (profile.rsiHandle) return profile.rsiHandle
  return profile.displayName || 'Member'
}

export type FriendInviteLinkResult = {
  token?: string
  urlPath?: string
  error?: string
}

export type FriendInviteRedeemStatus = 'pending' | 'already_friends' | 'stashed_pending_rsi'

export async function ensureMyFriendInviteLink(): Promise<FriendInviteLinkResult> {
  const { data, error } = await supabase.rpc('ensure_my_friend_invite_link')
  if (error) return { error: error.message }
  const row = data as { success?: boolean; token?: string; urlPath?: string; error?: string } | null
  if (!row?.success) return { error: row?.error || 'Failed to get invite link' }
  return { token: row.token, urlPath: row.urlPath }
}

export async function rotateMyFriendInviteLink(): Promise<FriendInviteLinkResult> {
  const { data, error } = await supabase.rpc('rotate_my_friend_invite_link')
  if (error) return { error: error.message }
  const row = data as { success?: boolean; token?: string; urlPath?: string; error?: string } | null
  if (!row?.success) return { error: row?.error || 'Failed to rotate invite link' }
  return { token: row.token, urlPath: row.urlPath }
}

export async function redeemFriendInvite(
  token: string
): Promise<{ status?: FriendInviteRedeemStatus; error?: string }> {
  const { data, error } = await supabase.rpc('redeem_friend_invite', { p_token: token })
  if (error) return { error: error.message }
  const row = data as { success?: boolean; status?: string; error?: string } | null
  if (!row?.success) return { error: row?.error || 'Invite unavailable' }
  if (row.status === 'stashed_pending_rsi') return { status: 'stashed_pending_rsi' }
  if (row.status === 'already_friends') return { status: 'already_friends' }
  return { status: 'pending' }
}

export type ProcessStashedInvitesResult = {
  processed?: number
  pending?: number
  alreadyFriends?: number
  invalid?: number
  errors?: number
  error?: string
}

/** After RSI verify: turn saved invite tokens into pending requests (rotated tokens drop). */
export async function processMyStashedFriendInvites(): Promise<ProcessStashedInvitesResult> {
  const { data, error } = await supabase.rpc('process_my_stashed_friend_invites')
  if (error) return { error: error.message }
  const row = data as {
    success?: boolean
    processed?: number
    pending?: number
    alreadyFriends?: number
    invalid?: number
    errors?: number
    error?: string
  } | null
  if (!row?.success) return { error: row?.error || 'Failed to process saved invites' }
  return {
    processed: row.processed ?? 0,
    pending: row.pending ?? 0,
    alreadyFriends: row.alreadyFriends ?? 0,
    invalid: row.invalid ?? 0,
    errors: row.errors ?? 0,
  }
}

/** Absolute invite URL for clipboard (same token until owner rotates in Settings). */
export function friendInviteAbsoluteUrl(urlPath: string): string {
  if (typeof window === 'undefined') return urlPath
  if (urlPath.startsWith('http://') || urlPath.startsWith('https://')) return urlPath
  return `${window.location.origin}${urlPath.startsWith('/') ? '' : '/'}${urlPath}`
}
