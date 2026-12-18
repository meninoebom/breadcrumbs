import { describe, expect, it } from "vitest"
import type { ThemePublic } from "../types"
import { draftQueue, themeExcerpt, themesInView } from "../writer-themes"

function theme(id: number, overrides: Partial<ThemePublic> = {}): ThemePublic {
  return {
    id,
    body_md: `Theme ${id}`,
    visibility: "draft",
    image_url: null,
    created_at: `2026-01-${String(id).padStart(2, "0")}T00:00:00`,
    updated_at: null,
    tags: [],
    ...overrides,
  }
}

const newestFirst = [theme(9), theme(6), theme(3)]

describe("themesInView", () => {
  const draft = theme(1, { image_url: "x", tags: [{ id: 1, name: "ai" }] })
  const bare = theme(2, { visibility: "published" })
  it.each([
    ["drafts", [1]],
    ["no-image", [2]],
    ["untagged", [2]],
    ["all", [1, 2]],
  ] as const)("%s", (view, ids) => {
    expect(themesInView([draft, bare], view).map((t) => t.id)).toEqual(ids)
  })
})

describe("draftQueue", () => {
  it("gives the neighbors of a draft in the middle", () => {
    expect(draftQueue(newestFirst, theme(6))).toEqual({
      position: 2,
      total: 3,
      previousId: 9,
      nextId: 3,
    })
  })

  it("wraps from the oldest draft back to the newest", () => {
    expect(draftQueue(newestFirst, theme(3)).nextId).toBe(9)
    expect(draftQueue(newestFirst, theme(9)).previousId).toBe(3)
  })

  it("continues from the same place after a draft is published", () => {
    const published = theme(6, { visibility: "published" })
    expect(draftQueue([theme(9), published, theme(3)], published)).toEqual({
      position: null,
      total: 2,
      previousId: 9,
      nextId: 3,
    })
  })

  it("has nowhere to go when it is the only draft", () => {
    expect(draftQueue([theme(1)], theme(1))).toEqual({
      position: 1,
      total: 1,
      previousId: null,
      nextId: null,
    })
  })
})

describe("themeExcerpt", () => {
  it("shows the text without markdown syntax", () => {
    expect(
      themeExcerpt(
        theme(1, {
          body_md: "> On *Clara* and [the **Sun**](https://x.co/a_b)\n\n![](i.png)snake_case stays",
        }),
      ),
    ).toBe("On Clara and the Sun snake_case stays")
  })
})
