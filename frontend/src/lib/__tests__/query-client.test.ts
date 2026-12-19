import { describe, expect, it } from "vitest"
import { ApiError } from "../api"
import { shouldRetry } from "../query-client"

describe("shouldRetry", () => {
  it("gives up at once when the server says the request is wrong", () => {
    expect(shouldRetry(0, new ApiError("gone", 404))).toBe(false)
  })

  it.each([
    ["a server error", new ApiError("down", 500)],
    ["a lost connection", new Error("offline")],
  ])("retries %s three times", (_, error) => {
    expect(shouldRetry(2, error)).toBe(true)
    expect(shouldRetry(3, error)).toBe(false)
  })
})
