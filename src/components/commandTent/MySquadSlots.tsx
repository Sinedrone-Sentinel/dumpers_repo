import { useRef, type DragEvent } from 'react'
import { useNavigate } from '@tanstack/react-router'
import CommandTentPanel from './CommandTentPanel'
import MySquadMiniCard from './MySquadMiniCard'
import SiteTooltip from '../SiteTooltip'
import { useCommandTentRoster } from '../../hooks/useCommandTentRoster'
import { useMySquad } from '../../hooks/useMySquad'
import {
  assignMySquadSlot,
  clearMySquadUser,
  MY_SQUAD_DRAG,
  setMySquadEmptyHidden,
  type MySquadSlot,
} from '../../lib/mySquad'
import { siteHud } from '../../lib/siteTheme'

interface MySquadSlotsProps {
  /** Command Tent slots accept a drop and stay expandable. Other pages show the short card only. */
  mode: 'assign' | 'watch'
}

function readDragUser(event: DragEvent): string {
  return event.dataTransfer.getData(MY_SQUAD_DRAG) || event.dataTransfer.getData('text/plain')
}

function EyeIcon({ hidden }: { hidden: boolean }) {
  return hidden ? (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
      <path strokeWidth={1.7} strokeLinecap="round" d="M3 3l18 18" />
      <path strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" d="M10.6 10.6A2 2 0 0 0 12 14a2 2 0 0 0 1.4-.6M9.9 5.1A10.8 10.8 0 0 1 12 5c5 0 9.3 3.1 11 7.5a12 12 0 0 1-3.2 4.4M6.1 6.1A12 12 0 0 0 1 12.5C2.7 16.9 7 20 12 20c1.6 0 3.1-.3 4.5-.9" />
    </svg>
  ) : (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
      <path strokeWidth={1.7} strokeLinejoin="round" d="M1 12.5C2.7 8.1 7 5 12 5s9.3 3.1 11 7.5C21.3 16.9 17 20 12 20S2.7 16.9 1 12.5z" />
      <circle cx="12" cy="12.5" r="3" strokeWidth={1.7} />
    </svg>
  )
}

export default function MySquadSlots({ mode }: MySquadSlotsProps) {
  const navigate = useNavigate()
  const { slots, hiddenEmpty, userId } = useMySquad()
  const { roster } = useCommandTentRoster()
  const assign = mode === 'assign'
  const droppedOnSlot = useRef(false)

  const dropOn = (index: number, event: DragEvent) => {
    event.preventDefault()
    droppedOnSlot.current = true
    if (!userId || !assign) return
    const memberId = readDragUser(event)
    const person = roster.find((row) => row.userId === memberId && !row.isSelf)
    if (!person) return
    assignMySquadSlot(userId, index, { userId: person.userId, handle: person.handle })
  }

  return (
    <div className={assign ? 'grid min-w-0 flex-1 grid-cols-2 items-start gap-3 xl:grid-cols-4' : 'flex w-[17rem] flex-col gap-2'} aria-label="My Squad">
      {slots.map((slot, index) => {
        if (!assign && !slot && hiddenEmpty[index]) return null
        return (
          <SquadSlot
            key={slot?.userId ?? `empty-${index}`}
            index={index}
            slot={slot}
            hidden={Boolean(hiddenEmpty[index])}
            assign={assign}
            roster={roster}
            onDrop={(event) => dropOn(index, event)}
            onEmpty={() => {
              if (!assign) void navigate({ to: '/command-tent' })
            }}
            onToggleHidden={() => {
              if (userId) setMySquadEmptyHidden(userId, index, !hiddenEmpty[index])
            }}
            onDragStartSlot={() => {
              droppedOnSlot.current = false
            }}
            onDragOut={(memberId) => {
              if (droppedOnSlot.current) {
                droppedOnSlot.current = false
                return
              }
              if (userId) clearMySquadUser(userId, memberId)
            }}
          />
        )
      })}
    </div>
  )
}

function SquadSlot({
  index,
  slot,
  hidden,
  assign,
  roster,
  onDrop,
  onEmpty,
  onToggleHidden,
  onDragStartSlot,
  onDragOut,
}: {
  index: number
  slot: MySquadSlot | null
  hidden: boolean
  assign: boolean
  roster: ReturnType<typeof useCommandTentRoster>['roster']
  onDrop: (event: DragEvent) => void
  onEmpty: () => void
  onToggleHidden: () => void
  onDragStartSlot: () => void
  onDragOut: (memberId: string) => void
}) {
  const person = slot ? roster.find((row) => row.userId === slot.userId) : undefined
  const handle = person?.handle ?? slot?.handle ?? ''

  return (
    <div
      className={slot ? '' : `${siteHud.monitor} relative ${assign ? 'h-[5.5rem]' : 'min-h-[4.5rem]'}`}
      data-squad-slot={index}
      onDragOver={(event) => {
        if (!assign) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
      }}
      onDrop={onDrop}
    >
      {slot ? (
        <div
          draggable
          onDragStart={(event) => {
            onDragStartSlot()
            event.dataTransfer.setData(MY_SQUAD_DRAG, slot.userId)
            event.dataTransfer.setData('text/plain', slot.userId)
            event.dataTransfer.effectAllowed = 'move'
          }}
          onDragEnd={(event) => {
            const target = document.elementFromPoint(event.clientX, event.clientY)
            if (!target?.closest('[data-squad-slot]')) onDragOut(slot.userId)
          }}
        >
          {assign ? (
            <CommandTentPanel
              handle={handle}
              frame={person?.frame ?? null}
              signal={person?.signal ?? 'offline'}
              differentShard={person?.differentShard}
            />
          ) : (
            <MySquadMiniCard
              handle={handle}
              frame={person?.frame ?? null}
              signal={person?.signal ?? 'offline'}
            />
          )}
        </div>
      ) : (
        <>
          <SiteTooltip
            side="top"
            className="block h-full w-full"
            content={assign ? 'Drag a friend or teammate into this slot.' : 'Open Command Tent to add someone to My Squad.'}
          >
            <button
              type="button"
              className={`flex h-full w-full items-center justify-center px-3 text-sm text-slate-500 ${assign ? 'h-[5.5rem]' : 'min-h-[4.5rem]'}`}
              onClick={onEmpty}
            >
              {assign ? 'Drop a member here' : 'Empty squad slot'}
            </button>
          </SiteTooltip>
          {assign ? (
            <div className="absolute right-1.5 top-1.5 z-10">
              <SiteTooltip side="top" content={hidden ? 'Show this empty slot on other pages.' : 'Hide this empty slot on other pages.'}>
                <button
                  type="button"
                  className="rounded p-0.5 text-slate-400 hover:text-white"
                  aria-pressed={!hidden}
                  aria-label={hidden ? 'Show this empty slot on other pages' : 'Hide this empty slot on other pages'}
                  onClick={(event) => {
                    event.stopPropagation()
                    onToggleHidden()
                  }}
                >
                  <EyeIcon hidden={hidden} />
                </button>
              </SiteTooltip>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
