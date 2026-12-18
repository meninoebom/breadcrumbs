import type { ThemePublic } from "./types"

export const THEME_VIEWS = ["drafts", "no-image", "untagged", "all"] as const
export type ThemeView = (typeof THEME_VIEWS)[number]

const inView: Record<ThemeView, (theme: ThemePublic) => boolean> = {
  drafts: (theme) => theme.visibility === "draft",
  "no-image": (theme) => !theme.image_url,
  untagged: (theme) => theme.tags.length === 0,
  all: () => true,
}

export function themesInView(
  themes: ThemePublic[],
  view: ThemeView,
): ThemePublic[] {
  return themes.filter(inView[view])
}

export interface DraftQueue {
  /** 1-based place in the queue, or null when the theme is not a draft. */
  position: number | null
  total: number
  previousId: number | null
  nextId: number | null
}

/**
 * Where a theme sits among the drafts, newest first. A theme that was just
 * published has left the queue, so its neighbors are found by date. "Next"
 * wraps to the newest draft so skipped drafts come around again.
 */
export function draftQueue(
  themes: ThemePublic[],
  current: ThemePublic,
): DraftQueue {
  const drafts = themesInView(themes, "drafts")
  const others = drafts.filter((theme) => theme.id !== current.id)
  const older = others.filter((theme) => theme.created_at < current.created_at)
  const newer = others.filter((theme) => theme.created_at >= current.created_at)
  const index = drafts.findIndex((theme) => theme.id === current.id)

  return {
    position: index === -1 ? null : index + 1,
    total: drafts.length,
    previousId: (newer.at(-1) ?? older.at(-1))?.id ?? null,
    nextId: (older[0] ?? newer[0])?.id ?? null,
  }
}

export function themeExcerpt(theme: ThemePublic): string {
  return theme.body_md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^[#>\s]+/gm, "")
    .replace(/(\*\*|__|\*|`)(.+?)\1/g, "$2")
    .replace(/\s+/g, " ")
    .trim()
}
