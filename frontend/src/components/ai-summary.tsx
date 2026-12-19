import Markdown from "react-markdown"
import type { DigestPublic } from "@/lib/types"

function formatPeriod({ digest_type, period_start, period_end }: DigestPublic): string {
  if (digest_type === "monthly") {
    return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(
      new Date(`${period_start}T00:00:00`),
    )
  }
  const format = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" })
  const [start, end] = [period_start, period_end].map((day) =>
    format.format(new Date(`${day}T00:00:00`)),
  )
  return `${start} to ${end}`
}

export function AiSummary({ digest }: { digest: DigestPublic }) {
  return (
    <section className="space-y-2 border-t pt-6">
      <h2 className="text-[0.9375rem] font-semibold">Summary written by AI</h2>
      <p className="text-sm text-muted-foreground">{formatPeriod(digest)}</p>
      <div className="max-w-150 space-y-3 leading-relaxed text-foreground/80">
        <Markdown>{digest.summary_md}</Markdown>
      </div>
    </section>
  )
}
