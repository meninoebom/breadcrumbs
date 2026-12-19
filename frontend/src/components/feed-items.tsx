import { AiSummary } from "@/components/ai-summary"
import { ThemeSection } from "@/components/theme-section"
import type { FeedItem } from "@/lib/feed"

export function FeedItems({ items }: { items: FeedItem[] }) {
  return items.map((item) =>
    item.kind === "theme" ? (
      <ThemeSection key={item.key} theme={item.theme} />
    ) : (
      <AiSummary key={item.key} digest={item.digest} />
    ),
  )
}
