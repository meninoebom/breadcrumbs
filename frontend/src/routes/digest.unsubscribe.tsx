import { createFileRoute } from "@tanstack/react-router"
import { EmailLinkPage } from "@/components/email-link-page"
import { unsubscribe } from "@/lib/api"

export const Route = createFileRoute("/digest/unsubscribe")({
  component: UnsubscribePage,
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search.token === "string" ? search.token : "",
  }),
})

function UnsubscribePage() {
  const { token } = Route.useSearch()
  return (
    <EmailLinkPage
      token={token}
      question="Stop getting summaries from crumb.blog?"
      action="Unsubscribe"
      onAction={unsubscribe}
    />
  )
}
