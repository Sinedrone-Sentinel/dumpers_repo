/** Role tasks. Same keys and labels as command_tent_role_catalog (migration 240). */
export interface CommandTentRole {
  key: string
  label: string
  /** Shown in a tooltip next to the role picker when the game limits who reports it. */
  hint?: string
}

export const COMMAND_TENT_ROLES: CommandTentRole[] = [
  { key: 'pilot', label: 'Pilot' },
  { key: 'gunner', label: 'Gunner (manned turret)' },
  { key: 'crew', label: 'Crew station' },
  { key: 'flight', label: 'Flight' },
  { key: 'combat', label: 'Combat' },
  { key: 'turret', label: 'Turret' },
  { key: 'missile', label: 'Missile Operator' },
  { key: 'scanning', label: 'Scanning' },
  { key: 'mining', label: 'Mining' },
  { key: 'quantum_navigation', label: 'Quantum Navigation' },
  { key: 'refuel', label: 'Refuel' },
  { key: 'salvage', label: 'Salvage' },
  { key: 'on_foot', label: 'On foot' },
  { key: 'eva', label: 'EVA' },
  {
    key: 'quantum_traveling',
    label: 'Quantum traveling',
    hint: 'The game only reports quantum travel to whoever is at the ship controls, and it only counts while they share Quantum.',
  },
]

export function roleLabel(key: string | null | undefined): string {
  return COMMAND_TENT_ROLES.find((r) => r.key === key)?.label ?? 'Role'
}
