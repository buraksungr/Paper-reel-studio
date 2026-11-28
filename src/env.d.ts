import type { StudioApi } from './preload'

declare global {
  interface Window {
    /** Electron preload köprüsü; tarayıcı önizlemesinde mock ile doldurulur. */
    studio: StudioApi
  }
}

export {}
