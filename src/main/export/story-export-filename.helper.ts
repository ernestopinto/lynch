import { ExportMode, type StoryExportOptions } from '../../shared/story-export.models'

export function buildStoryExportFilename(options: Pick<StoryExportOptions, 'title' | 'mode'>, date: Date): string {
  const name = options.title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '') || 'Story'
  const pad = (value: number): string => String(value).padStart(2, '0')
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  const time = `${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`
  return `${name}${options.mode === ExportMode.titles ? '-titles' : ''}-${day}_${time}.docx`
}
