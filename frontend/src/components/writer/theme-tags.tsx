import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Plus, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TagInput } from "@/components/ui/tag-input"
import { useTagSuggestions } from "@/hooks/use-theme-jobs"
import { updateTheme } from "@/lib/api"
import type { ThemePublic } from "@/lib/types"

export function ThemeTags({ theme }: { theme: ThemePublic }) {
  const queryClient = useQueryClient()
  const suggestions = useTagSuggestions(theme.id)

  const save = useMutation({
    mutationFn: (names: string[]) =>
      updateTheme(theme.id, { tags: names.map((name) => ({ name })) }),
    scope: { id: `theme-tags-${theme.id}` },
    onSuccess: (updated) => {
      queryClient.setQueryData(["themes", theme.id], updated)
      queryClient.invalidateQueries({ queryKey: ["themes", "writer"] })
      queryClient.invalidateQueries({ queryKey: ["tags"] })
    },
  })

  const tags = save.isPending
    ? save.variables
    : theme.tags.map((tag) => tag.name)
  const unused = suggestions.data?.tags.filter((name) => !tags.includes(name))

  return (
    <section aria-labelledby="tags-heading" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 id="tags-heading" className="text-sm font-semibold">
          Tags
        </h2>
        <Button
          size="sm"
          variant="ghost"
          onClick={suggestions.start}
          disabled={suggestions.isPending}
        >
          <Sparkles />
          {suggestions.isPending ? "Suggesting…" : "Suggest"}
        </Button>
      </div>

      <TagInput value={tags} onChange={(names) => save.mutate(names)} />

      {unused && unused.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {unused.map((name) => (
            <Button
              key={name}
              size="sm"
              variant="outline"
              className="border-dashed"
              onClick={() => save.mutate([...tags, name])}
            >
              <Plus />
              {name}
            </Button>
          ))}
        </div>
      )}

      {unused?.length === 0 && (
        <p className="text-xs text-muted-foreground">
          All suggested tags are added.
        </p>
      )}

      {(save.error ?? suggestions.error) && (
        <p className="text-sm text-destructive">
          {(save.error ?? suggestions.error)?.message}
        </p>
      )}
    </section>
  )
}
