import { getWebInstrumentations, initializeFaro } from '@grafana/faro-web-sdk'
import { TracingInstrumentation } from '@grafana/faro-web-tracing'

/** Page URLs are part of every report. This keeps the one-time code in an emailed sign-in link out. */
export function redactSignInCode<T>(item: T): T {
  const json = JSON.stringify(item)
  return json.includes('oobCode')
    ? (JSON.parse(json.replace(/(oobCode(?:=|%3D))[^&"#%\\]+/g, '$1redacted')) as T)
    : item
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Sends page loads, errors and traces to Grafana Cloud, and adds a `traceparent` header to API
 * calls so the API continues the trace that started in the browser.
 *
 * Does nothing without VITE_FARO_URL, so development and tests send no telemetry. Call it before
 * rendering, because it wraps `fetch`.
 */
export function startTelemetry(env: ImportMetaEnv = import.meta.env) {
  if (!env.VITE_FARO_URL) return

  const apiUrl = env.VITE_API_BASE_URL
  initializeFaro({
    url: env.VITE_FARO_URL,
    app: { name: 'volleyball-web', version: __APP_VERSION__, environment: env.MODE },
    beforeSend: redactSignInCode,
    instrumentations: [
      ...getWebInstrumentations(),
      new TracingInstrumentation({
        instrumentationOptions: {
          // The API is on another origin, and only it should receive the header.
          propagateTraceHeaderCorsUrls: apiUrl ? [new RegExp(`^${escapeRegExp(apiUrl)}/`)] : [],
        },
      }),
    ],
  })
}
