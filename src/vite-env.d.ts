/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_FARO_URL?: string
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  /** 'true' shows the Apple button. */
  readonly VITE_APPLE_SIGN_IN?: string
}

/** The release, such as 0.2.0, the commit on staging, or 'dev'. Set in vite.config.ts. */
declare const __APP_VERSION__: string

interface ImportMeta {
  readonly env: ImportMetaEnv
}
