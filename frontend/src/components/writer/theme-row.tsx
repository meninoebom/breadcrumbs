import { Link } from "@tanstack/react-router"
import { ImageIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { useThemeImages } from "@/hooks/use-theme-jobs"
import type { ThemePublic } from "@/lib/types"
import { formatDate } from "@/lib/utils"
import { themeExcerpt } from "@/lib/writer-themes"

interface ThemeRowProps {
  theme: ThemePublic
  showDraftBadge: boolean
}

export function ThemeRow({ theme, showDraftBadge }: ThemeRowProps) {
  const images = useThemeImages(theme.id)

  return (
    <Link
      to="/writer/themes/$themeId"
      params={{ themeId: String(theme.id) }}
      className="flex items-start gap-4 py-3 no-underline hover:bg-muted/60 focus-visible:bg-muted/60 md:-mx-3 md:rounded-md md:px-3"
    >
      {theme.image_url ? (
        <img
          src={theme.image_url}
          alt=""
          loading="lazy"
          className="aspect-[12/5] w-24 shrink-0 rounded object-cover object-[50%_25%] md:w-32"
        />
      ) : (
        <span className="flex aspect-[12/5] w-24 shrink-0 items-center justify-center md:w-32 rounded border border-dashed text-muted-foreground">
          <ImageIcon className="size-4" aria-label="No cover image" />
        </span>
      )}
      <span className="min-w-0 flex-1 space-y-1">
        <span className="line-clamp-2 text-sm text-foreground">
          {themeExcerpt(theme) || "Image only"}
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {showDraftBadge && theme.visibility === "draft" && (
            <Badge variant="secondary">Draft</Badge>
          )}
          <time className="tabular-nums">{formatDate(theme.created_at)}</time>
          <span>
            {theme.tags.length > 0
              ? theme.tags.map((tag) => tag.name).join(", ")
              : "No tags"}
          </span>
          {images.isPending && <span>Generating images…</span>}
          {images.data && (
            <span className="font-medium text-foreground">
              Images ready to choose
            </span>
          )}
        </span>
      </span>
    </Link>
  )
}
