/** The page that opens an event. The code goes in the query, so that a plain form can lead there too. */
export const JOIN_PATH = '/join'

/** The code in this page's address, or null on every other page. Empty if the address has no code. */
export function codeInAddress({ pathname, search }: { pathname: string; search: string }): string | null {
  return pathname === JOIN_PATH ? (new URLSearchParams(search).get('code') ?? '').trim() : null
}

export const joinLink = (code: string) => `${window.location.origin}${JOIN_PATH}?code=${code}`

/** Splits a code in two, which is easier to read out and type. The API ignores the dash. */
export const readableCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`
