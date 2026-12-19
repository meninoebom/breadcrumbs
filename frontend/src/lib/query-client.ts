import { QueryClient } from "@tanstack/react-query"
import { ApiError } from "./api"

const MAX_RETRIES = 3
const HALF_HOUR = 30 * 60 * 1000

export function shouldRetry(failureCount: number, error: Error): boolean {
  if (error instanceof ApiError && error.status < 500) return false
  return failureCount < MAX_RETRIES
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetry,
      // Back can only restore scroll if the feed renders at full height at once, from cache.
      gcTime: HALF_HOUR,
    },
  },
})
