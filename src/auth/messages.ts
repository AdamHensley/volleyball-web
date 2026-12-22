/** What to tell someone when sign-in fails, or null if they cancelled it themselves. */
export function signInError(error: unknown): string | null {
  switch ((error as { code?: string }).code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return null
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.'
    case 'auth/account-exists-with-different-credential':
      return 'You already have an account with this email. Sign in the way you did before.'
    case 'auth/invalid-email':
      return 'That isn’t the email address the link was sent to.'
    case 'auth/invalid-action-code':
    case 'auth/expired-action-code':
      return 'That link has expired or was already used. Send yourself a new one.'
    case 'auth/network-request-failed':
      return 'Could not reach the sign-in service. Check your connection and try again.'
    case 'auth/too-many-requests':
    case 'auth/quota-exceeded':
      return 'Too many attempts. Try again later, or sign in another way.'
    default:
      return 'Sign-in failed. Please try again.'
  }
}
