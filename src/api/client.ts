import createClient from 'openapi-fetch'
import { endSession, getSession } from '../auth/session'
import type { paths } from './schema'

/**
 * Typed API client generated from the backend's OpenAPI spec.
 *
 * VITE_API_BASE_URL is empty in development (requests go to the page's own origin and
 * through the Vite proxy) and set to the API's URL in deployed builds.
 */
export const api = createClient<paths>({
  baseUrl: import.meta.env.VITE_API_BASE_URL || window.location.origin,
  // Look up fetch on each call rather than once at import, so tests can stub it.
  fetch: (request) => globalThis.fetch(request),
})

api.use({
  onRequest({ request }) {
    const session = getSession()
    if (session) request.headers.set('Authorization', `Bearer ${session.token}`)
    return request
  },
  onResponse({ request, response }) {
    // The API refused the token. Ignore a late answer about one that has since been replaced.
    const refused = request.headers.get('Authorization')
    if (response.status === 401 && refused === `Bearer ${getSession()?.token}`) endSession()
  },
})
