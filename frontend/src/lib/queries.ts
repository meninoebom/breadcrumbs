import { queryOptions } from "@tanstack/react-query"
import { fetchThemes } from "./api"

const MAX_THEMES = 500

export function writerThemesQuery(q?: string) {
  return queryOptions({
    queryKey: ["themes", "writer", q ?? ""],
    queryFn: () => fetchThemes({ q, limit: MAX_THEMES }),
  })
}
