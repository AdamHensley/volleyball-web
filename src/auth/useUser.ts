import { onAuthStateChanged, type Auth, type User } from 'firebase/auth'
import { useEffect, useState } from 'react'

/** The signed-in user, or null when signed out. Undefined until Firebase has checked this device. */
export function useUser(auth: Auth): User | null | undefined {
  const [user, setUser] = useState<User | null | undefined>()

  useEffect(() => onAuthStateChanged(auth, setUser), [auth])

  return user
}
