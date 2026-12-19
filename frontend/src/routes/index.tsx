import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { X } from "lucide-react"
import { FeedItems } from "@/components/feed-items"
import { ReaderLayout } from "@/components/reader-layout"
import { StreamSkeleton } from "@/components/stream-skeleton"
import { SubscribeWidget } from "@/components/subscribe-widget"
import { CollapsedMonthCard } from "@/components/collapsed-month-card"
import { EmptyResults } from "@/components/empty-results"
import { LoadError } from "@/components/load-error"
import { fetchDigests, fetchMonths, fetchThemes } from "@/lib/api"
import { buildFeed, collapsedMonthOf } from "@/lib/feed"
import type { MonthSummary, StreamSearch } from "@/lib/types"

const EXPANDED_WINDOW_DAYS = 31

export const Route = createFileRoute("/")({
  component: ReaderStream,
  validateSearch: (search: Record<string, unknown>): StreamSearch => ({
    tag: typeof search.tag === "string" ? search.tag : undefined,
    q: typeof search.q === "string" ? search.q : undefined,
    open: typeof search.open === "string" ? search.open : undefined,
  }),
})

function rollingCutoffDate(): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() - EXPANDED_WINDOW_DAYS)
  return d.toISOString().slice(0, 10)
}

/**
 * The earliest date whose themes belong in the expanded feed.
 *
 * If any months are collapsed, the expanded region starts on day 1 of the
 * month immediately after the newest collapsed month. This keeps months
 * that straddle the 31-day window fully visible (e.g. themes from earlier
 * in March when today is late April).
 */
function expandedSinceDate(months: MonthSummary[]): string {
  if (months.length === 0) return rollingCutoffDate()
  // months is sorted newest-first from the API. JS Date handles Dec→Jan.
  const newest = months[0]
  return new Date(Date.UTC(newest.year, newest.month, 1))
    .toISOString()
    .slice(0, 10)
}

function ReaderStream() {
  const { tag, q, open } = Route.useSearch()
  const navigate = useNavigate()
  const isFiltered = Boolean(tag || q)

  const monthsQuery = useQuery({
    queryKey: ["months"],
    queryFn: () => fetchMonths(),
    enabled: !isFiltered,
  })
  const months = monthsQuery.data

  // `since` depends on the months response: expanded feed starts on the
  // first day after the newest collapsed month. Wait for months before
  // firing the themes query (unless we're in a filtered view, which
  // ignores the window entirely).
  const since = months === undefined ? undefined : expandedSinceDate(months)

  const themesQuery = useQuery({
    queryKey: isFiltered
      ? ["themes", { visibility: "published", tag, q }]
      : ["themes", { visibility: "published", since }],
    queryFn: () =>
      fetchThemes(
        isFiltered
          ? { visibility: "published", tag, q }
          : { visibility: "published", since },
      ),
    enabled: isFiltered || since !== undefined,
  })
  const themes = themesQuery.data
  const failedQuery = [monthsQuery, themesQuery].find((q) => q.isError && !q.data)

  const { data: digests } = useQuery({
    queryKey: ["digests"],
    queryFn: () => fetchDigests(),
    enabled: !isFiltered,
  })

  const openKeys = new Set(open?.split(",").filter(Boolean) ?? [])
  const collapsedMonthKeys = new Set(
    (months ?? []).map((m) => monthKey(m)),
  )
  const feed = themes ? buildFeed(themes, digests ?? [], collapsedMonthKeys) : []

  const toggleMonth = (key: string) => {
    const next = new Set(openKeys)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    navigate({
      to: "/",
      search: (prev) => ({
        ...prev,
        open: next.size === 0 ? undefined : Array.from(next).join(","),
      }),
      replace: true,
      resetScroll: false,
    })
  }

  return (
    <ReaderLayout activeTag={tag}>
      <div className="space-y-14 md:space-y-22">
        {isFiltered && <ActiveFilters tag={tag} q={q} />}

        {!themes && !failedQuery && <StreamSkeleton />}

        {failedQuery && (
          <LoadError
            message="Couldn't load the breadcrumbs."
            onRetry={failedQuery.refetch}
          />
        )}

        {themes && themes.length === 0 && !isFiltered && (!months || months.length === 0) && (
          <div className="py-12 text-center space-y-2">
            <p className="text-muted-foreground italic">
              The trail is quiet. No breadcrumbs have been dropped here yet.
            </p>
          </div>
        )}

        {themes && themes.length === 0 && isFiltered && <EmptyResults />}

        <FeedItems items={feed} />

        {!isFiltered && months && months.length > 0 && (
          <div className="border-b">
            {months.map((m) => {
              const key = monthKey(m)
              return (
                <CollapsedMonthCard
                  key={key}
                  month={m}
                  digests={(digests ?? []).filter(
                    (d) => collapsedMonthOf(d, collapsedMonthKeys) === key,
                  )}
                  isOpen={openKeys.has(key)}
                  onToggle={() => toggleMonth(key)}
                />
              )
            })}
          </div>
        )}

        {themes && !isFiltered && <SubscribeWidget />}
      </div>
    </ReaderLayout>
  )
}

function monthKey(m: MonthSummary): string {
  return `${m.year}-${String(m.month).padStart(2, "0")}`
}

const FILTER_CHIP =
  "inline-flex min-h-11 items-center gap-2 rounded-md bg-secondary px-3 no-underline hover:text-foreground md:min-h-7 md:px-2"

function ActiveFilters({ tag, q }: { tag?: string; q?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <span>Showing:</span>
      {tag && (
        <Link
          to="/"
          search={(prev: StreamSearch) => ({ q: prev.q })}
          activeOptions={{ exact: true }}
          aria-label={`Remove tag filter: ${tag}`}
          className={FILTER_CHIP}
        >
          tag: {tag}
          <X className="size-3" />
        </Link>
      )}
      {q && (
        <Link
          to="/"
          search={(prev: StreamSearch) => ({ tag: prev.tag })}
          activeOptions={{ exact: true }}
          aria-label={`Remove search: ${q}`}
          className={FILTER_CHIP}
        >
          search: &ldquo;{q}&rdquo;
          <X className="size-3" />
        </Link>
      )}
    </div>
  )
}
