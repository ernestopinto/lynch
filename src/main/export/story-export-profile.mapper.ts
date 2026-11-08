import { ExportPurpose, type StoryExportOptions } from '../../shared/story-export.models'

export interface StoryExportProfile {
  legacy: boolean
  font: string
  fontSize: number
  chainHeadingSize: number
  lineSpacing: number
  margin: number
  firstLineIndent: number
}

export function centimetersToTwips(value: number): number {
  return Math.round(value * 1440 / 2.54)
}

export function resolveExportProfile(options: StoryExportOptions): StoryExportProfile {
  const legacy = options.purpose === ExportPurpose.legacy
  return {
    legacy, font: legacy ? 'Courier New' : 'Times New Roman', fontSize: 24, chainHeadingSize: 28,
    lineSpacing: options.doubleSpacing ? 480 : 360,
    margin: centimetersToTwips(2.5), firstLineIndent: centimetersToTwips(1.25)
  }
}
