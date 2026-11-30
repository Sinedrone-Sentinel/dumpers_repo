import React from 'react'
import { formatKm, headingCardinal, type CaveHold, type CaveSmartRoute } from '../lib/caveNav'

function Heading({ degrees }: { degrees: number }) {
  return (
    <span className="text-white">
      {Math.round(degrees)}° {headingCardinal(degrees)}
    </span>
  )
}

function hostileReason(hold: CaveHold): string {
  if (hold.clearance === 'contract') return 'fires on ships that do not have a contract there'
  if (hold.clearance === 'reputation') return 'fires on ships without enough standing with its owners'
  return 'fires on ships on sight'
}

/** Numbered directions to a spot on a planet or moon surface. `onBody` starts on that body and skips the jump legs. */
export default function SurfaceRouteSteps({
  route,
  target,
  onBody = false,
}: {
  route: CaveSmartRoute
  target: string
  onBody?: boolean
}) {
  const { surface } = route
  const place = surface.place
  const hold = !surface.useOmDescent ? place?.hold ?? null : null
  const jumps = onBody ? null : route.alreadyThere ? (
    <li>You are already at {route.bodyName}.</li>
  ) : (
    route.jumps.map((jump) => <li key={jump}>{jump}.</li>)
  )

  if (surface.useOmDescent || !place) {
    const om = surface.omDescent
    return (
      <ol className="list-decimal space-y-2 pl-5">
        {jumps}
        <li>
          Quantum travel to <span className="text-white">{om.marker}</span> at {route.bodyName}. Do not quantum travel to {route.bodyName}. A quantum trip to the planet does not fly in a straight line.
        </li>
        <li>From {om.marker}, point at the middle of {route.bodyName} and fly in until you reach the surface.</li>
        <li>
          On the surface, fly heading approximately <Heading degrees={om.heading} />. The {target} is approximately {formatKm(om.approxKm)} from there. You cannot hold an exact straight line, so the heading will drift and the distance is approximate.
        </li>
        <li>
          You should arrive flying about <Heading degrees={om.arrivalHeading} />.
        </li>
      </ol>
    )
  }

  if (hold) {
    return (
      <ol className="list-decimal space-y-2 pl-5">
        {jumps}
        <li>
          Quantum travel to <span className="text-white">{hold.marker}</span> at {route.bodyName}.
        </li>
        <li>
          From {hold.marker}, quantum travel toward <span className="text-white">{place.name}</span>. {place.name} {hostileReason(hold)}, so stop{' '}
          <span className="text-white">{hold.holdKm} km</span> short of it.
        </li>
        <li>
          At that stop, turn to heading <Heading degrees={hold.heading} /> and point your nose about{' '}
          <span className="text-white">{Math.max(1, Math.round(hold.pitchDown))}°</span> below the horizon. The {target} is about{' '}
          {formatKm(hold.groundKm)} across the ground. Fly full out; you can pass over the zone once you are on that heading.
        </li>
        <li>
          You should arrive flying about <Heading degrees={hold.arrivalHeading} />.
        </li>
      </ol>
    )
  }

  return (
    <ol className="list-decimal space-y-2 pl-5">
      {onBody ? null : route.alreadyThere ? (
        <li>You are already at {route.bodyName}.</li>
      ) : (
        <>
          {route.jumps.map((jump) => (
            <li key={jump}>{jump}.</li>
          ))}
          <li>Quantum travel to {route.bodyName}.</li>
        </>
      )}
      <li>
        On {route.bodyName}, the closest orbital markers to this {target} are{' '}
        {surface.markers.map((marker, index) => (
          <span key={marker.name}>
            {index > 0 ? ', ' : ''}
            <span className="text-white">{marker.name}</span> {formatKm(marker.km)}
          </span>
        ))}
        .
      </li>
      <li>
        Nearest named location: <span className="text-white">{place.name}</span>, {formatKm(place.km)} from the {target}. From there, fly heading{' '}
        <Heading degrees={place.heading} /> for {formatKm(place.km)}. From the {target}, {place.name} is back on heading{' '}
        {Math.round(place.backHeading)}° {headingCardinal(place.backHeading)}.
      </li>
      <li>
        You should arrive flying about <Heading degrees={place.arrivalHeading} />.
      </li>
    </ol>
  )
}
