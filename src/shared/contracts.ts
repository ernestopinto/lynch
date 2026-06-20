export interface AppInfo {
  name: string
  version: string
  electronVersion: string
}

export interface DatabaseHealth {
  ok: boolean
  message: string
}

export interface StoryApi {
  getAppInfo: () => Promise<AppInfo>
  databaseHealthCheck: () => Promise<DatabaseHealth>
  getStoryBoard: () => Promise<StoryBoard>
  saveStoryBoard: (board: StoryBoard) => Promise<void>
}

export const IpcChannel = {
  getAppInfo: 'app:get-info',
  databaseHealthCheck: 'database:health-check',
  getStoryBoard: 'story-board:get',
  saveStoryBoard: 'story-board:save'
} as const
import type { StoryBoard } from './story.schemas'
