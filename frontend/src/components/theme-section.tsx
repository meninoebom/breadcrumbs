import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import Markdown from "react-markdown"
import { LoadError } from "@/components/load-error"
import { fetchBreadcrumbs } from "@/lib/api"
import { openingLength, splitOpening, type OpeningLength } from "@/lib/opening"
import { buildTree, type BreadcrumbNode } from "@/lib/tree"
import type { ThemePublic } from "@/lib/types"
import { cn, formatDateHeading } from "@/lib/utils"

const FEED_SIZE: Record<OpeningLength, string> = {
  short: "text-3xl md:text-[2.75rem]",
  medium: "text-[1.625rem] md:text-4xl",
  long: "text-[1.4375rem] md:text-3xl",
  extended: "text-xl md:text-2xl",
}

const PERMALINK_SIZE: Record<OpeningLength, string> = {
  short: "text-3xl md:text-[3.125rem]",
  medium: "text-[1.625rem] md:text-[2.625rem]",
  long: "text-[1.4375rem] md:text-4xl",
  extended: "text-xl md:text-3xl",
}

const INLINE_ELEMENTS = ["a", "br", "code", "del", "em", "img", "strong"]

interface ThemeSectionProps {
  theme: ThemePublic
  variant?: "feed" | "permalink"
}

export function ThemeSection({ theme, variant = "feed" }: ThemeSectionProps) {
  const {
    data: breadcrumbs,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["themes", theme.id, "breadcrumbs"],
    queryFn: () => fetchBreadcrumbs(theme.id),
  })

  const tree = useMemo(
    () => (breadcrumbs ? buildTree(breadcrumbs) : []),
    [breadcrumbs],
  )

  const { opening, rest } = splitOpening(theme.body_md)
  const isFeed = variant === "feed"
  const Heading = isFeed ? "h2" : "h1"
  const sizes = isFeed ? FEED_SIZE : PERMALINK_SIZE
  const date = <time dateTime={theme.created_at}>{formatDateHeading(theme.created_at)}</time>

  return (
    <article id={`theme-${theme.id}`} className="space-y-5 md:space-y-6.5">
      <div className="md:space-y-2.5">
        {isFeed ? (
          <Link
            to="/themes/$themeId"
            params={{ themeId: String(theme.id) }}
            state={{ feedDepth: 1 }}
            title="Open this theme on its own page"
            className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-current md:min-h-0"
          >
            {date}
          </Link>
        ) : (
          <p className="pb-2 text-sm text-muted-foreground md:pb-0">{date}</p>
        )}
        {opening ? (
          <Heading
            className={cn(
              sizes[openingLength(opening)],
              "font-reading font-semibold leading-[1.2] tracking-[-0.012em] text-pretty wrap-break-word",
              "[&_a]:underline [&_a]:underline-offset-4 [&_a]:decoration-1 [&_strong]:font-extrabold",
            )}
          >
            <Markdown allowedElements={INLINE_ELEMENTS} unwrapDisallowed>
              {opening}
            </Markdown>
          </Heading>
        ) : (
          <Heading className="sr-only">
            Theme from {formatDateHeading(theme.created_at)}
          </Heading>
        )}
      </div>

      {theme.image_url && (
        <img
          src={theme.image_url}
          alt=""
          loading="lazy"
          className={cn(
            "aspect-[12/5] w-full object-cover object-[50%_25%]",
            isFeed ? "max-w-110" : "max-w-140",
          )}
        />
      )}

      {rest && (
        <div className="prose reading max-w-150">
          <Markdown>{rest}</Markdown>
        </div>
      )}

      {isLoading && <BreadcrumbSkeleton />}

      {error && !breadcrumbs && (
        <LoadError
          message="Couldn't load the rest of this theme."
          onRetry={refetch}
        />
      )}

      {tree.length > 0 && (
        <div className="max-w-150 space-y-4 pl-5 md:space-y-4.5 md:pl-9">
          {tree.map((node) => (
            <BreadcrumbTree key={node.id} node={node} depth={0} />
          ))}
        </div>
      )}

      {theme.tags.length > 0 && (
        <div className="flex flex-wrap gap-x-4">
          {theme.tags.map((tag) => (
            <Link
              key={tag.id}
              to="/"
              search={{ tag: tag.name }}
              className="inline-flex min-h-11 items-center text-sm text-muted-foreground no-underline hover:text-foreground hover:underline md:min-h-7"
            >
              {tag.name}
            </Link>
          ))}
        </div>
      )}
    </article>
  )
}

const MAX_INDENT_DEPTH = 3

function BreadcrumbTree({ node, depth }: { node: BreadcrumbNode; depth: number }) {
  const isIndented = depth > 0 && depth <= MAX_INDENT_DEPTH
  return (
    <div className={cn("space-y-4 md:space-y-4.5", isIndented && "pl-5")}>
      <div className="prose reading max-w-none">
        <Markdown>{node.body_md}</Markdown>
      </div>
      {node.children.map((child) => (
        <BreadcrumbTree key={child.id} node={child} depth={depth + 1} />
      ))}
    </div>
  )
}

function BreadcrumbSkeleton() {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="h-4 bg-muted rounded w-full" />
      <div className="h-4 bg-muted rounded w-3/4" />
      <div className="h-4 bg-muted rounded w-5/6" />
    </div>
  )
}
