import { startSession } from './session'

/** The parts of Google Identity Services used here. https://developers.google.com/identity/gsi/web */
interface GoogleId {
  initialize(config: {
    client_id: string
    callback: (response: { credential: string }) => void
    auto_select?: boolean
    itp_support?: boolean
  }): void
  renderButton(parent: HTMLElement, options: { theme?: string; size?: string; text?: string }): void
  prompt(): void
  disableAutoSelect(): void
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
  }
}

let loading: Promise<GoogleId> | undefined

/** Loads Google's script and sets it up, once per page. */
export function loadGoogle(clientId: string): Promise<GoogleId> {
  loading ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => {
      const id = window.google!.accounts.id
      id.initialize({
        client_id: clientId,
        callback: ({ credential }) => startSession(credential),
        // Lets prompt() renew a session without a click, if one Google account has approved the app.
        auto_select: true,
        itp_support: true,
      })
      resolve(id)
    }
    script.onerror = () => {
      script.remove()
      loading = undefined // so the next attempt starts over
      reject(new Error('Could not load Google sign-in'))
    }
    document.head.append(script)
  })
  return loading
}
