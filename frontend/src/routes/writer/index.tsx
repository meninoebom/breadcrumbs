import { useEffect, useRef } from "react"
import { createFileRoute, Link } from "@tanstack/react-router"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { ThemeRow } from "@/components/writer/theme-row"
import { writerThemesQuery } from "@/lib/queries"
import { cn } from "@/lib/utils"
import { THEME_VIEWS, themesInView, type ThemeView } from "@/lib/writer-themes"

interface WriterSearch {
  view?: ThemeView
  q?: string
}

export const Route = createFileRoute("/writer/")({
  validateSearch: (search: Record<string, unknown>): WriterSearch => ({
    view: THEME_VIEWS.find((view) => view === search.view),
    q: typeof search.q === "string" && search.q ? search.q : undefined,
  }),
  component: WriterThemes,
})

const VIEW_LABEL: Record<ThemeView, string> = {
  drafts: "Drafts",
  "no-image": "No image",
  untagged: "Untagged",
  all: "All",
}

const EMPTY_MESSAGE: Record<ThemeView, string> = {
  drafts: "No drafts to review. Everything you've written is published.",
  "no-image": "Every theme has a cover image.",
  untagged: "Every theme has at least one tag.",
  all: "No themes yet. Start one with New theme.",
}

const SEARCH_DELAY_MS = 250

function WriterThemes() {
  const { view = "drafts", q } = Route.useSearch()
  const {
    data: themes,
    error,
    isPlaceholderData,
  } = useQuery({ ...writerThemesQuery(q), placeholderData: keepPreviousData })

  const visible = themes && themesInView(themes, view)

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Themes</h1>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <nav
          aria-label="Filter themes"
          className="-mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:px-0"
        >
          {THEME_VIEWS.map((option) => (
            <Link
              key={option}
              to="/writer"
              search={{ view: option, q }}
              aria-current={option === view ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-md px-3 py-2 text-sm no-underline",
                option === view
                  ? "bg-muted font-medium text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {VIEW_LABEL[option]}
              {themes && (
                <span className="ml-1.5 tabular-nums text-muted-foreground">
                  {themesInView(themes, option).length}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <ThemeSearch />
      </div>

      {error && (
        <p className="text-sm text-destructive">
          Could not load your themes. {error.message}
        </p>
      )}

      {!themes && !error && <RowsSkeleton />}

      {visible && visible.length > 0 && (
        <ul className={cn("divide-y", isPlaceholderData && "opacity-60")}>
          {visible.map((theme) => (
            <li key={theme.id}>
              <ThemeRow theme={theme} showDraftBadge={view !== "drafts"} />
            </li>
          ))}
        </ul>
      )}

      {visible && visible.length === 0 && (
        <p className="py-12 text-center text-sm text-muted-foreground">
          {q ? `Nothing here matches "${q}".` : EMPTY_MESSAGE[view]}
        </p>
      )}
    </div>
  )
}

function ThemeSearch() {
  const { q } = Route.useSearch()
  const navigate = Route.useNavigate()
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const inputRef = useRef<HTMLInputElement>(null)
  const requested = useRef(q)

  useEffect(() => () => clearTimeout(timer.current), [])

  useEffect(() => {
    if (q === requested.current) return
    clearTimeout(timer.current)
    requested.current = q
    if (inputRef.current) inputRef.current.value = q ?? ""
  }, [q])

  function searchSoon(text: string) {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      requested.current = text.trim() || undefined
      navigate({
        search: (prev) => ({ ...prev, q: requested.current }),
        replace: true,
      })
    }, SEARCH_DELAY_MS)
  }

  return (
    <div className="relative md:w-64">
      <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        aria-label="Search themes, breadcrumbs and tags"
        placeholder="Search themes"
        ref={inputRef}
        defaultValue={q}
        onChange={(e) => searchSoon(e.target.value)}
        className="pl-8"
      />
    </div>
  )
}

function RowsSkeleton() {
  return (
    <div className="animate-pulse divide-y">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex gap-4 py-3">
          <div className="aspect-[12/5] w-24 rounded bg-muted md:w-32" />
          <div className="flex-1 space-y-2 py-1">
            <div className="h-4 w-3/4 rounded bg-muted" />
            <div className="h-3 w-40 rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}
