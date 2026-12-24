import { createContext, useContext } from 'react'
import type { components } from '../api/schema'

export type Account = components['schemas']['Account']

/** The signed-in person as the API describes them, or why there isn't one. */
export type AccountState = Account | 'checking' | 'signed-out' | 'loading' | 'failed'

type Value = { account: AccountState; setAccount: (account: Account) => void }

export const AccountContext = createContext<Value>({ account: 'signed-out', setAccount: () => {} })

export const useAccount = () => useContext(AccountContext)
