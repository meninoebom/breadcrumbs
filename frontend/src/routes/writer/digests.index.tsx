import { createFileRoute, Link } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { fetchAllDigests, generateDigest } from "@/lib/api"
import type { DigestRequest } from "@/lib/api"
import { useDigestFailures } from "@/hooks/use-digest-failures"
import type { DigestPublic } from "@/lib/types"

export const Route = createFileRoute("/writer/digests/")({
  component: Digests,
})

const STATUS_LABEL: Record<DigestPublic["status"], string> = {
  draft: "Draft",
  published: "Published, not emailed",
  sent: "Emailed",
}

function Digests() {
  const navigate = Route.useNavigate()
  const queryClient = useQueryClient()
  const { data: digests, error } = useQuery({
    queryKey: ["digests", "admin"],
    queryFn: fetchAllDigests,
  })

  const { failures, error: failuresError } = useDigestFailures()

  const generate = useMutation({
    mutationFn: generateDigest,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["digests"] }),
  })

  // Callbacks passed to mutate() are skipped once this page unmounts, so a
  // finished digest never pulls the writer away from another page.
  function generateAndOpen(request: DigestRequest) {
    generate.mutate(request, {
      onSuccess: (digest) =>
        navigate({
          to: "/writer/digests/$digestId",
          params: { digestId: String(digest.id) },
        }),
    })
  }

  const shownError = generate.error ?? error ?? failuresError

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold tracking-tight">Digests</h1>
        <div className="flex gap-2">
          {(["weekly", "monthly"] as const).map((type) => (
            <Button
              key={type}
              size="sm"
              variant="outline"
              disabled={generate.isPending}
              onClick={() => generateAndOpen({ digest_type: type })}
            >
              {generate.isPending && generate.variables.digest_type === type
                ? "Generating…"
                : `Generate ${type}`}
            </Button>
          ))}
        </div>
      </div>

      {failures.map(({ error: reason, ...request }) => (
        <div
          key={`${request.digest_type}-${request.period_start}`}
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/40 p-4 text-sm"
        >
          <div className="min-w-0 flex-1 basis-72 space-y-1">
            <p className="font-medium">
              The {request.digest_type} digest for {request.period_start} to{" "}
              {request.period_end} wasn&apos;t written.
            </p>
            <p className="wrap-break-word text-muted-foreground">{reason}</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={generate.isPending}
            onClick={() => generateAndOpen(request)}
          >
            Try again
          </Button>
        </div>
      ))}

      {shownError && (
        <p className="text-sm text-destructive">
          {shownError.message}
        </p>
      )}

      {!digests && !error && (
        <div className="animate-pulse space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 rounded bg-muted" />
          ))}
        </div>
      )}

      {digests?.length === 0 && (
        <p className="py-12 text-center text-sm text-muted-foreground">
          No digests yet. Generate one from this week or month's published
          themes.
        </p>
      )}

      {digests && digests.length > 0 && (
        <ul className="divide-y">
          {digests.map((digest) => (
            <li key={digest.id}>
              <Link
                to="/writer/digests/$digestId"
                params={{ digestId: String(digest.id) }}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm no-underline hover:bg-muted/60 md:-mx-3 md:rounded-md md:px-3"
              >
                <span className="text-foreground">{digest.title}</span>
                <span className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="tabular-nums">
                    {digest.period_start} to {digest.period_end}
                  </span>
                  {digest.digest_type === "monthly" && <span>Monthly</span>}
                  <Badge
                    variant={digest.status === "draft" ? "secondary" : "outline"}
                  >
                    {STATUS_LABEL[digest.status]}
                  </Badge>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
