/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** When "true", video decode errors include the full source path. */
  readonly VITE_CLIPCRAFT_SHOW_DECODE_PATH?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}