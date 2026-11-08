import { join } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import { DatabaseService } from './database/database.service'
import { StoryBoardRepository } from './database/story-board.repository'
import { StoryExportService } from './export/story-export.service'
import { parseExportOptions } from '../shared/story-export.mapper'
import { ProjectTransferService } from './export/project-transfer.service'
import { TextMenuService } from './spelling/text-menu.service'
import { textMenuRequestSchema } from '../shared/spelling.contracts'
import { IpcChannel, type AppInfo, type DatabaseHealth } from '../shared/contracts'
import {
  projectIdSchema,
  projectNameSchema,
  storyBoardSchema,
  type StoryBoard,
  type StoryProject
} from '../shared/story.schemas'

let databaseService: DatabaseService | undefined
let storyBoardRepository: StoryBoardRepository | undefined
let mainWindow: BrowserWindow | undefined
let rendererHasUnsavedChanges = false
let allowWindowClose = false

function createWindow(): void {
  const createdWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      spellcheck: true,
      nodeIntegration: false,
      sandbox: false
    }
  })
  mainWindow = createdWindow
  const textMenuService = new TextMenuService(createdWindow, join(app.getPath('userData'), 'spelling-languages.json'))
  ipcMain.removeHandler(IpcChannel.showTextMenu)
  ipcMain.handle(IpcChannel.showTextMenu, (event, payload: unknown) => {
    if (event.sender !== createdWindow.webContents || event.senderFrame !== createdWindow.webContents.mainFrame) {
      throw new Error('The story editor is unavailable.')
    }
    return textMenuService.showNative(textMenuRequestSchema.omit({ misspelled: true, suggestions: true }).parse(payload))
  })

  rendererHasUnsavedChanges = false
  allowWindowClose = false

  createdWindow.on('ready-to-show', () => createdWindow.show())
  createdWindow.on('close', (event) => {
    if (rendererHasUnsavedChanges && !allowWindowClose) {
      event.preventDefault()
      createdWindow.webContents.send(IpcChannel.windowCloseRequested)
    }
  })
  createdWindow.on('closed', () => {
    if (mainWindow === createdWindow) {
      mainWindow = undefined
    }
  })

  if (is.dev && process.env.ELECTRON_RENDERER_URL) {
    void createdWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void createdWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function registerIpcHandlers(): void {
  const projectTransferService = new ProjectTransferService(getStoryBoardRepository())
  ipcMain.handle(IpcChannel.exportProject, async (event, payload: unknown): Promise<boolean> => {
    if (!mainWindow || event.sender !== mainWindow.webContents) throw new Error('The story window is unavailable.')
    return projectTransferService.export(storyBoardSchema.parse(payload), mainWindow)
  })
  ipcMain.handle(IpcChannel.importProject, async (event): Promise<StoryProject | null> => {
    if (!mainWindow || event.sender !== mainWindow.webContents) throw new Error('The story window is unavailable.')
    return projectTransferService.import(mainWindow)
  })
  const storyExportService = new StoryExportService()
  ipcMain.handle(IpcChannel.exportStory, async (event, payload: unknown, options: unknown): Promise<boolean> => {
    if (!mainWindow || event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame) {
      throw new Error('The story window is unavailable.')
    }
    return storyExportService.export(storyBoardSchema.parse(payload), mainWindow, parseExportOptions(options))
  })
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

  ipcMain.handle(IpcChannel.listProjects, (): StoryProject[] => {
    return getStoryBoardRepository().listProjects()
  })

  ipcMain.handle(IpcChannel.createProject, (_, name: unknown): StoryProject => {
    return getStoryBoardRepository().createProject(projectNameSchema.parse(name))
  })

  ipcMain.handle(IpcChannel.renameProject, (_, projectId: unknown, name: unknown): StoryProject => {
    return getStoryBoardRepository().renameProject(
      projectIdSchema.parse(projectId),
      projectNameSchema.parse(name)
    )
  })

  ipcMain.handle(IpcChannel.deleteProject, (_, projectId: unknown): void => {
    getStoryBoardRepository().deleteProject(projectIdSchema.parse(projectId))
  })

  ipcMain.handle(IpcChannel.loadProjectBoard, (_, projectId: unknown): StoryBoard => {
    return getStoryBoardRepository().loadProjectBoard(projectIdSchema.parse(projectId))
  })

  ipcMain.handle(IpcChannel.saveProjectBoard, (_, payload: unknown): void => {
    getStoryBoardRepository().saveProjectBoard(storyBoardSchema.parse(payload))
  })

  ipcMain.handle(IpcChannel.getLastOpenedProjectId, (): string | null => {
    return getStoryBoardRepository().getLastOpenedProjectId()
  })

  ipcMain.handle(IpcChannel.setLastOpenedProjectId, (_, projectId: unknown): void => {
    getStoryBoardRepository().setLastOpenedProjectId(projectIdSchema.parse(projectId))
  })

  ipcMain.on(IpcChannel.windowCloseGuardChanged, (event, hasUnsavedChanges: unknown): void => {
    if (event.sender === mainWindow?.webContents && typeof hasUnsavedChanges === 'boolean') {
      rendererHasUnsavedChanges = hasUnsavedChanges
    }
  })

  ipcMain.on(IpcChannel.confirmWindowClose, (event): void => {
    if (event.sender === mainWindow?.webContents) {
      allowWindowClose = true
      mainWindow.close()
    }
  })
}

function getStoryBoardRepository(): StoryBoardRepository {
  if (!storyBoardRepository) {
    throw new Error('Story board repository is not initialized')
  }
  return storyBoardRepository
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

app.on('will-quit', () => {
  databaseService?.close()
  storyBoardRepository = undefined
  databaseService = undefined
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
