import React, { useEffect, useRef, useState } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import SiteBrandTitle from '../SiteBrandTitle'
import { SITE_COPYRIGHT } from '../../config/site'
import DfpOptOutFooter from './DfpOptOutFooter'
import SiteSupportLink from './SiteSupportLink'
import SitePrivacyLink from './SitePrivacyLink'
import type { NavGroup } from '../../config/appNav'
import type { Profile } from '../../lib/supabase'
import AppSidebar from './AppSidebar'
import AppNotificationBell from './AppNotificationBell'
import AppFriendsMenu from './AppFriendsMenu'
import RequestServicesControl from './RequestServicesControl'
import AppUserMenu from './AppUserMenu'
import SiteHelpChip from '../help/SiteHelpChip'
import GuestPreviewBanner from './GuestPreviewBanner'
import UpdateAvailableBanner from './UpdateAvailableBanner'
import SignInMenu from '../auth/SignInMenu'
import { useAppUpdateAvailable } from '../../hooks/useAppUpdateAvailable'
import { getLiveGameVersionLabel } from '../../lib/gameBuildVersion'
import SiteTicker from './SiteTicker'
import ServiceRequestAcceptedListener from '../ServiceRequestAcceptedListener'
import DealChatListener from '../DealChatListener'
import TimeoutWarningListener from '../TimeoutWarningListener'
import PinnedStatsBar from '../commandTent/PinnedStatsBar'
import MySquadDock from '../commandTent/MySquadDock'
import {
  buildSiteTickerItems,
  fetchActiveWhatsNewEntries,
  type SiteTickerItem,
  type WhatsNewEntry,
} from '../../lib/whatsNew'
import {
  fetchTickerCategories,
  WHATS_NEW_CHANGED_EVENT,
} from '../../lib/tickerLayout'
import type { PendingQuestionnaire } from '../../lib/questionnaires'
import { useNotepad } from '../../contexts/NotepadContext'
import NotepadToggle from '../notepad/NotepadToggle'
import CartHeaderButton from '../shop/CartHeaderButton'
import NotepadPanel from '../notepad/NotepadPanel'
import NotepadLeaveModal from '../notepad/NotepadLeaveModal'
import SiteTooltip from '../SiteTooltip'

interface AppChromeProps {
  children: React.ReactNode
  navGroups: NavGroup[]
  displayName: string
  profile: Profile | null
  isPending: boolean
  isGuestPreview: boolean
  isOfficerOrAbove: boolean
  isSuperAdmin: boolean
  showSettingsButton: boolean
  showDbActionsButton: boolean
  showAdminPanelButton: boolean
  pendingQuestionnaires?: PendingQuestionnaire[]
  onOpenQuestionnaire?: (questionnaireId: string) => void
  onOpenQuestionnairesAdmin?: () => void
  onOpenTickerAdmin?: () => void
  onOpenSettings: () => void
  onOpenDbActions: () => void
  onOpenDiscord: () => void
  onOpenAdmin: () => void
  onOpenSupport: () => void
  onSignOut: () => void
  onExitGuestPreview: () => void
}

export default function AppChrome({
  children,
  navGroups,
  displayName,
  profile,
  isPending,
  isGuestPreview,
  isOfficerOrAbove,
  isSuperAdmin,
  showSettingsButton,
  showDbActionsButton,
  showAdminPanelButton,
  pendingQuestionnaires = [],
  onOpenQuestionnaire,
  onOpenQuestionnairesAdmin,
  onOpenTickerAdmin,
  onOpenSettings,
  onOpenDbActions,
  onOpenDiscord,
  onOpenAdmin,
  onOpenSupport,
  onSignOut,
  onExitGuestPreview: _onExitGuestPreview,
}: AppChromeProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const updateAvailable = useAppUpdateAvailable()
  const liveGameVersion = getLiveGameVersionLabel()
  const { runIfNoUnsavedNotes } = useNotepad()
  const headerRef = useRef<HTMLElement>(null)
  const [whatsNew, setWhatsNew] = useState<WhatsNewEntry[]>([])
  const [tickerItems, setTickerItems] = useState<SiteTickerItem[]>([])

  useEffect(() => {
    let cancelled = false
    const load = () => {
      void Promise.all([fetchTickerCategories(), fetchActiveWhatsNewEntries()]).then(
        ([, rows]) => {
          if (!cancelled) setWhatsNew(rows)
        }
      )
    }
    load()
    const onChanged = () => load()
    window.addEventListener(WHATS_NEW_CHANGED_EVENT, onChanged)
    return () => {
      cancelled = true
      window.removeEventListener(WHATS_NEW_CHANGED_EVENT, onChanged)
    }
  }, [])

  useEffect(() => {
    setTickerItems(buildSiteTickerItems(whatsNew, pendingQuestionnaires))
  }, [whatsNew, pendingQuestionnaires])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    const el = headerRef.current
    if (!el) return

    const syncHeight = () => {
      const height = el.getBoundingClientRect().height
      document.documentElement.style.setProperty('--site-header-height', `${height}px`)
    }

    syncHeight()
    const observer = new ResizeObserver(syncHeight)
    observer.observe(el)
    return () => {
      observer.disconnect()
      document.documentElement.style.removeProperty('--site-header-height')
    }
  }, [updateAvailable])

  return (
    <div className="site-page-bg min-h-screen flex flex-col site-ticker-offset">
      <header
        ref={headerRef}
        className="fixed top-0 inset-x-0 z-40 flex flex-col overflow-visible isolate"
      >
        {updateAvailable && <UpdateAvailableBanner />}
        <div className="site-app-header">
          <div className={`site-shell flex items-center gap-2 sm:gap-3 min-w-0 ${pathname === '/ship-shop' ? 'min-h-14' : 'h-14'}`}>
            <AppSidebar groups={navGroups} />
            <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
              {pathname === '/ship-shop' ? (
                <img
                  src="/fuzys-ship-shop.png"
                  alt="Fuzy's Ship Shop"
                  className="ship-shop-header-logo w-auto shrink-0 object-contain object-left"
                />
              ) : (
                <SiteBrandTitle size="compact" layout="inline" align="left" subtle className="truncate" />
              )}
              {liveGameVersion ? (
                <SiteTooltip content={`Star Citizen LIVE (RSI launcher): ${liveGameVersion}`}><span
                  className="shrink-0 max-w-[42vw] sm:max-w-none truncate text-[10px] sm:text-xs font-semibold tabular-nums tracking-tight text-slate-500"
                >
                  {liveGameVersion}
                </span></SiteTooltip>
              ) : null}
              <SiteSupportLink className="shrink-0 whitespace-nowrap text-[10px] sm:text-xs" />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isGuestPreview ? (
                <>
                  <RequestServicesControl disabled={false} />
                  <Link
                    to="/dumper-apps"
                    search={{ app: 'starorg-strings' }}
                    className="site-chrome-control inline-flex items-center !rounded-lg !px-3 !py-1.5 text-xs font-medium whitespace-nowrap"
                  >
                    Dumper Apps
                  </Link>
                  <SignInMenu />
                </>
              ) : (
                <>
                  <RequestServicesControl disabled={isPending} />
                  <AppNotificationBell
                    disabled={isPending}
                    onOpenQuestionnaire={onOpenQuestionnaire}
                  />
                  <AppFriendsMenu disabled={isPending} />
                  <AppUserMenu
                    displayName={displayName}
                    profile={profile}
                    isPending={isPending}
                    isOfficerOrAbove={isOfficerOrAbove}
                    isSuperAdmin={isSuperAdmin}
                    showSettingsButton={showSettingsButton}
                    showDbActionsButton={showDbActionsButton}
                    showAdminPanelButton={showAdminPanelButton}
                    onOpenSettings={onOpenSettings}
                    onOpenDbActions={onOpenDbActions}
                    onOpenDiscord={onOpenDiscord}
                    onOpenAdmin={onOpenAdmin}
                    onOpenQuestionnairesAdmin={onOpenQuestionnairesAdmin}
                    onOpenTickerAdmin={onOpenTickerAdmin}
                    onOpenSupport={onOpenSupport}
                    onSignOut={() => runIfNoUnsavedNotes(onSignOut)}
                  />
                  <SiteHelpChip disabled={isPending} />
                </>
              )}
              <CartHeaderButton />
              <NotepadToggle />
            </div>
          </div>
        </div>
      </header>

      <div className="site-header-offset relative z-10 flex-1 flex flex-col">
        {isGuestPreview && <GuestPreviewBanner />}
        {children}
      </div>

      {!pathname.startsWith('/command-tent') && (
      <footer className="site-footer site-shell relative z-10 mt-8 space-y-1">
        <p>{SITE_COPYRIGHT}</p>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
          <SitePrivacyLink />
          <span className="text-slate-600" aria-hidden>
            ·
          </span>
          <SiteSupportLink />
        </div>
        <p className="text-xs text-slate-600">
          Anonymous usage metrics (tool visits and active time) help improve the site.
        </p>
        <DfpOptOutFooter />
      </footer>
      )}

      <PinnedStatsBar />
      <MySquadDock />
      <NotepadPanel />
      <NotepadLeaveModal />
      <SiteTicker
        items={tickerItems}
        onOpenQuestionnaire={(id) => onOpenQuestionnaire?.(id)}
      />
      {!isGuestPreview && !isPending ? <ServiceRequestAcceptedListener /> : null}
      {!isGuestPreview && !isPending ? <DealChatListener /> : null}
      {!isGuestPreview && !isPending ? <TimeoutWarningListener /> : null}
    </div>
  )
}
