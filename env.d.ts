/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** What draws the seat view. Default: 2d. ?render= in the address wins. */
  readonly VITE_RENDERER?: '2d' | '3d' | 'auto'
}
