import { useMutation } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { Button } from "@/components/ui/button"
import { ApiError } from "@/lib/api"

interface EmailLinkPageProps {
  token: string
  question: string
  action: string
  onAction: (token: string) => Promise<{ message: string }>
}

/** Waits for a click, because mail scanners open the links in an email. */
export function EmailLinkPage({ token, question, action, onAction }: EmailLinkPageProps) {
  const { mutate, data, error, isPending } = useMutation({ mutationFn: onAction })

  return (
    <div className="mx-auto max-w-md space-y-6 py-16 text-center">
      <h1 className="font-reading text-2xl font-semibold leading-snug">
        {data?.message ?? question}
      </h1>
      {!data && (
        <Button className="h-11.5 px-5" disabled={isPending} onClick={() => mutate(token)}>
          {action}
        </Button>
      )}
      <p role="status" className="text-sm text-destructive">
        {error && messageFor(error)}
      </p>
      <Link to="/" className="inline-block text-sm text-muted-foreground hover:text-foreground">
        Back to crumb.blog
      </Link>
    </div>
  )
}

function messageFor(error: Error): string {
  const isDeadLink =
    error instanceof ApiError && error.status >= 400 && error.status < 500
  return isDeadLink
    ? "This link no longer works."
    : "That didn't go through. Please try again."
}
