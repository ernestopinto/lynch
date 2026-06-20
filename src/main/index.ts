import { join } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import { DatabaseService } from './database/database.service'
import { StoryBoardRepository } from './database/story-board.repository'
import { IpcChannel, type AppInfo, type DatabaseHealth } from '../shared/contracts'
import { storyBoardSchema, type StoryBoard } from '../shared/story.schemas'

let databaseService: DatabaseService | undefined
let storyBoardRepository: StoryBoardRepository | undefined

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => mainWindow.show())

  if (is.dev && process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle(IpcChannel.getAppInfo, (): AppInfo => ({
    name: app.getName(),
    version: app.getVersion(),
    electronVersion: process.versions.electron
  }))

  ipcMain.handle(IpcChannel.databaseHealthCheck, (): DatabaseHealth => {
    return databaseService?.healthCheck() ?? {
      ok: false,
      message: 'SQLite service is not initialized'
    }
  })

  ipcMain.handle(IpcChannel.getStoryBoard, (): StoryBoard => {
    return storyBoardRepository?.getBoard() ?? { chains: [], events: [], connectors: [] }
  })

  ipcMain.handle(IpcChannel.saveStoryBoard, (_, payload: unknown): void => {
    if (!storyBoardRepository) {
      throw new Error('Story board repository is not initialized')
    }
    storyBoardRepository.saveBoard(storyBoardSchema.parse(payload))
  })
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('pt.ernestopinto.lynch')
  databaseService = new DatabaseService(join(app.getPath('userData'), 'lynch.sqlite'))
  storyBoardRepository = new StoryBoardRepository(databaseService.getConnection())
  registerIpcHandlers()

  app.on('browser-window-created', (_, window) => optimizer.watchWindowShortcuts(window))

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
}).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown startup error'
  dialog.showErrorBox('Lynch could not start', message)
  app.quit()
})

app.on('before-quit', () => {
  databaseService?.close()
  storyBoardRepository = undefined
  databaseService = undefined
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
