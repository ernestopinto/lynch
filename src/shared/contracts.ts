import type { StoryBoard, StoryProject } from './story.schemas'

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
  listProjects: () => Promise<StoryProject[]>
  createProject: (name: string) => Promise<StoryProject>
  renameProject: (projectId: string, name: string) => Promise<StoryProject>
  deleteProject: (projectId: string) => Promise<void>
  loadProjectBoard: (projectId: string) => Promise<StoryBoard>
  saveProjectBoard: (board: StoryBoard) => Promise<void>
  exportStory: (board: StoryBoard) => Promise<boolean>
  exportProject: (board: StoryBoard) => Promise<boolean>
  importProject: () => Promise<StoryProject | null>
  getLastOpenedProjectId: () => Promise<string | null>
  setLastOpenedProjectId: (projectId: string) => Promise<void>
  setWindowCloseGuard: (hasUnsavedChanges: boolean) => void
  onWindowCloseRequested: (callback: () => void) => () => void
  confirmWindowClose: () => void
}

export const IpcChannel = {
  getAppInfo: 'app:get-info',
  databaseHealthCheck: 'database:health-check',
  listProjects: 'projects:list',
  createProject: 'projects:create',
  renameProject: 'projects:rename',
  deleteProject: 'projects:delete',
  loadProjectBoard: 'story-board:load-project',
  saveProjectBoard: 'story-board:save-project',
  exportStory: 'story-board:export',
  exportProject: 'projects:export',
  importProject: 'projects:import',
  getLastOpenedProjectId: 'projects:get-last-opened',
  setLastOpenedProjectId: 'projects:set-last-opened',
  windowCloseGuardChanged: 'window:close-guard-changed',
  windowCloseRequested: 'window:close-requested',
  confirmWindowClose: 'window:confirm-close'
} as const
