import type { TagWithCount } from "./types"

export const SUBJECT_COUNT = 8

export type TagSort = "custom" | "alpha" | "usage"

/** A tag pinned only because it is active has no slot of its own to drag to or from. */
export function isSubject(tags: TagWithCount[], tag: TagWithCount): boolean {
  return tags.indexOf(tag) < SUBJECT_COUNT
}

/** The short list: the first tags in the writer's own order, with the active tag always present. */
export function subjectTags(
  tags: TagWithCount[],
  activeTag?: string,
): TagWithCount[] {
  const subjects = tags.slice(0, SUBJECT_COUNT)
  const active = tags.find((t) => t.name === activeTag)
  return active && !subjects.includes(active) ? [active, ...subjects] : subjects
}

export function matchingTags(
  tags: TagWithCount[],
  text: string,
): TagWithCount[] {
  const needle = text.trim().toLowerCase().replace(/\s+/g, "-")
  return tags.filter((t) => t.name.toLowerCase().includes(needle))
}

export function sortTags(tags: TagWithCount[], sort: TagSort): TagWithCount[] {
  switch (sort) {
    case "custom":
      return tags
    case "alpha":
      return [...tags].sort((a, b) => a.name.localeCompare(b.name))
    case "usage":
      return [...tags].sort(
        (a, b) => b.theme_count - a.theme_count || a.name.localeCompare(b.name),
      )
  }
}
