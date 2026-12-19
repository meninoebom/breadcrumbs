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

  it("uses a leading heading without its marker", () => {
    expect(splitOpening("## Title\nText.")).toEqual({ opening: "Title", rest: "Text." })
  })

  it.each([
    ["a list", "- a\n- b\n\nText."],
    ["a numbered list", "1. a\n2. b"],
    ["a quote", "> Said.\n\nText."],
    ["a code block", "```\na\n\nb\n```"],
    ["an image", "![](x.png)\n\nText."],
    ["link definitions", "See [it][p].\n\n[p]: https://example.com"],
  ])("does not cut a theme with %s", (_, body) => {
    expect(splitOpening(body)).toEqual({ opening: "", rest: body })
  })

  it("treats emphasis at the start as an ordinary paragraph", () => {
    expect(splitOpening("**Bold** start.").opening).toBe("**Bold** start.")
    expect(splitOpening("*Title* is good.").opening).toBe("*Title* is good.")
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
