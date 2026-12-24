/** The IDs of the players on each team. Team 1 is first. */
export type Lineup = string[][]

/** Where a player can go: a team's index, a team that doesn't exist yet, or no team. */
export type Place = number | 'new' | 'none'

/** Moves a player to a team, which takes them off the one they were on. */
export function move(lineup: Lineup, playerId: string, to: Place): Lineup {
  const from = lineup.findIndex((team) => team.includes(playerId))
  if (from === (to === 'none' ? -1 : to)) return lineup
  const without = lineup.map((team) => team.filter((id) => id !== playerId))
  if (to === 'none') return without
  if (to === 'new') return [...without, [playerId]]
  return without.map((team, index) => (index === to ? [...team, playerId] : team))
}
