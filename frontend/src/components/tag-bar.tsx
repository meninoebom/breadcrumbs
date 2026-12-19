import { useEffect, useMemo, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import {
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  horizontalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { GripVertical } from "lucide-react"
import { fetchTags, reorderTags } from "@/lib/api"
import { isAuthenticated } from "@/lib/auth"
import {
  SUBJECT_COUNT,
  isSubject,
  matchingTags,
  sortTags,
  subjectTags,
  type TagSort,
} from "@/lib/tags"
import type { StreamSearch, TagWithCount } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { LoadError } from "@/components/load-error"
import { TagSheet } from "@/components/tag-sheet"

const STRIP_EDGE_PX = 48
const SORT_STORAGE_KEY = "breadcrumbs-tag-sort"

const SORT_LABELS: Record<TagSort, string> = {
  custom: "My order",
  alpha: "A to Z",
  usage: "Most used",
}

function availableSorts(): TagSort[] {
  return isAuthenticated() ? ["custom", "alpha", "usage"] : ["alpha", "usage"]
}

function getStoredSort(): TagSort {
  const sorts = availableSorts()
  try {
    const stored = localStorage.getItem(SORT_STORAGE_KEY)
    return sorts.find((s) => s === stored) ?? sorts[0]
  } catch {
    return sorts[0]
  }
}

function storeSort(sort: TagSort) {
  try {
    localStorage.setItem(SORT_STORAGE_KEY, sort)
  } catch {
    // ignore
  }
}

interface TagBarProps {
  activeTag?: string
  horizontal?: boolean
}

/**
 * 5 visual tiers from lightest (least used) to darkest (most used).
 * Each tier maps to a Tailwind text color class that works across
 * light and dark themes via the CSS variable system.
 */
const USAGE_TIER_CLASSES = [
  "text-muted-foreground",
  "text-foreground/70",
  "text-foreground/80",
  "text-foreground/90",
  "text-foreground",
] as const

/** Assign a tag to one of 5 tiers based on its count relative to the max. */
function getUsageTier(count: number, maxCount: number): number {
  if (maxCount === 0) return 0
  const ratio = count / maxCount
  if (ratio > 0.8) return 4
  if (ratio > 0.6) return 3
  if (ratio > 0.4) return 2
  if (ratio > 0.2) return 1
  return 0
}

export function TagBar({ activeTag, horizontal = false }: TagBarProps) {
  const queryClient = useQueryClient()

  const { data: tags, error, refetch } = useQuery({
    queryKey: ["tags"],
    queryFn: fetchTags,
  })

  // Local ordered state for optimistic drag reorder
  const [localOrder, setLocalOrder] = useState<number[] | null>(null)

  const orderedTags = useMemo(() => {
    if (!tags || !localOrder) return tags
    const idToTag = new Map(tags.map((t) => [t.id, t]))
    const ordered = localOrder.flatMap((id) => idToTag.get(id) ?? [])
    const inOrder = new Set(localOrder)
    return [...ordered, ...tags.filter((t) => !inOrder.has(t.id))]
  }, [tags, localOrder])

  const maxCount = useMemo(
    () => orderedTags?.reduce((max, t) => Math.max(max, t.theme_count), 0) ?? 0,
    [orderedTags],
  )

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id || !orderedTags) return

    const oldIndex = orderedTags.findIndex((t) => t.id === active.id)
    const newIndex = orderedTags.findIndex((t) => t.id === over.id)
    const reordered = arrayMove(orderedTags, oldIndex, newIndex)
    const newIds = reordered.map((t) => t.id)
    const prevOrder = localOrder

    setLocalOrder(newIds)
    reorderTags(newIds)
      .then(() => {
        setLocalOrder(null) // let server order take over after sync
        queryClient.invalidateQueries({ queryKey: ["tags"] })
      })
      .catch(() => {
        setLocalOrder(prevOrder) // roll back optimistic update on failure
      })
  }

  if (error && !tags) {
    return <LoadError message="Couldn't load the tags." onRetry={refetch} />
  }

  if (!orderedTags) return null
  if (orderedTags.length === 0)
    return (
      <p className="text-xs text-muted-foreground italic">No tags yet.</p>
    )

  if (horizontal) {
    return (
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <HorizontalTagBar
          tags={orderedTags}
          activeTag={activeTag}
          canDrag={isAuthenticated()}
        />
      </DndContext>
    )
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <VerticalTagList
        tags={orderedTags}
        maxCount={maxCount}
        activeTag={activeTag}
      />
    </DndContext>
  )
}

function TagPill({
  tag,
  isActive,
  canDrag,
}: {
  tag: TagWithCount
  isActive: boolean
  canDrag: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: tag.id,
      disabled: { draggable: !canDrag, droppable: !canDrag },
    })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : undefined,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-active={isActive || undefined}
      className="shrink-0 flex items-center"
    >
      {canDrag && (
        <button
          {...attributes}
          {...listeners}
          type="button"
          className="cursor-grab active:cursor-grabbing p-0.5 text-muted-foreground hover:text-foreground"
          aria-label={`Drag to reorder ${tag.name}`}
        >
          <GripVertical className="h-3 w-3" />
        </button>
      )}
      <Link
        to="/"
        search={(prev: StreamSearch) => ({ q: prev.q, tag: tag.name })}
        aria-label={`${tag.name}, ${tag.theme_count} ${tag.theme_count === 1 ? "theme" : "themes"}`}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "inline-flex min-h-11 shrink-0 items-center rounded-full px-3 no-underline transition-colors whitespace-nowrap",
          isActive
            ? "bg-foreground text-background font-medium"
            : "bg-secondary text-muted-foreground hover:text-foreground",
        )}
      >
        {tag.name}
        <span className="ml-1 text-xs">{tag.theme_count}</span>
      </Link>
    </div>
  )
}

function HorizontalTagBar({
  tags,
  activeTag,
  canDrag,
}: {
  tags: TagWithCount[]
  activeTag?: string
  canDrag: boolean
}) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const subjects = subjectTags(tags, activeTag)
  const stripRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const strip = stripRef.current
    const active = strip?.querySelector("[data-active]")
    if (!strip || !active) return
    const frame = requestAnimationFrame(() => {
      strip.scrollLeft +=
        active.getBoundingClientRect().left -
        strip.getBoundingClientRect().left -
        STRIP_EDGE_PX
    })
    return () => cancelAnimationFrame(frame)
  }, [activeTag])

  return (
    <>
      <SortableContext
        items={subjects.map((t) => t.id)}
        strategy={horizontalListSortingStrategy}
      >
        <nav
          ref={stripRef}
          aria-label="Tags"
          className="-mx-1 flex gap-2 overflow-x-auto p-1 scrollbar-none text-sm"
        >
          <Link
            to="/"
            search={(prev: StreamSearch) => ({ q: prev.q })}
            activeOptions={{ exact: true }}
            aria-current={!activeTag ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center rounded-full px-3 no-underline transition-colors whitespace-nowrap",
              !activeTag
                ? "bg-foreground text-background font-medium"
                : "bg-secondary text-muted-foreground hover:text-foreground",
            )}
          >
            All
          </Link>
          {subjects.map((tag) => (
            <TagPill
              key={tag.id}
              tag={tag}
              isActive={activeTag === tag.name}
              canDrag={canDrag && isSubject(tags, tag)}
            />
          ))}
          {tags.length > subjects.length && (
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="min-h-11 shrink-0 rounded-full px-3 text-sm whitespace-nowrap bg-secondary text-muted-foreground hover:text-foreground transition-colors border border-dashed border-border cursor-pointer"
            >
              All {tags.length} tags
            </button>
          )}
        </nav>
      </SortableContext>
      <TagSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        tags={tags}
        activeTag={activeTag}
      />
    </>
  )
}

function SortableTagLink({
  tag,
  isActive,
  tier,
  canDrag,
}: {
  tag: TagWithCount
  isActive: boolean
  tier: number
  canDrag: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: tag.id,
      disabled: { draggable: !canDrag, droppable: !canDrag },
    })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : undefined,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-1 group"
    >
      {canDrag && (
        <button
          {...attributes}
          {...listeners}
          type="button"
          className="cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-muted-foreground hover:text-foreground transition-opacity shrink-0"
          aria-label={`Drag to reorder ${tag.name}`}
        >
          <GripVertical className="h-3 w-3" />
        </button>
      )}
      <Link
        to="/"
        search={(prev: StreamSearch) => ({ q: prev.q, tag: tag.name })}
        aria-label={`${tag.name}, ${tag.theme_count} ${tag.theme_count === 1 ? "theme" : "themes"}`}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "flex items-center justify-between rounded-sm px-2 py-0.5 no-underline hover:text-foreground transition-colors flex-1 min-w-0",
          isActive
            ? "bg-secondary text-foreground font-semibold" : USAGE_TIER_CLASSES[tier],
        )}
      >
        <span className="truncate">{tag.name}</span>
        <span className="text-xs text-muted-foreground ml-2 shrink-0 tabular-nums">
          {tag.theme_count}
        </span>
      </Link>
    </div>
  )
}

function VerticalTagList({
  tags,
  maxCount,
  activeTag,
}: {
  tags: TagWithCount[]
  maxCount: number
  activeTag?: string
}) {
  const [expanded, setExpanded] = useState(false)
  const [filter, setFilter] = useState("")
  const [sort, setSort] = useState<TagSort>(getStoredSort)

  const visibleTags = expanded
    ? matchingTags(sortTags(tags, sort), filter)
    : subjectTags(tags, activeTag)
  const canDrag = isAuthenticated() && (!expanded || sort === "custom")

  return (
    <nav aria-label="Tags" className="-mx-2 text-sm">
      <Link
        to="/"
        search={(prev: StreamSearch) => ({ q: prev.q })}
        activeOptions={{ exact: true }}
        aria-current={!activeTag ? "page" : undefined}
        className={cn(
          "mb-1 block rounded-sm px-2 py-0.5 no-underline hover:text-foreground transition-colors",
          !activeTag
            ? "bg-secondary text-foreground font-semibold"
            : "text-muted-foreground",
        )}
      >
        All
      </Link>
      {expanded && (
        <div className="space-y-2 px-2 py-2">
          <Input
            placeholder="Filter tags…"
            aria-label="Filter tags"
            className="h-8 text-xs"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setFilter("")
            }}
          />
          <select
            aria-label="Sort tags"
            value={sort}
            onChange={(e) => {
              const next = e.target.value as TagSort
              setSort(next)
              storeSort(next)
            }}
            className="h-8 w-full rounded-md border bg-background px-2 text-xs"
          >
            {availableSorts().map((s) => (
              <option key={s} value={s}>
                {SORT_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
      )}
      <SortableContext
        items={visibleTags.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        <div
          className={cn(
            "space-y-1 py-1",
            expanded && "max-h-[50vh] overflow-y-auto px-1 [scrollbar-width:thin]",
          )}
        >
          {visibleTags.map((tag) => (
            <SortableTagLink
              key={tag.id}
              tag={tag}
              isActive={activeTag === tag.name}
              tier={getUsageTier(tag.theme_count, maxCount)}
              canDrag={canDrag && (expanded || isSubject(tags, tag))}
            />
          ))}
          {visibleTags.length === 0 && (
            <p className="text-xs text-muted-foreground italic px-2 py-1">
              No matching tags.
            </p>
          )}
        </div>
      </SortableContext>
      {tags.length > SUBJECT_COUNT && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => {
            setExpanded(!expanded)
            setFilter("")
          }}
          className="mt-1 block w-full cursor-pointer rounded-sm px-2 py-1 text-left text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
        >
          {expanded ? "Fewer tags" : `All ${tags.length} tags`}
        </button>
      )}
    </nav>
  )
}
