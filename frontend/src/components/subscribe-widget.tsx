import { useRef } from "react"
import { useMutation } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ApiError, subscribe } from "@/lib/api"

export function SubscribeWidget() {
  const statusRef = useRef<HTMLParagraphElement>(null)
  const { mutate, data, error, isPending } = useMutation({
    mutationFn: subscribe,
    onSuccess: () => statusRef.current?.focus(),
  })

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    mutate(String(new FormData(e.currentTarget).get("email")).trim())
  }

  return (
    <section aria-labelledby="subscribe-heading" className="space-y-4 border-t pt-7">
      <h2
        id="subscribe-heading"
        className="font-reading text-xl font-semibold leading-snug"
      >
        Get a short weekly summary of what&apos;s been posted here.
      </h2>
      {!data && (
        <form onSubmit={handleSubmit} className="flex max-w-md gap-2">
          <Input
            name="email"
            type="email"
            aria-label="Email address"
            aria-describedby="subscribe-status"
            autoComplete="email"
            required
            placeholder="you@example.com"
            className="h-11.5 flex-1"
          />
          <Button type="submit" disabled={isPending} className="h-11.5 px-5">
            {isPending ? "Sending…" : "Follow"}
          </Button>
        </form>
      )}
      <p
        id="subscribe-status"
        ref={statusRef}
        tabIndex={-1}
        role="status"
        className={
          error
            ? "text-sm text-destructive"
            : "text-sm text-muted-foreground outline-none"
        }
      >
        {error
          ? messageFor(error)
          : (data?.message ?? "Plus one each month. No tracking. Unsubscribe anytime.")}
      </p>
    </section>
  )
}

function messageFor(error: Error): string {
  const status = error instanceof ApiError ? error.status : undefined
  if (status === 422) return "That email address doesn't look right."
  if (status === 429) return "Too many signups today. Please try again tomorrow."
  return "That didn't go through. Please try again."
}
