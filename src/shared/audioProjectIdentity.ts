import type { TemplateId, VoiceLock } from './types'

export type ContentSlotIds = Record<TemplateId, string>

export function createContentSlotId(template: TemplateId, random = Math.random, now = Date.now): string {
  return `slot-${template}-${now().toString(36)}-${random().toString(36).slice(2, 8)}`
}

/** Fresh workspace slot IDs. This app has no saved-project/open-project data model. */
export function createContentSlotIds(
  templates: TemplateId[],
  createId: (template: TemplateId) => string = (template) => createContentSlotId(template)
): ContentSlotIds {
  const ids = {} as ContentSlotIds
  for (const template of templates) ids[template] = createId(template)
  return ids
}

export function rotateContentSlot(
  template: TemplateId,
  ids: ContentSlotIds,
  locks: Record<string, VoiceLock>,
  nextId = createContentSlotId(template)
): { ids: ContentSlotIds; locks: Record<string, VoiceLock> } {
  const nextIds = { ...ids, [template]: nextId }
  const nextLocks = { ...locks }
  delete nextLocks[ids[template]]
  return { ids: nextIds, locks: nextLocks }
}
