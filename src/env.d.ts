/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the PLAN API when it lives on another domain, e.g. https://plan-travel.onrender.com */
  readonly VITE_API_URL?: string
  /** "true" builds a static demo without a server (GitHub Pages): bundled data, demo booking form. */
  readonly VITE_STATIC_DEMO?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
