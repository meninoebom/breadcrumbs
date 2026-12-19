import { Link, useRouter, useRouterState } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"

declare module "@tanstack/react-router" {
  interface HistoryState {
    feedDepth?: number
  }
}

export function BackLink() {
  const router = useRouter()
  const feedDepth = useRouterState({ select: (s) => s.location.state.feedDepth })

  return (
    <Link
      to="/"
      onClick={(e) => {
        const opensNewTab = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey
        if (!feedDepth || opensNewTab) return
        e.preventDefault()
        router.history.go(-feedDepth)
      }}
      className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground md:min-h-0"
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      Back to feed
    </Link>
  )
}
