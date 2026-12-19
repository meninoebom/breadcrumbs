import { createFileRoute } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { BackLink } from "@/components/back-link"
import { LoadError } from "@/components/load-error"
import { ThemeSection } from "@/components/theme-section"
import { ApiError, fetchTheme } from "@/lib/api"

export const Route = createFileRoute("/themes/$themeId")({
  component: ThemePermalink,
})

function ThemePermalink() {
  const { themeId } = Route.useParams()
  const id = Number(themeId)
  const isValidId = Number.isInteger(id) && id > 0

  const { data: theme, isLoading, error, refetch } = useQuery({
    queryKey: ["themes", id],
    queryFn: () => fetchTheme(id),
    enabled: isValidId,
  })

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <BackLink />
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-muted rounded w-full" />
          <div className="h-4 bg-muted rounded w-3/4" />
        </div>
      </div>
    )
  }

  const isMissing =
    !isValidId || (error instanceof ApiError && error.status === 404)

  if (isMissing) {
    return (
      <div className="max-w-2xl mx-auto space-y-4 py-12 text-center">
        <p>This theme doesn&apos;t exist, or it isn&apos;t published.</p>
        <BackLink />
      </div>
    )
  }

  if (!theme) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <BackLink />
        <LoadError
          message="Couldn't load this theme."
          onRetry={refetch}
        />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <BackLink />
      <ThemeSection theme={theme} variant="permalink" animate={false} />
    </div>
  )
}
