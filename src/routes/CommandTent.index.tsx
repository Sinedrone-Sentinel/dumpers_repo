import { useCallback, useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import SiteTooltip from '../components/SiteTooltip'
import CommandTentPanel from '../components/commandTent/CommandTentPanel'
import CommandTentStatsBar from '../components/commandTent/CommandTentStatsBar'
import MySquadSlots from '../components/commandTent/MySquadSlots'
import ShareSettingsModal from '../components/commandTent/ShareSettingsModal'
import TeamView from '../components/commandTent/TeamView'
import { useAuth } from '../contexts/AuthContext'
import { useFriends } from '../contexts/FriendsContext'
import { sectionByFriendGroup } from '../lib/friends'
import { useCommandTentSelf } from '../hooks/useCommandTentSelf'
import { useCommandTentRoster } from '../hooks/useCommandTentRoster'
import { useCommandTentTeam } from '../hooks/useCommandTentTeam'
import { notifyNotificationsChanged } from '../hooks/useNotificationInbox'
import { DUMPER_APPS_DISPLAY_NAME } from '../config/bpDumper'
import { EXPOSURE_TEXT, frameForView, qtEtaText } from '../lib/commandTent'
import { teamActions } from '../lib/commandTentTeam'

const PANEL_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] content-start items-start gap-3'

export default function CommandTentRoute() {
  const { user, profile } = useAuth()
  const { loading, error, frame, signal, banner, prefs, view: viewPrefs, saving, savePrefs, saveView } = useCommandTentSelf()
  const { roster, error: rosterError, refresh: refreshRoster } = useCommandTentRoster()
  const { team, maxMembers, invitesToMe, error: teamError, refresh } = useCommandTentTeam()
  const { friends: friendList, groups: friendGroups } = useFriends()
  const [shareOpen, setShareOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [view, setView] = useState<'friends' | 'command'>('friends')
  const inTeam = Boolean(team)
  const commandView = view === 'command' && inTeam

  // Joining a team opens the Command view; leaving it falls back to Friends.
  useEffect(() => {
    setView(inTeam ? 'command' : 'friends')
  }, [inTeam])

  // Who you may see changes with your post, so reload the roster when the team changes.
  const teamShape = team
    ? JSON.stringify([team.commanderId, team.platoons, team.squads, team.members.map((m) => [m.userId, m.platoonId, m.squadId])])
    : ''
  useEffect(() => {
    void refreshRoster()
  }, [teamShape, refreshRoster])

  const handle = profile?.rsi_handle?.trim() || 'You'
  const verified = Boolean(profile?.rsi_handle_verified)
  // While sharing, your panel shows what others get. Hidden, it falls back to your own full frame.
  const ownFrame = frameForView(frame, viewPrefs)
  const me = prefs.share_enabled ? roster.find((m) => m.isSelf) : undefined
  const sharing = {
    on: prefs.share_enabled,
    busy: saving,
    onToggle: () => void savePrefs({ share_enabled: !prefs.share_enabled }),
  }
  const friends = roster.filter((m) => !m.isSelf && m.isFriend)
  const friendSections = sectionByFriendGroup(friends, friendList, friendGroups)
  const pageError = error || rosterError || teamError || actionError

  const run = async (fn: () => Promise<{ error?: string }>) => {
    setBusy(true)
    setActionError(null)
    const result = await fn()
    setBusy(false)
    if (result.error) {
      setActionError(result.error)
      return
    }
    notifyNotificationsChanged()
    void refresh()
  }

  const panelFor = useCallback(
    (userId: string) => {
      if (userId === user?.id) return { frame: ownFrame, signal, differentShard: false }
      const person = roster.find((m) => m.userId === userId)
      return person
        ? { frame: person.frame, signal: person.signal, differentShard: person.differentShard }
        : { frame: null, signal: 'offline' as const, differentShard: false }
    },
    [user?.id, ownFrame, signal, roster]
  )

  const shareButton = (
    <SiteTooltip side="top" content="Choose which parts of your status your friends and team can see.">
      <button type="button" className="site-btn-secondary px-2.5 py-1 text-xs" onClick={() => setShareOpen(true)}>
        Share settings
      </button>
    </SiteTooltip>
  )

  const viewToggle = (
    <div className="mr-auto">
      <SiteTooltip
        side="top"
        content={
          commandView
            ? 'Switch to your panel and your friends.'
            : inTeam
              ? 'Switch to your Command Tent team.'
              : 'Take Command or accept an invite to use the Command view.'
        }
      >
        <button
          type="button"
          className="site-btn-secondary px-2.5 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-40"
          disabled={!inTeam}
          onClick={() => setView(commandView ? 'friends' : 'command')}
        >
          {commandView ? 'Friends view' : 'Command view'}
        </button>
      </SiteTooltip>
    </div>
  )

  const selfFooter = inTeam ? (
    <>
      {viewToggle}
      {shareButton}
    </>
  ) : (
    <>
      {viewToggle}
      {shareButton}
      <SiteTooltip side="top" content="Start a Command Tent with you as Commander.">
        <button
          type="button"
          className="site-btn-primary px-2.5 py-1 text-xs"
          disabled={busy}
          onClick={() => void run(teamActions.takeCommand)}
        >
          Take Command
        </button>
      </SiteTooltip>
    </>
  )

  return (
    <main className="relative z-10 flex h-[calc(100dvh-var(--site-header-height,3.5rem)-var(--site-ticker-height,0px))] w-full min-w-0 flex-col overflow-hidden">
      {!verified ? (
        <div className="site-shell py-6">
          <div className="site-empty">Command Tent needs a verified RSI handle. Verify yours in Settings.</div>
        </div>
      ) : (
        <>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {(banner !== 'none' || pageError || (!team && invitesToMe.length > 0)) && (
              <div className="space-y-2 px-4 pt-4">
                {banner !== 'none' && (
                  <div className={banner === 'external_actions' ? 'site-banner-error' : 'site-banner-warn'} role="alert">
                    <p>{EXPOSURE_TEXT.external}</p>
                    {banner === 'external_actions' && <p className="mt-1">{EXPOSURE_TEXT.actions}</p>}
                  </div>
                )}
                {pageError && <div className="site-banner-error">{pageError}</div>}
                {!team &&
                  invitesToMe.map((invite) => (
                    <div key={invite.id} className="site-banner-info flex flex-wrap items-center gap-2">
                      <span className="flex-1">{invite.fromHandle} invited you to their Command Tent.</span>
                      <button
                        type="button"
                        className="site-btn-success px-2.5 py-1 text-xs"
                        disabled={busy}
                        onClick={() => void run(() => teamActions.respondInvite(invite.id, true))}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        className="site-btn-danger px-2.5 py-1 text-xs"
                        disabled={busy}
                        onClick={() => void run(() => teamActions.respondInvite(invite.id, false))}
                      >
                        Decline
                      </button>
                    </div>
                  ))}
              </div>
            )}

            {commandView && team && user?.id ? (
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <TeamView
                team={team}
                maxMembers={maxMembers}
                viewerId={user.id}
                panelFor={panelFor}
                friendSections={friendSections.map((s) => ({
                  ...s,
                  people: s.people.map((f) => ({ userId: f.userId, handle: f.handle })),
                }))}
                selfFooter={selfFooter}
                selfSharing={sharing}
                onChanged={() => {
                  notifyNotificationsChanged()
                  void refresh()
                }}
              />
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="max-h-[60%] shrink-0 overflow-y-auto overscroll-contain p-4 pb-3">
                  <div className="flex flex-col gap-3 xl:flex-row xl:items-start">
                    <div className="w-full xl:w-[17rem] xl:shrink-0">
                    <CommandTentPanel
                      handle={me?.handle ?? handle}
                      frame={signal === 'offline' ? null : ownFrame}
                      signal={signal}
                      sharing={sharing}
                      footer={selfFooter}
                      offlineHint={
                        loading ? null : (
                          <>
                            Turn on Game Telemetry in Star Citizen under Options, Comms, FOIP, VR &amp; Head Tracking, then play
                            with {DUMPER_APPS_DISPLAY_NAME} running and your panel lights up.{' '}
                            <Link to="/dumper-apps" search={{ app: 'bp-dumper' }} className="text-orange-300 underline">
                              Get {DUMPER_APPS_DISPLAY_NAME}
                            </Link>
                          </>
                        )
                      }
                    />
                    </div>
                    <MySquadSlots mode="assign" />
                  </div>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
                  {friendSections.map((section) => (
                    <section key={section.id} className="mb-4 last:mb-0" aria-label={section.label}>
                      <h2 className="site-label mb-2">
                        {section.label} ({section.people.length})
                      </h2>
                      <div className={PANEL_GRID}>
                        {section.people.map((m) => (
                          <CommandTentPanel
                            key={m.userId}
                            dragUserId={m.userId}
                            handle={m.handle}
                            frame={m.frame}
                            signal={m.signal}
                            differentShard={m.differentShard}
                          />
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              </div>
            )}
          </div>

          <CommandTentStatsBar
            frame={ownFrame}
            signal={signal}
            qtEta={viewPrefs.view_qt_eta && signal !== 'offline' ? qtEtaText(frameForView(frame, { ...viewPrefs, view_quantum: true, view_qt_eta: true })) : ''}
          />
        </>
      )}

      {shareOpen && (
        <ShareSettingsModal
          prefs={prefs}
          view={viewPrefs}
          saving={saving}
          onChange={(next) => void savePrefs(next)}
          onViewChange={(next) => void saveView(next)}
          onClose={() => setShareOpen(false)}
        />
      )}
    </main>
  )
}
