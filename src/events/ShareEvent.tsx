import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { joinLink, readableCode } from '../join/joinCode'

type Props = { name: string; code: string }

/** An event's code, as text to read out and as a QR code to scan. */
export function ShareEvent({ name, code }: Props) {
  const [copied, setCopied] = useState<boolean | null>(null)
  const link = joinLink(code)

  async function copy() {
    setCopied(
      await navigator.clipboard.writeText(link).then(
        () => true,
        () => false,
      ),
    )
  }

  return (
    <div className="share-event">
      {/* Black on white in dark mode too, because some scanners can't read it inverted. */}
      <QRCodeSVG value={link} size={192} marginSize={4} title={`QR code that opens ${name}`} />
      <p className="share-event__code">{readableCode(code)}</p>
      <p>
        Anyone with this code can see the event and the names of the players on its teams, without an account. Once you
        publish the bracket, they can also see it and who is on each team. The code works
        until the day after the event.
      </p>
      <button type="button" className="button" onClick={copy}>
        Copy link
      </button>
      <p role="status">
        {copied === true && 'Link copied.'}
        {copied === false && <>Could not copy. The link is {link}</>}
      </p>
    </div>
  )
}
