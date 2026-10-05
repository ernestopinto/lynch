import { z } from 'zod'

export const TextMenuAction = {
  replace: 'replace', note: 'note', undo: 'undo', redo: 'redo'
} as const

export const textMenuRequestSchema = z.object({
  requestId: z.number().int().positive(),
  word: z.string().max(256),
  misspelled: z.boolean(),
  suggestions: z.array(z.string().max(256)).max(20),
  note: z.enum(['add', 'edit']).nullable(),
  hasSelection: z.boolean(),
  canUndo: z.boolean(),
  canRedo: z.boolean()
})

export type TextMenuRequest = z.infer<typeof textMenuRequestSchema>
export type TextMenuContext = Omit<TextMenuRequest, 'misspelled' | 'suggestions'>
export type TextMenuResult = { action: typeof TextMenuAction.replace; text: string } |
  { action: typeof TextMenuAction.note | typeof TextMenuAction.undo | typeof TextMenuAction.redo } | null

export interface NativeTextMenuContext {
  requestId: number
  x: number
  y: number
  keyboard: boolean
}
