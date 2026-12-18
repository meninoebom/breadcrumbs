import { createFileRoute, Outlet, redirect } from "@tanstack/react-router"
import { isAuthenticated } from "@/lib/auth"

export const Route = createFileRoute("/writer")({
  beforeLoad: () => {
    if (!isAuthenticated()) {
      throw redirect({ to: "/login" })
    }
  },
  component: Outlet,
})
