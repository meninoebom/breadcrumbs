import { describe, expect, it } from "vitest"
import { buildFeed, collapsedMonthOf } from "../feed"
import type { DigestPublic, ThemePublic } from "../types"

const theme = (id: number, day: string): ThemePublic => ({
  id,
  body_md: `Theme ${id}`,
  visibility: "published",
  image_url: null,
  created_at: `${day}T23:37:24.337376`,
  updated_at: null,
  tags: [],
})

const weekly = (id: number, start: string, end: string): DigestPublic => ({
  id,
  title: "",
  summary_md: "",
  digest_type: "weekly",
  period_start: start,
  period_end: end,
  status: "published",
  sent_at: null,
  created_at: `${end}T12:00:00.000000`,
})

const keys = (...args: Parameters<typeof buildFeed>) => buildFeed(...args).map((i) => i.key)

describe("buildFeed", () => {
  it("puts a week's summary after every theme from that week", () => {
    const themes = [theme(4, "2026-05-12"), theme(3, "2026-05-10"), theme(2, "2026-05-04"), theme(1, "2026-05-03")]
    expect(keys(themes, [weekly(9, "2026-05-04", "2026-05-10")])).toEqual([
      "theme-4", "theme-3", "theme-2", "summary-9", "theme-1",
    ])
  })

  it("keeps themes from the same day in the order they arrive", () => {
    expect(keys([theme(1, "2026-05-04"), theme(2, "2026-05-04")], [])).toEqual(["theme-1", "theme-2"])
  })

  it("leaves a week that starts in a collapsed month to that month", () => {
    const digests = [weekly(8, "2026-04-27", "2026-05-03"), weekly(9, "2026-05-04", "2026-05-10")]
    expect(keys([], digests, new Set(["2026-04"]))).toEqual(["summary-9"])
  })

  it("gives a week to the month it ends in when its first month has no themes", () => {
    const digest = weekly(8, "2026-03-30", "2026-04-05")
    const collapsed = new Set(["2026-04"])
    expect(keys([], [digest], collapsed)).toEqual([])
    expect(collapsedMonthOf(digest, collapsed)).toBe("2026-04")
  })
})
