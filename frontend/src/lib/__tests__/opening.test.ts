import { describe, expect, it } from "vitest"
import { openingLength, splitOpening } from "../opening"

describe("splitOpening", () => {
  it("keeps a one-paragraph theme whole", () => {
    expect(splitOpening("A thought.\nSame thought.")).toEqual({
      opening: "A thought.\nSame thought.",
      rest: "",
    })
  })

  it("leaves every later paragraph in the rest", () => {
    expect(splitOpening("One.\n\nTwo.\n \nThree.")).toEqual({
      opening: "One.",
      rest: "Two.\n\nThree.",
    })
  })
})

describe("openingLength", () => {
  it.each([
    [129, "short"],
    [130, "medium"],
    [329, "medium"],
    [330, "long"],
    [599, "long"],
    [600, "extended"],
  ])("sizes %i characters as %s", (length, expected) => {
    expect(openingLength("a".repeat(length))).toBe(expected)
  })

  it("does not count a link's address", () => {
    expect(openingLength(`[Naur](https://example.com/${"a".repeat(200)})`)).toBe("short")
  })
})
