import { useState } from "react"
import { Pencil } from "lucide-react"
import Markdown from "react-markdown"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import {
  MarkdownPreview,
  WritePreviewToggle,
  type WritePreviewMode,
} from "./markdown-field"

interface ThemeBodyProps {
  body: string
  /** The text being edited, or null when not editing. */
  edit: string | null
  onEdit: (edit: string | null) => void
  onSave: () => void
  isSaving: boolean
}

export function ThemeBody({
  body,
  edit,
  onEdit,
  onSave,
  isSaving,
}: ThemeBodyProps) {
  const [mode, setMode] = useState<WritePreviewMode>("write")

  function startEditing() {
    setMode("write")
    onEdit(body)
  }

  function handleTextClick(e: React.MouseEvent) {
    const clickedLink = (e.target as HTMLElement).closest("a")
    const selectedText = window.getSelection()?.toString()
    if (!clickedLink && !selectedText) startEditing()
  }

  if (edit === null) {
    return (
      <div className="flex items-start gap-2">
        <div
          className="prose max-w-none min-w-0 flex-1 cursor-text"
          onClick={handleTextClick}
        >
          <Markdown>{body}</Markdown>
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={startEditing}
          aria-label="Edit theme text"
          title="Edit theme text"
        >
          <Pencil />
        </Button>
      </div>
    )
  }

  const canSave = edit.trim().length > 0 && !isSaving

  return (
    <div className="space-y-3">
      <Textarea
        aria-label="Theme text"
        value={edit}
        readOnly={isSaving}
        onChange={(e) => onEdit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && canSave) {
            e.preventDefault()
            onSave()
          }
          if (e.key === "Escape" && edit === body) onEdit(null)
        }}
        rows={7}
        autoFocus
        className={cn(mode === "preview" && "hidden")}
      />
      {mode === "preview" && (
        <div className="rounded-md border p-3">
          <MarkdownPreview body={edit} />
        </div>
      )}
      {edit.trim() === "" && (
        <p className="text-sm text-muted-foreground">
          A theme needs some text before you can save or publish it.
        </p>
      )}
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={onSave} disabled={!canSave}>
          {isSaving ? "Saving…" : "Save"}
        </Button>
        <Button size="sm" variant="outline" onClick={() => onEdit(null)}>
          Cancel
        </Button>
        <span className="ml-auto">
          <WritePreviewToggle mode={mode} onChange={setMode} />
        </span>
      </div>
    </div>
  )
}
