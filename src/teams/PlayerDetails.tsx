import { SKILL_LEVELS } from '../players/skillLevels'
import type { Player } from './rules'

const GENDERS: Record<Player['gender'], string> = { WOMAN: 'Woman', MAN: 'Man' }

/** What matters about a player when making teams. */
export function PlayerDetails({ player }: { player: Player }) {
  return (
    <span className="player-chip__details">
      {GENDERS[player.gender]} · {SKILL_LEVELS[player.skillLevel]}
    </span>
  )
}
