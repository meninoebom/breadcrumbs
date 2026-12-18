import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useDraft } from "@/hooks/use-draft"
import { useStartTagSuggestions } from "@/hooks/use-theme-jobs"
import { createTheme } from "@/lib/api"

export const Route = createFileRoute("/writer/themes/new")({
  component: NewTheme,
})

function NewTheme() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const startTagSuggestions = useStartTagSuggestions()
  const [body, setBody, clearDraft] = useDraft("draft:new-theme")

  const create = useMutation({
    mutationFn: () => createTheme({ body_md: body.trim() }),
    onSuccess: (theme) => {
      clearDraft()
      queryClient.setQueryData(["themes", theme.id], theme)
      queryClient.invalidateQueries({ queryKey: ["themes", "writer"] })
      startTagSuggestions(theme.id)
      navigate({
        to: "/writer/themes/$themeId",
        params: { themeId: String(theme.id) },
        replace: true,
      })
    },
  })

  const canSave = body.trim().length > 0 && !create.isPending

  return (
    <form
      className="max-w-[65ch] space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (canSave) create.mutate()
      }}
    >
      <h1 className="text-lg font-semibold tracking-tight">New theme</h1>
      <Textarea
        aria-label="Theme text"
        value={body}
        readOnly={create.isPending}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && canSave) {
            e.preventDefault()
            create.mutate()
          }
        }}
        placeholder="Write your thought. Markdown works."
        rows={8}
        autoFocus
      />
      {create.error && (
        <p className="text-sm text-destructive">{create.error.message}</p>
      )}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={!canSave}>
          {create.isPending ? "Saving…" : "Save draft"}
        </Button>
        <p className="text-xs text-muted-foreground">
          You can add an image, tags and breadcrumbs next.
        </p>
      </div>
    </form>
  )
}
