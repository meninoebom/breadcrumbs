import type { DigestPublic, ThemePublic } from "@/lib/types"
import { dateKey } from "@/lib/utils"

export type FeedItem =
  | { kind: "theme"; key: string; date: string; theme: ThemePublic }
  | { kind: "weekly-summary"; key: string; date: string; digest: DigestPublic }

/**
 * Merge themes and weekly digests into a single feed, newest first.
 *
 * A digest is placed by the day its week starts, so it always follows the
 * themes it summarizes. Themes must arrive newest first, as the API sends them.
 *
 * `excludeWeeklyInMonths` suppresses weekly digests that start in a listed
 * YYYY-MM: the home feed uses it for collapsed months, which show their own
 * weekly digests when opened.
 */
export function buildFeed(
  themes: ThemePublic[],
  digests: DigestPublic[],
  excludeWeeklyInMonths?: Set<string>,
): FeedItem[] {
  const themeItems = themes.map(
    (theme): FeedItem => ({
      kind: "theme",
      key: `theme-${theme.id}`,
      date: dateKey(theme.created_at),
      theme,
    }),
  )
  const digestItems = digests
    .filter(
      (d) =>
        d.digest_type === "weekly" &&
        !excludeWeeklyInMonths?.has(d.period_start.slice(0, 7)),
    )
    .map(
      (digest): FeedItem => ({
        kind: "weekly-summary",
        key: `summary-${digest.id}`,
        date: digest.period_start,
        digest,
      }),
    )
  return [...themeItems, ...digestItems].sort((a, b) => b.date.localeCompare(a.date))
}
