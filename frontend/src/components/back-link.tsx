import { Link, useRouter, useRouterState } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"

declare module "@tanstack/react-router" {
  interface HistoryState {
    fromFeed?: boolean
  }
}

export function BackLink() {
  const router = useRouter()
  const fromFeed = useRouterState({ select: (s) => s.location.state.fromFeed })

  return (
    <Link
      to="/"
      onClick={(e) => {
        const opensNewTab = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey
        if (!fromFeed || opensNewTab) return
        e.preventDefault()
        router.history.back()
      }}
      className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground md:min-h-0"
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      Back to feed
    </Link>
  )
}
