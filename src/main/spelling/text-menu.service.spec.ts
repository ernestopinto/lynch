import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { TextMenuService } from './text-menu.service'
import type { TextMenuRequest } from '../../shared/spelling.contracts'

vi.mock('electron', () => ({ Menu: { buildFromTemplate: vi.fn() } }))
vi.mock('node:fs', () => {
  const methods = { readFileSync: vi.fn(), writeFileSync: vi.fn() }
  return { ...methods, default: methods }
})

const session = {
  availableSpellCheckerLanguages: ['en-US', 'pt-PT'],
  setSpellCheckerLanguages: vi.fn(), getSpellCheckerLanguages: vi.fn(() => ['pt-PT']),
  addWordToSpellCheckerDictionary: vi.fn()
}
const webContents = { session, on: vi.fn(), send: vi.fn() }
const window = { webContents } as unknown as BrowserWindow
const request: TextMenuRequest = {
  requestId: 1,
  word: 'teh', misspelled: true, suggestions: ['the'], note: 'add',
  hasSelection: false, canUndo: true, canRedo: false
}
let template: MenuItemConstructorOptions[]
let close: () => void

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(readFileSync).mockImplementation(() => { throw new Error('Missing settings') })
  vi.mocked(Menu.buildFromTemplate).mockImplementation((items) => {
    template = items as MenuItemConstructorOptions[]
    return { popup: (options: Electron.PopupOptions): void => { close = options.callback ?? (() => {}) } } as Electron.Menu
  })
})

function click(item: MenuItemConstructorOptions | undefined): void {
  item?.click?.({} as Electron.MenuItem, window, {} as Electron.KeyboardEvent)
}

describe('native spelling menu', () => {
  it('uses native right-click suggestions and consumes each request once', async () => {
    const service = new TextMenuService(window, 'settings.json')
    const listener = webContents.on.mock.calls[0]?.[1] as (event: object, context: Partial<Electron.ContextMenuParams>) => void
    listener({}, { isEditable: true, x: 50, y: 80, menuSourceType: 'mouse', misspelledWord: 'teh', dictionarySuggestions: ['the'] })
    expect(webContents.send).toHaveBeenCalledWith('editor:text-menu-requested', { requestId: 1, x: 50, y: 80, keyboard: false })
    const result = service.showNative({ ...request, suggestions: [], misspelled: false } as TextMenuRequest)
    click(template.find((item) => item.label === 'the'))
    close()
    expect(await result).toEqual({ action: 'replace', text: 'the' })
    expect(await service.showNative(request)).toBeNull()
  })
  it('returns a suggestion and retains the note and editing commands', async () => {
    const service = new TextMenuService(window, 'settings.json')
    const result = service.show(request)
    expect(session.setSpellCheckerLanguages).toHaveBeenCalledWith(['pt-PT'])
    expect(template.map((item) => item.label)).toContain('Add note')
    expect(template.find((item) => item.role === 'copy')?.enabled).toBe(false)
    click(template.find((item) => item.label === 'the'))
    close()
    expect(await result).toEqual({ action: 'replace', text: 'the' })
  })

  it('allows dictionary additions when no suggestions exist', async () => {
    const service = new TextMenuService(window, 'settings.json')
    const result = service.show({ ...request, suggestions: [], word: 'Nekas' })
    expect(template[0]).toMatchObject({ label: 'No spelling suggestions', enabled: false })
    click(template.find((item) => item.label === 'Add to dictionary'))
    close()
    expect(session.addWordToSpellCheckerDictionary).toHaveBeenCalledWith('Nekas')
    expect(await result).toBeNull()
  })

  it('restores saved languages and persists language changes', async () => {
    vi.mocked(readFileSync).mockReturnValue('["pt-PT","en-US"]')
    const service = new TextMenuService(window, 'settings.json')
    expect(session.setSpellCheckerLanguages).toHaveBeenCalledWith(['pt-PT', 'en-US'])
    const result = service.show({ ...request, misspelled: false })
    expect(template.some((item) => item.label === 'Add to dictionary')).toBe(false)
    const languages = template.find((item) => item.label === 'Spelling languages')?.submenu as MenuItemConstructorOptions[]
    expect(languages.find((item) => item.checked)?.enabled).toBe(false)
    click(languages.find((item) => !item.checked))
    expect(writeFileSync).toHaveBeenCalledWith('settings.json', '["pt-PT","en-US"]', 'utf8')
    close()
    await result
  })
})
