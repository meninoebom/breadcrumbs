import { useQuery } from "@tanstack/react-query"
import { ChevronDown } from "lucide-react"
import { AiSummary } from "@/components/ai-summary"
import { FeedItems } from "@/components/feed-items"
import { LoadError } from "@/components/load-error"
import { fetchThemes } from "@/lib/api"
import { buildFeed } from "@/lib/feed"
import type { DigestPublic, MonthSummary } from "@/lib/types"
import { cn } from "@/lib/utils"

interface Props {
  month: MonthSummary
  digests: DigestPublic[]
  isOpen: boolean
  onToggle: () => void
}

function formatMonthHeading(year: number, month: number): string {
  // Local-time constructor — matches the formatter's local timezone so we
  // don't get "January 2026" displayed for a February card in UTC-offset zones.
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1))
}

function monthParam(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`
}

export function CollapsedMonthCard({ month, digests, isOpen, onToggle }: Props) {
  const param = monthParam(month.year, month.month)
  const heading = formatMonthHeading(month.year, month.month)

  const { data: themes, isLoading, error, refetch } = useQuery({
    queryKey: ["themes", { month: param, visibility: "published" }],
    queryFn: () => fetchThemes({ visibility: "published", month: param }),
    enabled: isOpen,
  })

  const weeklyDigests = digests.filter(
    (d) => d.digest_type === "weekly" && d.period_start.startsWith(param),
  )

  const entries = themes ? buildFeed(themes, weeklyDigests) : []
  const themeWord = month.theme_count === 1 ? "theme" : "themes"

  return (
    <section id={`month-${param}`} className="border-t">
      <h2>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          className="group flex w-full cursor-pointer items-baseline justify-between gap-4 py-3.5 text-left md:py-4"
        >
          <span className="font-reading text-[1.375rem] font-semibold leading-tight underline-offset-4 group-hover:underline md:text-[1.625rem]">
            {heading}
          </span>
          <span className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
            {month.theme_count} {themeWord}
            <ChevronDown
              className={cn("size-4 transition-transform", !isOpen && "-rotate-90")}
            />
          </span>
        </button>
      </h2>

      {isOpen && (
        <div className="space-y-14 pt-8 pb-14 md:space-y-22 md:pb-22">
          {isLoading && (
            <p className="text-sm text-muted-foreground italic">Loading…</p>
          )}

          {error && !themes && (
            <LoadError
              message={`Couldn't load ${heading}.`}
              onRetry={refetch}
            />
          )}

          <FeedItems items={entries} />

          {themes && month.monthly_digest && (
            <AiSummary digest={month.monthly_digest} />
          )}
        </div>
      )}
    </section>
  )
}
