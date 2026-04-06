/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 예: https://api.example.com — 비었으면 프록시 `/api` */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
