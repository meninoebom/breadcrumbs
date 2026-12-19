import { useQuery } from "@tanstack/react-query"
import { fetchDigestFailures } from "@/lib/api"

export function useDigestFailures() {
  const { data } = useQuery({
    queryKey: ["digests", "failures"],
    queryFn: fetchDigestFailures,
  })
  return data ?? []
}
