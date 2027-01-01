import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { deleteAllUserNotifications, deleteUserNotification } from '../../lib/operations'
import {
  cancelFriendRequest,
  notifyFriendsChanged,
} from '../../lib/friends'
import { useClickOutside } from '../../hooks/useClickOutside'
import {
  notifyNotificationsChanged,
  useNotificationInbox,
} from '../../hooks/useNotificationInbox'
import NotificationBody from '../NotificationBody'
import { getNotificationVisual, NotificationStatusIcon } from '../../lib/notificationPresentation'
import {
  defaultCollapsedCategories,
  groupNotificationsByCategory,
  loadNotificationInboxCollapsed,
  loadNotificationShowAll,
  saveNotificationInboxCollapsed,
  saveNotificationShowAll,
  visibleNotificationCategories,
  type NotificationCategoryId,
} from '../../lib/notificationCategories'
import { ORDER_DEAL_MESSAGE_TYPE } from '../../lib/dealChat'
import SiteTooltip from '../SiteTooltip'


const PENDING_FRIEND_REQUEST_TYPES = new Set(['friend_request', 'friend_request_sent'])

function isStickyNotificationType(type: string): boolean {
  return (
    type === 'questionnaire_available' ||
    type === ORDER_DEAL_MESSAGE_TYPE ||
    PENDING_FRIEND_REQUEST_TYPES.has(type)
  )
}

function isPendingFriendRequestType(type: string): boolean {
  return PENDING_FRIEND_REQUEST_TYPES.has(type)
}

function friendshipIdFromPayload(payload: Record<string, unknown> | null | undefined): string | null {
  const raw = payload?.friendship_id
  return typeof raw === 'string' && raw.length > 0 ? raw : null
}

interface AppNotificationBellProps {
  disabled?: boolean
  onOpenQuestionnaire?: (questionnaireId: string) => void
}

export default function AppNotificationBell({
  disabled = false,
  onOpenQuestionnaire,
}: AppNotificationBellProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const collapsedInitializedRef = useRef(false)
  const { notifications, unreadCount, refresh, removeOne } = useNotificationInbox(disabled)
  const routerLocation = useRouterState({ select: (s) => s.location })
  const groupedNotifications = useMemo(
    () => groupNotificationsByCategory(notifications),
    [notifications]
  )
  const [collapsedCategories, setCollapsedCategories] = useState<Set<NotificationCategoryId>>(
    () => loadNotificationInboxCollapsed() ?? new Set()
  )
  const [showAllCategories, setShowAllCategories] = useState(loadNotificationShowAll)
  // With only active categories listed, each opens expanded so its entries are in view.
  const [activeCollapsed, setActiveCollapsed] = useState<Set<NotificationCategoryId>>(() => new Set())
  const visibleCategories = visibleNotificationCategories(groupedNotifications, showAllCategories)

  const close = useCallback(() => setOpen(false), [])

  useClickOutside(containerRef, open && !disabled, close)

  useEffect(() => {
    close()
  }, [routerLocation.pathname, routerLocation.searchStr, close])

  useEffect(() => {
    if (open && !disabled) void refresh()
  }, [open, disabled, refresh])

  useEffect(() => {
    if (open) setActiveCollapsed(new Set())
  }, [open])

  useEffect(() => {
    if (!open || collapsedInitializedRef.current || loadNotificationInboxCollapsed()) return
    collapsedInitializedRef.current = true
    setCollapsedCategories(defaultCollapsedCategories(groupedNotifications))
  }, [open, groupedNotifications])

  const toggleCategory = useCallback((categoryId: NotificationCategoryId) => {
    const setCollapsed = showAllCategories ? setCollapsedCategories : setActiveCollapsed
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(categoryId)) next.delete(categoryId)
      else next.add(categoryId)
      if (showAllCategories) saveNotificationInboxCollapsed(next)
      return next
    })
  }, [showAllCategories])

  const toggleShowAll = () => {
    const next = !showAllCategories
    setShowAllCategories(next)
    saveNotificationShowAll(next)
  }

  const handleDismiss = async (notificationId: string) => {
    const result = await deleteUserNotification(notificationId)
    if (!result.error) removeOne(notificationId)
  }

  const handleCancelFriendRequest = async (notificationId: string, friendshipId: string) => {
    setLoading(true)
    const result = await cancelFriendRequest(friendshipId)
    setLoading(false)
    if (result.error) return
    notifyFriendsChanged()
    notifyNotificationsChanged()
    removeOne(notificationId)
  }

  const handleDismissAll = async () => {
    setLoading(true)
    const result = await deleteAllUserNotifications()
    setLoading(false)
    // Skips questionnaires, pending friend requests, and open deal-chat pings.
    if (!result.error) void refresh()
  }

  const clearableCount = notifications.filter((n) => !isStickyNotificationType(n.type)).length

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) setOpen(!open)
        }}
        aria-label={
          disabled
            ? 'Notifications unavailable until account is approved'
            : unreadCount > 0
              ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`
              : 'Notifications'
        }
        aria-expanded={open}
        className="site-chrome-control relative px-2 py-1"
      >
        <svg
          className={`w-6 h-6 ${disabled ? 'text-slate-500' : 'text-slate-300'}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {!disabled && unreadCount > 0 && (
          <span
            className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-orange-500 ring-2 ring-slate-950"
            aria-hidden
          />
        )}
      </button>

      {open && !disabled && (
        <div className="site-menu-panel absolute right-0 top-full mt-2 w-80 max-w-[calc(100vw-2rem)] z-[60]">
          <div className="px-4 py-3 border-b border-orange-500/20 bg-gradient-to-r from-orange-950/35 to-transparent">
            <div className="flex items-center justify-between gap-2">
              <p className="text-white font-medium text-sm">Notifications</p>
              {clearableCount > 0 && (
                <SiteTooltip content="Does not clear questionnaires, pending friend requests, or open deal chats"><button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleDismissAll()}
                  className="text-xs text-slate-400 hover:text-white disabled:opacity-50"
                >
                  Clear all
                </button></SiteTooltip>
              )}
            </div>
            <SiteTooltip side="bottom" content="Off, only categories with something to clear are listed.">
              <button
                type="button"
                role="switch"
                aria-checked={showAllCategories}
                onClick={toggleShowAll}
                className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
              >
                <span className="site-toggle scale-75 origin-left" data-on={showAllCategories ? 'true' : 'false'} aria-hidden />
                Show All Categories
              </button>
            </SiteTooltip>
          </div>

          <div className="max-h-96 overflow-y-auto overscroll-contain">
            {visibleCategories.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-slate-500">No notifications</p>
            ) : null}
            {visibleCategories.map((category) => {
              const items = groupedNotifications[category.id]
              const isCollapsed = (showAllCategories ? collapsedCategories : activeCollapsed).has(category.id)

              return (
                <section key={category.id} className="border-b border-orange-500/15 last:border-b-0">
                  <button
                    type="button"
                    onClick={() => toggleCategory(category.id)}
                    aria-expanded={!isCollapsed}
                    className="site-menu-section w-full flex items-center justify-between gap-2 text-left hover:from-orange-950/55 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <svg
                        className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${
                          isCollapsed ? '-rotate-90' : ''
                        }`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        aria-hidden
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                      <span className="text-xs font-medium text-slate-300 truncate">{category.label}</span>
                    </div>
                    <span
                      className={`text-[10px] tabular-nums shrink-0 ${
                        items.length > 0 ? 'text-slate-400' : 'text-slate-600'
                      }`}
                    >
                      {items.length}
                    </span>
                  </button>

                  {!isCollapsed && (
                    items.length === 0 ? (
                      <p className="px-4 py-2 text-xs text-slate-600">None</p>
                    ) : (
                      <ul>
                        {items.map((notification) => {
                          const visual = getNotificationVisual(notification.type)
                          const isQuestionnaire = notification.type === 'questionnaire_available'
                          const isPendingFriend = isPendingFriendRequestType(notification.type)
                          const isDealChat = notification.type === ORDER_DEAL_MESSAGE_TYPE
                          const hideClear = isQuestionnaire || isPendingFriend || isDealChat
                          return (
                            <li
                              key={notification.id}
                              className="site-list-row px-4 py-3 text-sm"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex gap-2">
                                  {visual && <NotificationStatusIcon variant={visual} />}
                                  <div className="min-w-0">
                                    <p className="font-medium text-slate-200">{notification.title}</p>
                                    <NotificationBody
                                      notification={notification}
                                      onNavigate={close}
                                      onDismissAfterNavigate={
                                        hideClear ? undefined : () => void handleDismiss(notification.id)
                                      }
                                      onOpenQuestionnaire={onOpenQuestionnaire}
                                    />
                                  </div>
                                </div>
                                {notification.type === 'friend_request_sent' ? (
                                  <button
                                    type="button"
                                    disabled={loading || !friendshipIdFromPayload(notification.payload)}
                                    onClick={() => {
                                      const friendshipId = friendshipIdFromPayload(notification.payload)
                                      if (!friendshipId) return
                                      void handleCancelFriendRequest(notification.id, friendshipId)
                                    }}
                                    className="shrink-0 text-xs text-rose-300 hover:text-rose-200 disabled:opacity-50"
                                  >
                                    Cancel
                                  </button>
                                ) : !hideClear ? (
                                  <button
                                    type="button"
                                    onClick={() => void handleDismiss(notification.id)}
                                    className="shrink-0 text-xs text-purple-300 hover:text-purple-200"
                                  >
                                    Clear
                                  </button>
                                ) : null}
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    )
                  )}
                </section>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
