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

export default function MySquadSlots({ mode }: MySquadSlotsProps) {
  const navigate = useNavigate()
  const { slots, userId } = useMySquad()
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
    <div className={assign ? 'grid min-w-0 flex-1 grid-cols-2 gap-3 xl:grid-cols-4' : 'flex w-[17rem] flex-col gap-2'} aria-label="My Squad">
      {slots.map((slot, index) => (
        <SquadSlot
          key={slot?.userId ?? `empty-${index}`}
          index={index}
          slot={slot}
          assign={assign}
          roster={roster}
          onDrop={(event) => dropOn(index, event)}
          onEmpty={() => {
            if (!assign) void navigate({ to: '/command-tent' })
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
      ))}
    </div>
  )
}

function SquadSlot({
  index,
  slot,
  assign,
  roster,
  onDrop,
  onEmpty,
  onDragStartSlot,
  onDragOut,
}: {
  index: number
  slot: MySquadSlot | null
  assign: boolean
  roster: ReturnType<typeof useCommandTentRoster>['roster']
  onDrop: (event: DragEvent) => void
  onEmpty: () => void
  onDragStartSlot: () => void
  onDragOut: (memberId: string) => void
}) {
  const person = slot ? roster.find((row) => row.userId === slot.userId) : undefined
  const handle = person?.handle ?? slot?.handle ?? ''

  return (
    <div
      className={slot ? '' : `${siteHud.monitor} ${assign ? 'min-h-[7.5rem]' : 'min-h-[4.5rem]'}`}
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
        <SiteTooltip
          side="top"
          content={assign ? 'Drag a friend or teammate into this slot.' : 'Open Command Tent to add someone to My Squad.'}
        >
          <button
            type="button"
            className={`flex h-full w-full items-center justify-center px-3 text-sm text-slate-500 ${assign ? 'min-h-[7.5rem]' : 'min-h-[4.5rem]'}`}
            onClick={onEmpty}
          >
            {assign ? 'Drop a member here' : 'Empty squad slot'}
          </button>
        </SiteTooltip>
      )}
    </div>
  )
}
