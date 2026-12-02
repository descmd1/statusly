/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend origin, e.g. https://statusly-api.onrender.com. Empty in local development. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
