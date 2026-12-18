import {
  useMutation,
  useMutationState,
  useQueryClient,
  type MutationState,
} from "@tanstack/react-query"
import { generateThemeImage, suggestTags } from "@/lib/api"
import type { GenerateImageResponse } from "@/lib/types"

// Replicate deletes generated images after an hour.
const RESULT_LIFETIME_MS = 60 * 60 * 1000

/**
 * A slow request about one theme, held in the mutation cache rather than in a
 * component, so it keeps running and keeps its result while the writer moves on
 * to another draft.
 */
function useThemeJob<TData>(
  name: string,
  themeId: number,
  mutationFn: (themeId: number) => Promise<TData>,
) {
  const cache = useQueryClient().getMutationCache()
  const filters = {
    mutationKey: [name],
    predicate: (mutation: { state: { variables?: unknown } }) =>
      mutation.state.variables === themeId,
  }
  const { mutate } = useMutation({
    mutationKey: [name],
    mutationFn,
    gcTime: RESULT_LIFETIME_MS,
  })
  const latest = useMutationState({
    filters,
    select: (mutation) =>
      mutation.state as MutationState<TData, Error, number>,
  }).at(-1)

  return {
    start: () => mutate(themeId),
    clear: () => cache.findAll(filters).forEach((m) => cache.remove(m)),
    isPending: latest?.status === "pending",
    error: latest?.error ?? null,
    data: latest?.data,
  }
}

export function useThemeImages(themeId: number) {
  return useThemeJob<GenerateImageResponse>(
    "generate-theme-image",
    themeId,
    generateThemeImage,
  )
}

const SUGGEST_TAGS = "suggest-theme-tags"

export function useTagSuggestions(themeId: number) {
  return useThemeJob(SUGGEST_TAGS, themeId, suggestTags)
}

/** Starts suggestions for a theme that did not exist when the page rendered. */
export function useStartTagSuggestions() {
  return useMutation({
    mutationKey: [SUGGEST_TAGS],
    mutationFn: suggestTags,
    gcTime: RESULT_LIFETIME_MS,
  }).mutate
}
