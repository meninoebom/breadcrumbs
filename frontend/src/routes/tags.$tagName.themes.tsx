import { createFileRoute, Link } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { EmptyResults } from "@/components/empty-results"
import { LoadError } from "@/components/load-error"
import { ReaderLayout } from "@/components/reader-layout"
import { ThemeSection } from "@/components/theme-section"
import { StreamSkeleton } from "@/components/stream-skeleton"
import { fetchThemes } from "@/lib/api"

export const Route = createFileRoute("/tags/$tagName/themes")({
  component: TagThemesPage,
})

function TagThemesPage() {
  const { tagName } = Route.useParams()

  const { data: themes, isLoading, error, refetch } = useQuery({
    queryKey: ["themes", { visibility: "published", tag: tagName }],
    queryFn: () => fetchThemes({ visibility: "published", tag: tagName }),
  })

  return (
    <ReaderLayout activeTag={tagName}>
      <div className="space-y-14 md:space-y-22">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground no-underline md:min-h-0"
          >
            &larr; All themes
          </Link>
          <h1 className="text-lg font-semibold">
            Themes tagged &ldquo;{tagName}&rdquo;
          </h1>
        </div>

        {isLoading && <StreamSkeleton />}

        {error && !themes && (
          <LoadError
            message="Couldn't load the breadcrumbs."
            onRetry={refetch}
          />
        )}

        {themes && themes.length === 0 && (
          <EmptyResults />
        )}

        {themes?.map((theme) => <ThemeSection key={theme.id} theme={theme} />)}
      </div>
    </ReaderLayout>
  )
}
