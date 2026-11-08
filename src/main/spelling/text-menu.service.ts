import { Menu, type BrowserWindow, type ContextMenuParams, type MenuItemConstructorOptions } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { z } from 'zod'
import { TextMenuAction, type TextMenuContext, type TextMenuRequest, type TextMenuResult } from '../../shared/spelling.contracts'
import { IpcChannel } from '../../shared/contracts'

export class TextMenuService {
  private requestId = 0
  private nativeContext: ContextMenuParams | undefined

  public constructor(private readonly window: BrowserWindow, private readonly settingsPath: string) {
    window.webContents.on('context-menu', (_event, context) => {
      this.nativeContext = context.isEditable ? context : undefined
      this.requestId += 1
      if (!this.nativeContext) return
      window.webContents.send(IpcChannel.textMenuRequested, {
        requestId: this.requestId, x: context.x, y: context.y,
        keyboard: context.menuSourceType === 'keyboard'
      })
    })
    const session = window.webContents.session
    let languages = ['pt-PT']
    try {
      languages = z.array(z.string()).min(1).parse(JSON.parse(readFileSync(settingsPath, 'utf8')))
    } catch {
      // New installations start with European Portuguese, independently of the OS language.
    }
    const supported = languages.filter((language) => session.availableSpellCheckerLanguages.includes(language))
    if (supported.length) session.setSpellCheckerLanguages(supported)
  }

  public showNative(context: TextMenuContext): Promise<TextMenuResult> {
    const native = this.nativeContext
    if (!native || context.requestId !== this.requestId) return Promise.resolve(null)
    this.nativeContext = undefined
    // Use the same asynchronous checker as Chromium's red underline on Windows.
    const word = native.misspelledWord
    return this.show({
      ...context, word, misspelled: Boolean(word) && word === context.word,
      suggestions: native.dictionarySuggestions
    })
  }

  public show(request: TextMenuRequest): Promise<TextMenuResult> {
    return new Promise((resolve) => {
      let result: TextMenuResult = null
      const template: MenuItemConstructorOptions[] = []
      if (request.misspelled && request.word) {
        template.push(...request.suggestions.map((text): MenuItemConstructorOptions => ({
          label: text.replace(/&/g, '&&'), click: (): void => { result = { action: TextMenuAction.replace, text } }
        })))
        if (!request.suggestions.length) template.push({ label: 'No spelling suggestions', enabled: false })
        template.push({
          label: 'Add to dictionary',
          click: (): void => { this.window.webContents.session.addWordToSpellCheckerDictionary(request.word) }
        }, { type: 'separator' })
      }
      if (request.note) {
        template.push({
          label: request.note === 'edit' ? 'Edit note' : 'Add note',
          click: (): void => { result = { action: TextMenuAction.note } }
        }, { type: 'separator' })
      }
      template.push(
        { label: 'Undo', enabled: request.canUndo, click: (): void => { result = { action: TextMenuAction.undo } } },
        { label: 'Redo', enabled: request.canRedo, click: (): void => { result = { action: TextMenuAction.redo } } },
        { type: 'separator' },
        { role: 'cut', enabled: request.hasSelection }, { role: 'copy', enabled: request.hasSelection },
        { role: 'paste' }, { role: 'selectAll' }, { type: 'separator' },
        { label: 'Spelling languages', submenu: this.languageMenu() }
      )
      Menu.buildFromTemplate(template).popup({ window: this.window, callback: (): void => resolve(result) })
    })
  }

  private languageMenu(): MenuItemConstructorOptions[] {
    const session = this.window.webContents.session
    const selected = session.getSpellCheckerLanguages()
    const names = new Intl.DisplayNames(['en'], { type: 'language' })
    return session.availableSpellCheckerLanguages.map((language): MenuItemConstructorOptions => ({
      label: names.of(language) ?? language,
      type: 'checkbox', checked: selected.includes(language),
      enabled: selected.length !== 1 || !selected.includes(language),
      click: (): void => {
        const next = selected.includes(language) ? selected.filter((item) => item !== language) : [...selected, language]
        writeFileSync(this.settingsPath, JSON.stringify(next), 'utf8')
        session.setSpellCheckerLanguages(next)
      }
    })).sort((left, right) => (left.label ?? '').localeCompare(right.label ?? ''))
  }
}
