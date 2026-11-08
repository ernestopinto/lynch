import { describe, expect, it } from 'vitest'
import { changeExportPurpose, createExportOptions, parseExportOptions, toExportOptionsDto } from './story-export.mapper'
import { ExportMode, ExportPurpose } from './story-export.models'

describe('story export options', () => {
  it.each(Object.values(ExportPurpose))('defaults outline numbering off and preserves the selection for %s', (purpose) => {
    const options = createExportOptions(ExportMode.titles, 'Story', purpose)
    expect(options.numberOutline).toBe(false)
    const changed = changeExportPurpose({ ...options, numberOutline: true }, purpose)
    expect(parseExportOptions(toExportOptionsDto({ ...changed, author: 'Author' })).numberOutline).toBe(true)
    expect(changed.numberPages).toBe(false)
  })

  it('accepts a numbered publisher outline with a named title page at both boundaries', () => {
    const options = {
      ...createExportOptions(ExportMode.titles, 'Suor', ExportPurpose.publisher),
      author: 'Ernesto Pinto',
      titlePage: true,
      anonymous: false,
      numberPages: true,
      chapterBreaks: false
    }
    expect(parseExportOptions(toExportOptionsDto(options))).toEqual(options)
  })

  it.each(Object.values(ExportPurpose))('leaves numbering opt-in for %s and retains it when changing purpose', (purpose) => {
    const options = createExportOptions(ExportMode.full, 'Story', purpose)
    expect(options.numberPages).toBe(false)
    const changed = changeExportPurpose({ ...options, title: 'My title', author: 'Pen name', numberPages: true }, ExportPurpose.editing)
    expect(changed).toMatchObject({ title: 'My title', author: 'Pen name', numberPages: true })
    expect(changed.includeNotes).toBe(false)
  })

  it('clears identity at both boundaries for anonymous exports without changing the draft', () => {
    const options = { ...createExportOptions(ExportMode.full, 'Story'), anonymous: true, author: 'Private name' }
    expect(toExportOptionsDto(options).author).toBe('')
    expect(parseExportOptions(options).author).toBe('')
    expect(options.author).toBe('Private name')
  })

  it('validates author only for a non-anonymous publisher title page', () => {
    const options = createExportOptions(ExportMode.full, 'Story')
    expect(() => parseExportOptions(options)).toThrow('author')
    expect(parseExportOptions({ ...options, titlePage: false }).titlePage).toBe(false)
    expect(parseExportOptions({ ...options, author: ' Pen name ' }).author).toBe('Pen name')
  })

  it.each([
    { purpose: 'screenplay' }, { numberPages: 'yes' }, { numberOutline: 'yes' }, { numberOutline: undefined }, { title: ' ' }, { extra: true },
    { doubleSpacing: true }, { mode: ExportMode.titles, includeNotes: true },
    { mode: ExportMode.titles, sceneBreaks: true }, { mode: ExportMode.titles, includeEventTitles: true },
    { purpose: ExportPurpose.legacy, titlePage: true }
  ])('rejects invalid or incompatible IPC options: %j', (changes) => {
    expect(() => parseExportOptions({ ...createExportOptions(ExportMode.full, 'Story'), author: 'Author', ...changes })).toThrow()
  })
})
