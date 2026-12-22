/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_FARO_URL?: string
  readonly VITE_GOOGLE_CLIENT_ID?: string
}

/** Version from package.json, set in vite.config.ts. */
declare const __APP_VERSION__: string

interface ImportMeta {
  readonly env: ImportMetaEnv
}
