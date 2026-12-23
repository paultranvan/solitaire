/// <reference types="vite/client" />

// The root package.json's version, inlined by `define` in vite.config.ts.
declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  // Base URL of the leaderboard worker. Unset = leaderboard feature off.
  readonly VITE_LEADERBOARD_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
