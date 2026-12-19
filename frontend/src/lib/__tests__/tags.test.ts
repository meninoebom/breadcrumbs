import { describe, expect, it } from "vitest"
import { matchingTags, sortTags, subjectTags } from "../tags"
import type { TagWithCount } from "../types"

const names = (tags: TagWithCount[]) => tags.map((t) => t.name)

const tags: TagWithCount[] = [
  "zen", "ai", "music", "dance", "chess", "go", "labor", "film", "bernardo-kastrup", "race",
].map((name, i) => ({ id: i + 1, name, theme_count: i }))

describe("subjectTags", () => {
  it("keeps the writer's order and stops at eight", () => {
    expect(names(subjectTags(tags))).toEqual([
      "zen", "ai", "music", "dance", "chess", "go", "labor", "film",
    ])
  })

  it("leaves the list alone when the active tag is already in it", () => {
    expect(subjectTags(tags, "film")).toEqual(subjectTags(tags))
  })

  it("puts an active tag from outside the list first", () => {
    expect(names(subjectTags(tags, "bernardo-kastrup"))).toEqual([
      "bernardo-kastrup", "zen", "ai", "music", "dance", "chess", "go", "labor", "film",
    ])
  })

  it("ignores an active tag that does not exist", () => {
    expect(subjectTags(tags, "nope")).toEqual(subjectTags(tags))
  })
})

describe("matchingTags", () => {
  it.each(["kastrup", "Bernardo Kastrup", " bernardo "])("finds %j", (text) => {
    expect(names(matchingTags(tags, text))).toEqual(["bernardo-kastrup"])
  })
})

describe("sortTags", () => {
  const some = [
    { id: 1, name: "music", theme_count: 2 },
    { id: 2, name: "dance", theme_count: 2 },
    { id: 3, name: "zen", theme_count: 5 },
  ]
  it.each([
    ["custom", ["music", "dance", "zen"]],
    ["alpha", ["dance", "music", "zen"]],
    ["usage", ["zen", "dance", "music"]],
  ] as const)("%s", (sort, expected) => {
    expect(names(sortTags(some, sort))).toEqual(expected)
  })
})
