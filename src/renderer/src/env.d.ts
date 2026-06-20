/// <reference types="vite/client" />

import type { StoryApi } from '../../shared/contracts'

declare global {
  interface Window {
    storyApi: StoryApi
  }
}

export {}
