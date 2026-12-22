import {
  isSignInWithEmailLink,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  type Auth,
} from 'firebase/auth'

// Remembered so that opening the link on the same device needs no typing.
const EMAIL_KEY = 'volleyball.signInEmail'

export async function sendLink(auth: Auth, email: string) {
  await sendSignInLinkToEmail(auth, email, {
    url: window.location.origin + window.location.pathname,
    handleCodeInApp: true,
  })
  localStorage.setItem(EMAIL_KEY, email)
}

/** Whether the page was opened from a sign-in email. */
export const openedFromLink = (auth: Auth) => isSignInWithEmailLink(auth, window.location.href)

export const rememberedEmail = () => localStorage.getItem(EMAIL_KEY)

/** Signs in with the link that opened this page. It works once, so it's then removed from the URL. */
export async function finishLink(auth: Auth, email: string) {
  try {
    await signInWithEmailLink(auth, email, window.location.href)
    localStorage.removeItem(EMAIL_KEY)
    leaveLink()
  } catch (error) {
    // Typing the wrong address doesn't use up the link, so they can try again.
    if (!isWrongEmail(error)) leaveLink()
    throw error
  }
}

function leaveLink() {
  window.history.replaceState(null, '', window.location.pathname)
}

const isWrongEmail = (error: unknown) => (error as { code?: string }).code === 'auth/invalid-email'
