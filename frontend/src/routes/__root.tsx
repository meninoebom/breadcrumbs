import React from "react"
import {
  createRootRoute,
  Link,
  Outlet,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router"
import { QueryClientProvider } from "@tanstack/react-query"
import { Search, PenLine, LogOut, Plus } from "lucide-react"
import type { StreamSearch } from "@/lib/types"
import { useDigestFailures } from "@/hooks/use-digest-failures"
import { isAuthenticated, logout } from "@/lib/auth"
import { queryClient } from "@/lib/query-client"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

const TanStackRouterDevtools = import.meta.env.PROD
  ? () => null
  : React.lazy(() =>
      import("@tanstack/router-devtools").then((res) => ({
        default: res.TanStackRouterDevtools,
      })),
    )

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
  errorComponent: ({ error }) => (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-8">
      <div className="max-w-md space-y-4">
        <h1 className="text-xl font-bold">Something went wrong</h1>
        <p>This page couldn&apos;t be shown. Reloading usually fixes it.</p>
        <Button onClick={() => window.location.reload()}>Reload the page</Button>
        {import.meta.env.DEV && (
          <pre className="text-sm bg-muted p-4 rounded overflow-auto">
            {error.message}
          </pre>
        )}
      </div>
    </div>
  ),
})

function NotFound() {
  return (
    <div className="space-y-4 py-12 text-center">
      <h1 className="text-xl font-semibold">There is no path here.</h1>
      <p className="text-muted-foreground">
        This page doesn&apos;t exist, or it has moved.
      </p>
      <Link
        to="/"
        search={{}}
        className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
      >
        Go to the feed
      </Link>
    </div>
  )
}

function SkipLink() {
  return (
    <a
      href="#main"
      onClick={(e) => {
        e.preventDefault()
        const target =
          document.getElementById("feed") ?? document.getElementById("main")
        target?.focus()
      }}
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-foreground focus:px-4 focus:py-2 focus:text-sm focus:text-background"
    >
      Skip to content
    </a>
  )
}

function SearchBar() {
  const navigate = useNavigate()
  const currentQ = useRouterState({
    select: (s) => {
      const search = s.location.search as Record<string, unknown>
      return typeof search?.q === "string" ? search.q : ""
    },
  })

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const raw = new FormData(e.currentTarget).get("q")
    const q = typeof raw === "string" ? raw.trim() : ""
    navigate({
      to: "/",
      search: (prev: StreamSearch) => ({
        tag: prev.tag,
        q: q || undefined,
      }),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="relative flex-1 md:flex-initial">
      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
      <input
        key={currentQ}
        name="q"
        type="search"
        aria-label="Search breadcrumbs"
        defaultValue={currentQ}
        placeholder="Search..."
        className="h-11 w-full rounded-md border bg-background pl-8 pr-3 text-base md:h-8 md:w-48 md:text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
      />
    </form>
  )
}

function LogOutButton() {
  return (
    <button
      type="button"
      aria-label="Log out"
      title="Log out"
      onClick={() => {
        logout()
        window.location.href = "/"
      }}
      className="inline-flex items-center p-2 -m-2 text-muted-foreground hover:text-foreground"
    >
      <LogOut className="size-4" />
    </button>
  )
}

const WRITER_LINK =
  "text-sm text-muted-foreground hover:text-foreground no-underline py-2"

function WriterNav() {
  const onDigests = useRouterState({
    select: (s) => s.location.pathname.startsWith("/writer/digests"),
  })
  const failureCount = useDigestFailures().failures.length

  return (
    <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-1">
      <Link
        to="/"
        search={{}}
        className="mr-auto text-xl font-bold text-foreground no-underline md:mr-3"
      >
        Breadcrumbs
      </Link>
      <nav
        aria-label="Writer"
        className="order-last flex w-full items-center gap-5 md:order-none md:mr-auto md:w-auto"
      >
        <Link
          to="/writer"
          className={cn(WRITER_LINK, !onDigests && "font-medium text-foreground")}
        >
          Themes
        </Link>
        <Link
          to="/writer/digests"
          className={cn(WRITER_LINK, onDigests && "font-medium text-foreground")}
        >
          Digests
          {failureCount > 0 && (
            <span className="ml-1.5 font-medium text-destructive">
              {failureCount} failed
            </span>
          )}
        </Link>
        <Link to="/" search={{}} className={cn(WRITER_LINK, "ml-auto md:ml-0")}>
          View site
        </Link>
      </nav>
      <LogOutButton />
      <Button size="sm" asChild>
        <Link to="/writer/themes/new" className="no-underline">
          <Plus className="size-4" />
          New theme
        </Link>
      </Button>
    </div>
  )
}

const READER_LINK =
  "inline-flex min-h-11 items-center gap-1.5 px-1 text-sm text-muted-foreground hover:text-foreground no-underline md:min-h-8"

function ReaderNav() {
  const onFeed = useRouterState({ select: (s) => s.location.pathname === "/" })
  const SiteName = onFeed ? "h1" : "div"

  return (
    <div className="mx-auto flex max-w-280 flex-col gap-2 md:flex-row md:items-end md:justify-between md:px-12">
      <div>
        <SiteName>
          <Link
            to="/"
            search={{}}
            className="font-reading text-[1.625rem] leading-tight font-bold no-underline text-foreground md:text-3xl"
          >
            Breadcrumbs
          </Link>
        </SiteName>
        <p className="font-reading italic text-muted-foreground">
          Traveler, there is no path. The path is made by walking.
        </p>
      </div>
      <div className="flex items-center gap-3 w-full md:w-auto">
        <SearchBar />
        <Link
          to="/about"
          className={READER_LINK}
        >
          About Brandon
        </Link>
        {isAuthenticated() ? (
          <>
            <Link
              to="/writer"
              className={READER_LINK}
            >
              <PenLine className="size-4" />
              Write
            </Link>
            <LogOutButton />
          </>
        ) : (
          <Link
            to="/login"
            className={READER_LINK}
          >
            Login
          </Link>
        )}
      </div>
    </div>
  )
}

function RootLayout() {
  const isWriterRoute = useRouterState({
    select: (s) => s.location.pathname.startsWith("/writer"),
  })

  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen bg-background text-foreground">
        <SkipLink />
        <header
          className={cn("border-b", isWriterRoute ? "px-4 py-3 md:px-6" : "px-5 py-4 md:px-0 md:py-7")}
        >
          {isWriterRoute ? <WriterNav /> : <ReaderNav />}
        </header>
        {isWriterRoute ? (
          <main id="main" tabIndex={-1} className="px-4 py-6 outline-none md:px-6">
            <div className="mx-auto max-w-5xl">
              <Outlet />
            </div>
          </main>
        ) : (
          <main
            id="main"
            tabIndex={-1}
            className="mx-auto max-w-280 outline-none px-5 py-6 md:px-12 md:py-14"
          >
            <Outlet />
          </main>
        )}
      </div>
      <React.Suspense>
        <TanStackRouterDevtools position="bottom-right" />
      </React.Suspense>
    </QueryClientProvider>
  )
}
