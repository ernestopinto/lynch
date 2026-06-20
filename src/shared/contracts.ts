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
}

export const IpcChannel = {
  getAppInfo: 'app:get-info',
  databaseHealthCheck: 'database:health-check'
} as const
