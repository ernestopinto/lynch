import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAppStore } from './app.store'

describe('useAppStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    window.storyApi = {
    onTextMenuRequested: vi.fn(() => vi.fn()),
    showTextMenu: vi.fn().mockResolvedValue(null),
      exportProject: vi.fn().mockResolvedValue(true), importProject: vi.fn().mockResolvedValue(null), exportStory: vi.fn().mockResolvedValue(true),
      getAppInfo: vi.fn().mockResolvedValue({
        name: 'Lynch',
        version: '0.1.0',
        electronVersion: 'test'
      }),
      databaseHealthCheck: vi.fn().mockResolvedValue({
        ok: true,
        message: 'SQLite: OK'
      }),
      listProjects: vi.fn(),
      createProject: vi.fn(),
      renameProject: vi.fn(),
      deleteProject: vi.fn(),
      loadProjectBoard: vi.fn(),
      saveProjectBoard: vi.fn(),
      getLastOpenedProjectId: vi.fn(),
      setLastOpenedProjectId: vi.fn(),
      setWindowCloseGuard: vi.fn(),
      onWindowCloseRequested: vi.fn().mockReturnValue(() => undefined),
      confirmWindowClose: vi.fn()
    }
  })

  it('loads application and database status through the preload contract', async () => {
    const store = useAppStore()

    await store.initialize()

    expect(store.appName).toBe('Lynch')
    expect(store.versionLabel).toBe('v0.1.0')
    expect(store.databaseHealth).toEqual({ ok: true, message: 'SQLite: OK' })
  })
})
