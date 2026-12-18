import { useState } from "react"
import { Link, useNavigate } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { deleteTheme } from "@/lib/api"
import { writerThemesQuery } from "@/lib/queries"
import type { ThemePublic, Visibility } from "@/lib/types"
import { draftQueue } from "@/lib/writer-themes"
import { ConfirmDelete } from "./confirm-delete"

interface ThemeToolbarProps {
  theme: ThemePublic
  hasUnsavedText: boolean
  isSaving: boolean
  justPublished: boolean
  onSetVisibility: (visibility: Visibility) => void
}

export function ThemeToolbar({
  theme,
  hasUnsavedText,
  isSaving,
  justPublished,
  onSetVisibility,
}: ThemeToolbarProps) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const { data: themes } = useQuery(writerThemesQuery())
  const queue = themes && draftQueue(themes, theme)
  const isDraft = theme.visibility === "draft"

  const remove = useMutation({
    mutationFn: () => deleteTheme(theme.id),
    onSuccess: async () => {
      await navigate({ to: "/writer", ignoreBlocker: true })
      queryClient.removeQueries({ queryKey: ["themes", theme.id] })
      queryClient.invalidateQueries({ queryKey: ["themes"] })
    },
  })

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Link
          to="/writer"
          className="inline-flex items-center gap-1 py-1.5 text-sm text-muted-foreground no-underline hover:text-foreground"
        >
          <ChevronLeft className="size-4" />
          Themes
        </Link>

        {isDraft && queue && queue.total > 1 && (
          <div className="flex items-center text-sm text-muted-foreground">
            <QueueButton
              themeId={queue.previousId}
              label="Previous draft"
              icon={<ChevronLeft />}
            />
            <span className="tabular-nums">
              Draft {queue.position} of {queue.total}
            </span>
            <QueueButton
              themeId={queue.nextId}
              label="Next draft"
              icon={<ChevronRight />}
            />
          </div>
        )}

        <div className="ml-auto flex items-center gap-2">
          {!isDraft && (
            <span className="text-sm text-muted-foreground">Published</span>
          )}
          <Button size="sm" variant="ghost" asChild>
            <Link
              to="/themes/$themeId"
              params={{ themeId: String(theme.id) }}
              className="no-underline"
            >
              {isDraft ? "Preview" : "View on site"}
            </Link>
          </Button>
          {isDraft && (
            <Button
              size="sm"
              disabled={isSaving}
              onClick={() => onSetVisibility("published")}
            >
              {hasUnsavedText ? "Save and publish" : "Publish"}
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-sm" variant="ghost" aria-label="Theme actions">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {!isDraft && (
                <DropdownMenuItem
                  disabled={isSaving}
                  onSelect={() => onSetVisibility("draft")}
                >
                  Unpublish
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                variant="destructive"
                disabled={remove.isPending}
                onSelect={() => setConfirmingDelete(true)}
              >
                Delete theme
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {justPublished && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted px-3 py-2 text-sm"
        >
          <span>Published. It's live on the site now.</span>
          {queue?.nextId ? (
            <Link
              to="/writer/themes/$themeId"
              params={{ themeId: String(queue.nextId) }}
              className="inline-flex items-center gap-1 font-medium"
            >
              Next draft ({queue.total} left)
              <ChevronRight className="size-4" />
            </Link>
          ) : (
            queue && (
              <span className="text-muted-foreground">
                That was your last draft.
              </span>
            )
          )}
        </div>
      )}

      {remove.error && (
        <p className="text-sm text-destructive">{remove.error.message}</p>
      )}

      <ConfirmDelete
        open={confirmingDelete}
        onOpenChange={setConfirmingDelete}
        title="Delete this theme?"
        description="This permanently deletes the theme and all its breadcrumbs. It can't be undone."
        onConfirm={() => remove.mutate()}
      />
    </div>
  )
}

function QueueButton({
  themeId,
  label,
  icon,
}: {
  themeId: number | null
  label: string
  icon: React.ReactNode
}) {
  if (themeId === null) return null
  return (
    <Button size="icon-sm" variant="ghost" asChild>
      <Link
        to="/writer/themes/$themeId"
        params={{ themeId: String(themeId) }}
        aria-label={label}
        title={label}
      >
        {icon}
      </Link>
    </Button>
  )
}
