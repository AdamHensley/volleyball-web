import { initializeApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'

const { VITE_FIREBASE_API_KEY: apiKey, VITE_FIREBASE_PROJECT_ID: projectId } = import.meta.env

/**
 * Firebase Authentication, or null when the environment has no Firebase settings. It keeps people
 * signed in on their device and renews their ID token every hour.
 */
export const auth: Auth | null =
  apiKey && projectId
    ? getAuth(initializeApp({ apiKey, projectId, authDomain: `${projectId}.firebaseapp.com` }))
    : null
