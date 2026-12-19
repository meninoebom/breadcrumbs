export interface Opening {
  opening: string
  rest: string
}

const STARTS_WITH_BLOCK = /^(?:[-*+]\s|\d+[.)]\s|>|```|~~~|!\[|\||<|[-*_]{3})/
const LINK_DEFINITION = /^\[[^\]]+\]:\s/m

/**
 * The first paragraph or heading is the thought itself; anything after it is
 * read at body size. A theme that can't be cut there safely has no opening.
 */
export function splitOpening(bodyMd: string): Opening {
  const body = bodyMd.trim()
  if (STARTS_WITH_BLOCK.test(body) || LINK_DEFINITION.test(body)) {
    return { opening: "", rest: body }
  }
  const heading = body.match(/^#{1,6}\s+(.+)\n?/)
  if (heading) {
    return { opening: heading[1], rest: body.slice(heading[0].length).trim() }
  }
  const [opening, ...rest] = body.split(/\n\s*\n/)
  return { opening, rest: rest.join("\n\n") }
}

export type OpeningLength = "short" | "medium" | "long" | "extended"

export function openingLength(opening: string): OpeningLength {
  const visible = opening.replace(/\]\([^)]*\)/g, "]").length
  if (visible < 130) return "short"
  if (visible < 330) return "medium"
  if (visible < 600) return "long"
  return "extended"
}
