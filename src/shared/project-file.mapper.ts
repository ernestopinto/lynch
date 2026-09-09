import { z } from 'zod'
import { storyBoardSchema, type StoryBoard } from './story.schemas'

const projectFileSchema = z.object({
  format: z.literal('lynch-project'),
  version: z.literal(1),
  board: storyBoardSchema
})

export function serializeProjectFile(board: StoryBoard): string {
  return JSON.stringify(projectFileSchema.parse({ format: 'lynch-project', version: 1, board }), null, 2)
}

export function parseProjectFile(contents: string): StoryBoard {
  try {
    return projectFileSchema.parse(JSON.parse(contents.replace(/^\uFEFF/, ''))).board
  } catch {
    throw new Error('Invalid or unsupported Lynch project file. Use a valid .lynch file exported by a compatible Lynch version.')
  }
}
