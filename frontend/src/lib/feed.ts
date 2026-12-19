import type { DigestPublic, ThemePublic } from "@/lib/types"

export type FeedItem =
  | { kind: "theme"; key: string; date: string; theme: ThemePublic }
  | { kind: "weekly-summary"; key: string; date: string; digest: DigestPublic }

/** A week whose first month has no card belongs to the month it ends in. */
export function collapsedMonthOf(
  { period_start, period_end }: DigestPublic,
  collapsedMonths: Set<string>,
): string | undefined {
  return [period_start, period_end]
    .map((day) => day.slice(0, 7))
    .find((month) => collapsedMonths.has(month))
}

/**
 * Merge themes and weekly digests into a single feed, newest first.
 *
 * A digest is placed by the day its week starts, so it always follows the
 * themes it summarizes. Themes must arrive newest first, as the API sends them.
 *
 * Weekly digests that belong to one of `collapsedMonths` (YYYY-MM) are left
 * out, because that month shows them when it is opened.
 */
export function buildFeed(
  themes: ThemePublic[],
  digests: DigestPublic[],
  collapsedMonths: Set<string> = new Set(),
): FeedItem[] {
  const themeItems = themes.map(
    (theme): FeedItem => ({
      kind: "theme",
      key: `theme-${theme.id}`,
      date: theme.created_at.slice(0, 10),
      theme,
    }),
  )
  const digestItems = digests
    .filter(
      (d) =>
        d.digest_type === "weekly" &&
        !collapsedMonthOf(d, collapsedMonths),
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
