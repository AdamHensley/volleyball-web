import { getWebInstrumentations, initializeFaro } from '@grafana/faro-web-sdk'
import { TracingInstrumentation } from '@grafana/faro-web-tracing'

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
