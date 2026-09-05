import { contextBridge, ipcRenderer } from 'electron'
import { IpcChannel, type StoryApi } from '../shared/contracts'
import type { StoryBoard, StoryProject } from '../shared/story.schemas'

const storyApi: StoryApi = {
  getAppInfo: () => ipcRenderer.invoke(IpcChannel.getAppInfo),
  databaseHealthCheck: () => ipcRenderer.invoke(IpcChannel.databaseHealthCheck),
  listProjects: () => ipcRenderer.invoke(IpcChannel.listProjects) as Promise<StoryProject[]>,
  createProject: (name: string) => ipcRenderer.invoke(IpcChannel.createProject, name) as Promise<StoryProject>,
  renameProject: (projectId: string, name: string) =>
    ipcRenderer.invoke(IpcChannel.renameProject, projectId, name) as Promise<StoryProject>,
  deleteProject: async (projectId: string): Promise<void> => {
    await ipcRenderer.invoke(IpcChannel.deleteProject, projectId)
  },
  loadProjectBoard: (projectId: string) =>
    ipcRenderer.invoke(IpcChannel.loadProjectBoard, projectId) as Promise<StoryBoard>,
  saveProjectBoard: async (board: StoryBoard): Promise<void> => {
    await ipcRenderer.invoke(IpcChannel.saveProjectBoard, board)
  },
  getLastOpenedProjectId: () =>
    ipcRenderer.invoke(IpcChannel.getLastOpenedProjectId) as Promise<string | null>,
  exportStory: (board: StoryBoard): Promise<boolean> =>
    ipcRenderer.invoke(IpcChannel.exportStory, board) as Promise<boolean>,
  setLastOpenedProjectId: async (projectId: string): Promise<void> => {
    await ipcRenderer.invoke(IpcChannel.setLastOpenedProjectId, projectId)
  },
  setWindowCloseGuard: (hasUnsavedChanges: boolean): void => {
    ipcRenderer.send(IpcChannel.windowCloseGuardChanged, hasUnsavedChanges)
  },
  onWindowCloseRequested: (callback: () => void): (() => void) => {
    const listener = (): void => callback()
    ipcRenderer.on(IpcChannel.windowCloseRequested, listener)
    return () => ipcRenderer.removeListener(IpcChannel.windowCloseRequested, listener)
  },
  confirmWindowClose: (): void => {
    ipcRenderer.send(IpcChannel.confirmWindowClose)
  }
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('storyApi', storyApi)
} else {
  throw new Error('Lynch requires Electron context isolation')
}
