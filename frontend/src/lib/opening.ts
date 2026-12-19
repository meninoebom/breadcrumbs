export interface Opening {
  opening: string
  rest: string
}

/** The first paragraph is the thought itself; anything after it is read at body size. */
export function splitOpening(bodyMd: string): Opening {
  const [opening, ...rest] = bodyMd.trim().split(/\n\s*\n/)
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
