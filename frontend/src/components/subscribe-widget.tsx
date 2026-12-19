import { useMutation } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { subscribe } from "@/lib/api"

export function SubscribeWidget() {
  const { mutate, data, error, isPending } = useMutation({ mutationFn: subscribe })

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    mutate(String(new FormData(e.currentTarget).get("email")).trim())
  }

  return (
    <section aria-label="Weekly summary by email" className="space-y-4 border-t pt-7">
      <label
        htmlFor="subscribe-email"
        className="block font-reading text-xl font-semibold leading-snug"
      >
        Get a short weekly summary of what&apos;s been posted here.
      </label>
      {!data && (
        <form onSubmit={handleSubmit} className="flex max-w-md gap-2">
          <Input
            id="subscribe-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            aria-describedby="subscribe-status"
            className="h-11.5 flex-1"
          />
          <Button type="submit" disabled={isPending} className="h-11.5 px-5">
            {isPending ? "Sending…" : "Follow"}
          </Button>
        </form>
      )}
      <p
        id="subscribe-status"
        role="status"
        className={error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}
      >
        {error
          ? "That didn't go through. Please try again."
          : (data?.message ?? "No tracking. Unsubscribe anytime.")}
      </p>
    </section>
  )
}
