// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { ExportMode } from '../../shared/story-export.models'
import { buildStoryExportFilename } from './story-export-filename.helper'

describe('DOCX export filename', () => {
  it.each(Object.values(ExportMode))('uses padded local date/time and safe title text for %s', (mode) => {
    expect(buildStoryExportFilename({ mode, title: 'João: story? . ' }, new Date(2026, 0, 2, 3, 4, 5)))
      .toBe(`João_ story_${mode === ExportMode.titles ? '-titles' : ''}-2026-01-02_03-04-05.docx`)
  })

  it('uses the fallback for a title consisting of trailing dots/spaces', () => {
    expect(buildStoryExportFilename({ mode: ExportMode.full, title: ' ... ' }, new Date(2026, 11, 31, 23, 59, 59)))
      .toBe('Story-2026-12-31_23-59-59.docx')
  })
})
