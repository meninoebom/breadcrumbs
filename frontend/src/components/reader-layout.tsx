import type { ReactNode } from "react"
import { TagBar } from "@/components/tag-bar"

interface ReaderLayoutProps {
  activeTag?: string
  children: ReactNode
}

export function ReaderLayout({ activeTag, children }: ReaderLayoutProps) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:gap-12 lg:gap-22">
      <div className="-mx-5 -mt-6 border-b px-5 md:hidden">
        <TagBar activeTag={activeTag} horizontal />
      </div>
      <aside className="sticky top-8 hidden w-45 shrink-0 self-start md:block">
        <TagBar activeTag={activeTag} />
      </aside>
      <div id="feed" tabIndex={-1} className="min-w-0 max-w-185 flex-1 outline-none">
        {children}
      </div>
    </div>
  )
}
