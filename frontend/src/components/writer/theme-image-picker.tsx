import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Loader2, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useThemeImages } from "@/hooks/use-theme-jobs"
import { clearThemeImage, commitThemeImage } from "@/lib/api"
import type { ThemePublic } from "@/lib/types"

export function ThemeImagePicker({ theme }: { theme: ThemePublic }) {
  const queryClient = useQueryClient()
  const images = useThemeImages(theme.id)

  function showUpdated(updated: ThemePublic) {
    queryClient.setQueryData(["themes", theme.id], updated)
    queryClient.invalidateQueries({ queryKey: ["themes", "writer"] })
  }

  const choose = useMutation({
    mutationFn: (sourceUrl: string) => commitThemeImage(theme.id, sourceUrl),
    onSuccess: (updated) => {
      showUpdated(updated)
      images.clear()
    },
  })

  const remove = useMutation({
    mutationFn: () => clearThemeImage(theme.id),
    onSuccess: showUpdated,
  })

  const error = images.error ?? choose.error ?? remove.error

  return (
    <section aria-labelledby="image-heading" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 id="image-heading" className="text-sm font-semibold">
          Cover image
        </h2>
        {theme.image_url && !images.data && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => remove.mutate()}
            disabled={remove.isPending}
          >
            {remove.isPending ? "Removing…" : "Remove"}
          </Button>
        )}
      </div>

      {images.data ? (
        <>
          <div className="grid max-w-sm gap-2">
            {images.data.candidates.map((url, i) => (
              <button
                key={url}
                type="button"
                aria-label={`Use image ${i + 1}`}
                onClick={() => choose.mutate(url)}
                disabled={choose.isPending}
                className="relative overflow-hidden rounded outline-none hover:ring-2 hover:ring-primary focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
              >
                <img src={url} alt="" className="aspect-[12/5] w-full object-cover" />
                {choose.isPending && choose.variables === url && (
                  <Loader2 className="absolute inset-0 m-auto size-6 animate-spin" />
                )}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Click an image to use it.</p>
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer">Show prompt</summary>
            <p className="pt-2">{images.data.prompt}</p>
          </details>
        </>
      ) : (
        theme.image_url && (
          <img
            src={theme.image_url}
            alt=""
            className="aspect-[12/5] w-full max-w-sm rounded object-cover object-[50%_25%]"
          />
        )
      )}

      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={images.start}
          disabled={images.isPending || choose.isPending}
        >
          {images.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}
          {images.isPending
            ? "Generating…"
            : images.data || theme.image_url
              ? "Generate new options"
              : "Generate images"}
        </Button>
        {images.data && (
          <Button
            size="sm"
            variant="ghost"
            onClick={images.clear}
            disabled={choose.isPending}
          >
            {theme.image_url ? "Keep current" : "Dismiss"}
          </Button>
        )}
      </div>

      {images.isPending && (
        <p className="text-xs text-muted-foreground">
          This can take up to a minute. You can move on to another draft and
          come back.
        </p>
      )}

      {error && <p className="text-sm text-destructive">{error.message}</p>}
    </section>
  )
}
