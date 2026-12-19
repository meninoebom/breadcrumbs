import { useQuery } from "@tanstack/react-query"
import { fetchDigestFailures } from "@/lib/api"

export function useDigestFailures() {
  const { data = [], error } = useQuery({
    queryKey: ["digests", "failures"],
    queryFn: fetchDigestFailures,
  })
  return { failures: data, error }
}
