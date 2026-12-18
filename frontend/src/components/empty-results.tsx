import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { fetchTags } from "@/lib/api"
import { subjectTags } from "@/lib/tags"

const LINK =
  "inline-flex min-h-11 items-center px-2 text-sm underline underline-offset-4 md:min-h-8"

export function EmptyResults() {
  const { data: tags } = useQuery({ queryKey: ["tags"], queryFn: fetchTags })

  return (
    <div className="space-y-4 py-12 text-center">
      <p className="text-muted-foreground italic">
        No breadcrumbs along this path.
      </p>
      <Link to="/" search={{}} className={LINK}>
        Show all breadcrumbs
      </Link>
      {tags && tags.length > 0 && (
        <nav aria-label="Subjects to try">
          <p className="text-sm text-muted-foreground">Or try a subject:</p>
          <div className="flex flex-wrap justify-center gap-x-2">
            {subjectTags(tags).map((tag) => (
              <Link key={tag.id} to="/" search={{ tag: tag.name }} className={LINK}>
                {tag.name}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </div>
  )
}
