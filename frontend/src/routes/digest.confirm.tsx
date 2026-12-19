import { createFileRoute } from "@tanstack/react-router"
import { EmailLinkPage } from "@/components/email-link-page"
import { confirmSubscription } from "@/lib/api"

export const Route = createFileRoute("/digest/confirm")({
  component: ConfirmPage,
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search.token === "string" ? search.token : "",
  }),
})

function ConfirmPage() {
  const { token } = Route.useSearch()
  return (
    <EmailLinkPage
      token={token}
      question="Get the summaries from crumb.blog by email?"
      action="Yes, sign me up"
      onAction={confirmSubscription}
    />
  )
}
