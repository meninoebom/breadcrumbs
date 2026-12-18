import { useMemo, useState } from "react"
import { createFileRoute, Link } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { fetchTheme, fetchBreadcrumbs, updateTheme } from "@/lib/api"
import type { ThemePublic, ThemeUpdateInput } from "@/lib/types"
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes"
import { buildTree } from "@/lib/tree"
import { ThemeBody } from "@/components/writer/theme-body"
import { ThemeTags } from "@/components/writer/theme-tags"
import { ThemeToolbar } from "@/components/writer/theme-toolbar"
import { ThemeImagePicker } from "@/components/writer/theme-image-picker"
import { BreadcrumbItem } from "@/components/writer/breadcrumb-item"
import { AddBreadcrumbForm } from "@/components/writer/add-breadcrumb-form"
import { HighlightProvider } from "@/components/writer/highlight-context"

export const Route = createFileRoute("/writer/themes/$themeId")({
  component: ThemePage,
})

function ThemePage() {
  const { themeId } = Route.useParams()
  const id = Number(themeId)
  const isValidId = !Number.isNaN(id) && id > 0

  const {
    data: theme,
    isLoading: themeLoading,
    error: themeError,
  } = useQuery({
    queryKey: ["themes", id],
    queryFn: () => fetchTheme(id),
    enabled: isValidId,
  })

  if (!isValidId) {
    return (
      <div className="py-12 text-center space-y-4">
        <p className="text-muted-foreground">Invalid theme ID.</p>
        <Link
          to="/writer"
          className="text-sm text-muted-foreground hover:text-foreground no-underline"
        >
          &larr; Back to themes
        </Link>
      </div>
    )
  }

  if (themeLoading) return <EditorSkeleton />

  if (!theme && themeError) {
    const is404 = themeError.message.includes("(404)")
    return (
      <div className="py-12 text-center space-y-4">
        <p className="text-muted-foreground">
          {is404 ? "Theme not found." : `Error: ${themeError.message}`}
        </p>
        <Link
          to="/writer"
          className="text-sm text-muted-foreground hover:text-foreground no-underline"
        >
          &larr; Back to themes
        </Link>
      </div>
    )
  }

  if (!theme) return null

  return <ThemeEditor key={theme.id} theme={theme} />
}

function ThemeEditor({ theme }: { theme: ThemePublic }) {
  const queryClient = useQueryClient()
  const [edit, setEdit] = useState<string | null>(null)
  const [justPublished, setJustPublished] = useState(false)
  const hasUnsavedText = edit !== null && edit.trim() !== theme.body_md
  useUnsavedChanges(hasUnsavedText)

  const update = useMutation({
    mutationFn: (changes: ThemeUpdateInput) => updateTheme(theme.id, changes),
    onSuccess: (updated, changes) => {
      queryClient.setQueryData(["themes", theme.id], updated)
      queryClient.invalidateQueries({ queryKey: ["themes"] })
      if (changes.body_md) setEdit(null)
      if (changes.visibility) {
        setJustPublished(changes.visibility === "published")
      }
    },
  })

  const isTextEmpty = edit !== null && edit.trim() === ""
  const unsavedText = hasUnsavedText ? { body_md: edit.trim() } : {}

  return (
    <div className="space-y-6">
      <ThemeToolbar
        theme={theme}
        hasUnsavedText={hasUnsavedText}
        isTextEmpty={isTextEmpty}
        isSaving={update.isPending}
        justPublished={justPublished}
        onSetVisibility={(visibility) =>
          update.mutate({ visibility, ...unsavedText })
        }
      />

      {update.error && (
        <p className="text-sm text-destructive">{update.error.message}</p>
      )}

      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,65ch)_18rem] lg:grid-rows-[auto_1fr] lg:justify-between">
        <div className="min-w-0">
          <ThemeBody
            body={theme.body_md}
            edit={edit}
            onEdit={setEdit}
            onSave={() =>
              hasUnsavedText ? update.mutate(unsavedText) : setEdit(null)
            }
            isSaving={update.isPending}
          />
        </div>
        <aside
          aria-label="Theme settings"
          className="space-y-8 lg:col-start-2 lg:row-span-2 lg:row-start-1"
        >
          <ThemeImagePicker theme={theme} />
          <ThemeTags theme={theme} />
        </aside>
        <div className="min-w-0">
          <Breadcrumbs themeId={theme.id} />
        </div>
      </div>
    </div>
  )
}

function Breadcrumbs({ themeId }: { themeId: number }) {
  const { data: breadcrumbs, error } = useQuery({
    queryKey: ["themes", themeId, "breadcrumbs"],
    queryFn: () => fetchBreadcrumbs(themeId),
  })
  const tree = useMemo(
    () => (breadcrumbs ? buildTree(breadcrumbs) : []),
    [breadcrumbs],
  )

  return (
    <HighlightProvider>
      <section aria-labelledby="breadcrumbs-heading" className="space-y-4">
        <h2 id="breadcrumbs-heading" className="text-sm font-semibold">
          Breadcrumbs
          {breadcrumbs && breadcrumbs.length > 0 && (
            <span className="ml-1.5 font-normal tabular-nums text-muted-foreground">
              {breadcrumbs.length}
            </span>
          )}
        </h2>

        {!breadcrumbs && !error && <BreadcrumbsSkeleton />}

        {error && (
          <p className="text-sm text-destructive">
            Could not load breadcrumbs. {error.message}
          </p>
        )}

        {tree.length > 0 && (
          <div className="divide-y border-y">
            {tree.map((node) => (
              <div key={node.id}>
                <BreadcrumbItem node={node} themeId={themeId} />
              </div>
            ))}
          </div>
        )}

        <AddBreadcrumbForm themeId={themeId} />
      </section>
    </HighlightProvider>
  )
}

function EditorSkeleton() {
  return (
    <div className="max-w-[65ch] space-y-6 animate-pulse">
      <div className="space-y-3">
        <div className="h-7 bg-muted rounded w-64" />
        <div className="h-4 bg-muted rounded w-48" />
      </div>
      <div className="h-px bg-border" />
      <div className="space-y-3">
        <div className="h-5 bg-muted rounded w-32" />
        <div className="h-16 bg-muted rounded w-full" />
        <div className="h-16 bg-muted rounded w-full" />
      </div>
    </div>
  )
}

function BreadcrumbsSkeleton() {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="rounded-lg border p-3 space-y-2">
        <div className="h-4 bg-muted rounded w-full" />
        <div className="h-3 bg-muted rounded w-24" />
      </div>
      <div className="rounded-lg border p-3 space-y-2">
        <div className="h-4 bg-muted rounded w-3/4" />
        <div className="h-3 bg-muted rounded w-24" />
      </div>
    </div>
  )
}
