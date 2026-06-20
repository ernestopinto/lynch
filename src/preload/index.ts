import { contextBridge, ipcRenderer } from 'electron'
import { IpcChannel, type StoryApi } from '../shared/contracts'

const storyApi: StoryApi = {
  getAppInfo: () => ipcRenderer.invoke(IpcChannel.getAppInfo),
  databaseHealthCheck: () => ipcRenderer.invoke(IpcChannel.databaseHealthCheck)
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('storyApi', storyApi)
} else {
  throw new Error('Lynch requires Electron context isolation')
}
