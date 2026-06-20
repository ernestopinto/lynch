import { contextBridge, ipcRenderer } from 'electron'
import { IpcChannel, type StoryApi } from '../shared/contracts'
import type { StoryBoard } from '../shared/story.schemas'

const storyApi: StoryApi = {
  getAppInfo: () => ipcRenderer.invoke(IpcChannel.getAppInfo),
  databaseHealthCheck: () => ipcRenderer.invoke(IpcChannel.databaseHealthCheck),
  getStoryBoard: () => ipcRenderer.invoke(IpcChannel.getStoryBoard) as Promise<StoryBoard>,
  saveStoryBoard: async (board: StoryBoard): Promise<void> => {
    await ipcRenderer.invoke(IpcChannel.saveStoryBoard, board)
  }
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('storyApi', storyApi)
} else {
  throw new Error('Lynch requires Electron context isolation')
}
