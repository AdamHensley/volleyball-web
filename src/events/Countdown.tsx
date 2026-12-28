import { dateOf } from './schedule'

type Props = { startsOn: string; startsAt?: string | null; now: Date }

const SECOND = 1000
const DAY = 24 * 60 * 60 * SECOND

/** The time until an event starts, or the days until its date when it has no start time. */
export function Countdown({ startsOn, startsAt, now }: Props) {
  if (!startsAt) return <p className="countdown__days">{daysUntil(startsOn, now)}</p>

  const left = Math.ceil((Date.parse(startsAt) - now.getTime()) / SECOND)
  if (left <= 0) return <p className="countdown__days">Started</p>
  const parts = [
    { value: Math.floor(left / 86400), unit: 'day' },
    { value: Math.floor(left / 3600) % 24, unit: 'hour' },
    { value: Math.floor(left / 60) % 60, unit: 'minute' },
    { value: left % 60, unit: 'second' },
  ]
  return (
    // Screen readers don't read a timer out every second, only when someone moves to it.
    <div className="countdown" role="timer" aria-label="Time until it starts">
      {parts.map(({ value, unit }) => (
        <span key={unit} className="countdown__part">
          <span className="countdown__value">{value}</span>{' '}
          <span className="countdown__unit">{value === 1 ? unit : `${unit}s`}</span>{' '}
        </span>
      ))}
    </div>
  )
}

function daysUntil(startsOn: string, now: Date) {
  // Both are midnight in UTC, so that a change to daylight saving time can't make a day longer or shorter.
  const days = (Date.parse(startsOn) - Date.parse(dateOf(now))) / DAY
  if (days <= 0) return 'Today'
  return days === 1 ? 'Tomorrow' : `In ${days} days`
}
