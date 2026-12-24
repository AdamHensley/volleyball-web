import { useState } from 'react'
import { api } from '../api/client'
import { useAccount, type Account } from '../auth/useAccount'

const CONTACT = <a href="mailto:sandbaggersport@gmail.com">sandbaggersport@gmail.com</a>

/** For someone who can't run events yet: how to ask, or what became of their request. */
export function DirectorRequest({ account }: { account: Account }) {
  const { setAccount } = useAccount()
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle')

  async function ask() {
    setState('sending')
    const { data } = await api.PUT('/api/v1/me/director-request').catch(() => ({ data: undefined }))
    setState(data ? 'idle' : 'failed')
    if (data) setAccount(data)
  }

  switch (account.directorRequest) {
    case 'WAITING':
      return <p>You asked to be a director. Your request is waiting for approval, so check back here later.</p>
    case 'DECLINED':
      return <p>Your request to be a director was declined. Questions? Email {CONTACT}.</p>
    case 'APPROVED':
      return <p>Your time as a director has ended. Questions? Email {CONTACT}.</p>
    default:
      return (
        <>
          <p>
            Only approved directors can run tournaments and leagues. If you ask, the person who approves directors
            sees your name and email address.
          </p>
          <button type="button" className="button" disabled={state === 'sending'} onClick={ask}>
            Ask to be a director
          </button>
          {state === 'failed' && (
            <p className="sign-in__error" role="alert">
              Could not send your request. Please try again.
            </p>
          )}
        </>
      )
  }
}
