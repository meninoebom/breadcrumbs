import { useQuery } from "@tanstack/react-query"
import { Link, useRouterState } from "@tanstack/react-router"
import Markdown from "react-markdown"
import { fetchThemeNeighbors } from "@/lib/api"
import { splitOpening } from "@/lib/opening"
import type { ThemePublic } from "@/lib/types"
import { formatDateHeading } from "@/lib/utils"

export function NearbyThemes({ themeId }: { themeId: number }) {
  const { data } = useQuery({
    queryKey: ["themes", themeId, "neighbors"],
    queryFn: () => fetchThemeNeighbors(themeId),
  })

  if (!data || (!data.newer && !data.older)) return null

  return (
    <nav
      aria-label="Nearby themes"
      className="grid gap-x-12 gap-y-8 border-t pt-7 md:grid-cols-2"
    >
      {data.newer && <NearbyTheme label="Newer" theme={data.newer} />}
      {data.older && <NearbyTheme label="Older" theme={data.older} />}
    </nav>
  )
}

function NearbyTheme({ label, theme }: { label: string; theme: ThemePublic }) {
  const feedDepth = useRouterState({ select: (s) => s.location.state.feedDepth })
  const { opening, rest } = splitOpening(theme.body_md)

  return (
    <Link
      to="/themes/$themeId"
      params={{ themeId: String(theme.id) }}
      state={{ feedDepth: feedDepth && feedDepth + 1 }}
      className="group block space-y-2 no-underline"
    >
      <span className="block text-sm text-muted-foreground">
        {label}, {formatDateHeading(theme.created_at)}
      </span>
      <span className="line-clamp-4 font-reading text-xl font-semibold leading-snug underline-offset-4 group-hover:underline">
        <Markdown allowedElements={["em", "strong"]} unwrapDisallowed>
          {opening || rest}
        </Markdown>
      </span>
    </Link>
  )
}
