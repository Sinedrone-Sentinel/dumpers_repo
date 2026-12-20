import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { useClickOutside } from '../../hooks/useClickOutside'
import type { Profile } from '../../lib/supabase'
import { DUMPER_APPS_DISPLAY_NAME } from '../../config/bpDumper'
import RsiVerifiedBadge from '../RsiVerifiedBadge'
import OfficerToolsModal from '../OfficerToolsModal'
import ShipHangarModal from '../shipHangar/ShipHangarModal'
import CommandTentAdminModal from '../commandTent/CommandTentAdminModal'
import { useAuth } from '../../contexts/AuthContext'
import { useOwnTelemetryLive } from '../../hooks/useOwnTelemetryLive'
import { useCommandTentSharePrefs } from '../../hooks/useCommandTentSharePrefs'

interface AppUserMenuProps {
  displayName: string
  profile: Profile | null
  isPending: boolean
  isOfficerOrAbove: boolean
  isSuperAdmin: boolean
  showSettingsButton: boolean
  showDbActionsButton: boolean
  showAdminPanelButton: boolean
  onOpenSettings: () => void
  onOpenDbActions: () => void
  onOpenDiscord: () => void
  onOpenAdmin: () => void
  onOpenQuestionnairesAdmin?: () => void
  onOpenTickerAdmin?: () => void
  onOpenSupport: () => void
  onSignOut: () => void
}

function MenuSectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-4 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
      {children}
    </p>
  )
}

function MenuDivider() {
  return <div className="border-t border-orange-500/15 my-1" />
}

const menuItemClass =
  'w-full px-4 py-2 text-left text-sm text-slate-300 hover:bg-orange-950/40 hover:text-amber-100 transition-colors'

export default function AppUserMenu({
  displayName,
  profile,
  isPending,
  isOfficerOrAbove,
  isSuperAdmin,
  showSettingsButton,
  showDbActionsButton,
  showAdminPanelButton,
  onOpenSettings,
  onOpenDbActions,
  onOpenDiscord,
  onOpenAdmin,
  onOpenQuestionnairesAdmin,
  onOpenTickerAdmin,
  onOpenSupport,
  onSignOut,
}: AppUserMenuProps) {
  const [open, setOpen] = useState(false)
  const [showOfficerTools, setShowOfficerTools] = useState(false)
  const [showHangar, setShowHangar] = useState(false)
  const [showCommandTentAdmin, setShowCommandTentAdmin] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const routerLocation = useRouterState({ select: (s) => s.location })
  const { canUseFeature } = useAuth()
  const commandTent = Boolean(profile?.rsi_handle_verified) && canUseFeature('command_tent')
  const telemetryLive = useOwnTelemetryLive(commandTent)
  const { prefs: sharePrefs } = useCommandTentSharePrefs(commandTent)
  const telemetryGlow = telemetryLive ? (sharePrefs.share_enabled ? 'sharing' : 'live') : undefined

  const close = useCallback(() => {
    setOpen(false)
  }, [])

  useClickOutside(containerRef, open, close)

  useEffect(() => {
    close()
  }, [routerLocation.pathname, routerLocation.searchStr, close])

  if (isPending) {
    return (
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 px-2 py-1 bg-amber-950/80 border border-amber-500/50 rounded-lg">
          <div className="w-6 h-6 rounded-full bg-amber-600/30 border border-amber-500/50 flex items-center justify-center">
            <svg className="w-3.5 h-3.5 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <span className="text-amber-300 text-xs font-semibold uppercase tracking-wide">Pending</span>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="px-2 py-1 text-xs text-slate-400 hover:text-white transition-colors"
        >
          Sign out
        </button>
      </div>
    )
  }

  const roleLabel =
    profile?.role === 'super-admin'
      ? 'Super Admin'
      : profile?.role === 'officer'
        ? 'Officer'
        : 'Member'

  const roleClass =
    profile?.role === 'super-admin'
      ? 'bg-purple-900/50 text-purple-400'
      : profile?.role === 'officer'
        ? 'bg-blue-900/50 text-blue-400'
        : 'bg-green-900/50 text-green-400'

  const showAccount = showSettingsButton
  const showHelp = !isSuperAdmin
  const showOfficer = isOfficerOrAbove
  const showSiteAdmin = isSuperAdmin
  const showPartnership = !!profile?.rsi_handle_verified
  const showContribute = !!profile && profile.role !== 'pending'

  return (
    <>
      <div ref={containerRef} className="relative shrink-0">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className={`site-chrome-control gap-1.5 px-2 py-1${telemetryGlow ? ' site-telemetry-glow' : ''}`}
          data-telemetry={telemetryGlow}
        >
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt={displayName} className="w-6 h-6 rounded-full ring-1 ring-orange-500/30" />
          ) : (
            <div className="w-6 h-6 rounded-full bg-orange-950/80 border border-orange-500/40 flex items-center justify-center text-amber-100 text-xs">
              {displayName[0]?.toUpperCase()}
            </div>
          )}
          <span className="text-xs hidden sm:inline max-w-[100px] truncate text-slate-100">{displayName}</span>
          <svg className="w-3 h-3 text-amber-200/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {open && (
          <div className="site-menu-panel absolute right-0 top-full mt-2 w-56 z-[60] max-h-[min(70dvh,24rem)] overflow-y-auto overscroll-contain">
            <div className="p-3 border-b border-orange-500/20 bg-gradient-to-r from-orange-950/35 to-transparent">
              <p className="text-white font-medium truncate flex items-center gap-1.5">
                <span>{displayName}</span>
                {profile?.rsi_handle_verified && <RsiVerifiedBadge size="sm" />}
              </p>
              {profile?.rsi_handle && (
                <p className="text-slate-500 text-xs truncate">({profile.display_name})</p>
              )}
              <p className="text-slate-400 text-sm truncate">{profile?.email}</p>
              <p className="text-xs mt-1">
                <span className={`px-1.5 py-0.5 rounded ${roleClass}`}>{roleLabel}</span>
              </p>
            </div>

            {showAccount && (
              <div className="py-1">
                <MenuSectionLabel>Account</MenuSectionLabel>
                <button
                  type="button"
                  onClick={() => {
                    close()
                    onOpenSettings()
                  }}
                  className={menuItemClass}
                >
                  Settings
                </button>
                <button
                  type="button"
                  onClick={() => {
                    close()
                    setShowHangar(true)
                  }}
                  className={menuItemClass}
                >
                  Ship Hangar
                </button>
                <Link to="/flight-profile" onClick={close} className={`block ${menuItemClass}`}>
                  Flight Profile
                </Link>
                <Link to="/dumper-apps" onClick={close} className={`block ${menuItemClass}`}>
                  {DUMPER_APPS_DISPLAY_NAME}
                </Link>
                <Link to="/discord-subscribe" onClick={close} className={`block ${menuItemClass}`}>
                  Webhooks
                </Link>
                {showPartnership && (
                  <Link to="/partnership" onClick={close} className={`block ${menuItemClass}`}>
                    Partnership
                  </Link>
                )}
                {showContribute && (
                  <Link to="/contribute" onClick={close} className={`block ${menuItemClass}`}>
                    Contribute
                  </Link>
                )}
              </div>
            )}

            {showHelp && (
              <>
                <MenuDivider />
                <div className="py-1">
                  <MenuSectionLabel>Help</MenuSectionLabel>
                  <button
                    type="button"
                    onClick={() => {
                      close()
                      onOpenSupport()
                    }}
                    className={menuItemClass}
                  >
                    Support
                  </button>
                </div>
              </>
            )}

            {showOfficer && (
              <>
                <MenuDivider />
                <div className="py-1">
                  <MenuSectionLabel>Officer</MenuSectionLabel>
                  <Link to="/support-dashboard" onClick={close} className={`block ${menuItemClass}`}>
                    Support Dashboard
                  </Link>
                  {showAdminPanelButton && (
                    <button
                      type="button"
                      onClick={() => {
                        close()
                        onOpenAdmin()
                      }}
                      className={menuItemClass}
                    >
                      Admin Panel
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      close()
                      setShowOfficerTools(true)
                    }}
                    className={menuItemClass}
                  >
                    Officer Tools
                  </button>
                </div>
              </>
            )}

            {showSiteAdmin && (
              <>
                <MenuDivider />
                <div className="py-1">
                  <MenuSectionLabel>Site admin</MenuSectionLabel>
                  <Link to="/analytics" onClick={close} className={`block ${menuItemClass}`}>
                    Site Analytics
                  </Link>
                  <Link to="/contributor-team" onClick={close} className={`block ${menuItemClass}`}>
                    Contributor Team
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      close()
                      onOpenDiscord()
                    }}
                    className={menuItemClass}
                  >
                    Discord
                  </button>
                  {onOpenQuestionnairesAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        close()
                        onOpenQuestionnairesAdmin()
                      }}
                      className={menuItemClass}
                    >
                      Questionnaires
                    </button>
                  )}
                  {onOpenTickerAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        close()
                        onOpenTickerAdmin()
                      }}
                      className={menuItemClass}
                    >
                      Updates Ticker
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      close()
                      setShowCommandTentAdmin(true)
                    }}
                    className={menuItemClass}
                  >
                    Command Tent
                  </button>
                  {showDbActionsButton && (
                    <button
                      type="button"
                      onClick={() => {
                        close()
                        onOpenDbActions()
                      }}
                      className={menuItemClass}
                    >
                      DB Actions
                    </button>
                  )}
                </div>
              </>
            )}

            <MenuDivider />
            <div className="py-1">
              <button
                type="button"
                onClick={() => {
                  close()
                  onSignOut()
                }}
                className="w-full px-4 py-2 text-left text-sm text-red-300 hover:bg-red-950/40 hover:text-red-100 transition-colors"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}
      </div>

      {showOfficerTools && (
        <OfficerToolsModal
          isSuperAdmin={isSuperAdmin}
          onClose={() => setShowOfficerTools(false)}
        />
      )}
      {showCommandTentAdmin && <CommandTentAdminModal onClose={() => setShowCommandTentAdmin(false)} />}
      {showHangar && (
        <ShipHangarModal
          mode="manage"
          rsiVerified={Boolean(profile?.rsi_handle_verified)}
          onClose={() => setShowHangar(false)}
        />
      )}
    </>
  )
}
