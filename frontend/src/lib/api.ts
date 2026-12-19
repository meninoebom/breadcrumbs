import { clearToken, getToken } from "./auth"
import type {
  BreadcrumbInput,
  BreadcrumbPublic,
  DigestFailure,
  DigestPublic,
  DigestType,
  GenerateImageResponse,
  MonthSummary,
  TagWithCount,
  ThemeCreateInput,
  ThemeNeighbors,
  ThemePublic,
  ThemeUpdateInput,
  Visibility,
} from "./types"

/**
 * Query key conventions (consistent across Issues #10-12):
 *   Theme lists:  ["themes", { visibility?, tag?, q? }]
 *   Breadcrumbs:  ["themes", themeId, "breadcrumbs"]
 */

export interface ThemeSearchParams {
  visibility?: Visibility
  tag?: string
  q?: string
  since?: string // YYYY-MM-DD
  month?: string // YYYY-MM
  limit?: number
  offset?: number
}

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number, options?: ErrorOptions) {
    super(message, options)
    this.status = status
  }
}

const UNREACHABLE =
  "Couldn't reach Breadcrumbs. Check your connection and try again."

async function apiFetch<T>(url: string, label: string): Promise<T> {
  const token = getToken()
  let res: Response
  try {
    res = await fetch(
      url,
      token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
    )
  } catch (err) {
    throw new Error(UNREACHABLE, { cause: err })
  }
  if (!res.ok) {
    if (res.status === 401) {
      clearToken()
      window.location.href = "/login"
      throw new ApiError("Your session expired. Log in again.", 401)
    }
    let detail = ""
    try {
      const body = await res.json()
      detail =
        typeof body.detail === "string"
          ? body.detail
          : JSON.stringify(body.detail)
    } catch {
      // Response body wasn't JSON — status code is still useful
    }
    throw new ApiError(
      `Failed to fetch ${label} (${res.status})${detail ? `: ${detail}` : ""}`,
      res.status,
    )
  }
  return res.json()
}

function buildQueryString(
  params?: Record<string, string | number | undefined>,
): string {
  if (!params) return ""
  const searchParams = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) searchParams.set(key, String(value))
  }
  const qs = searchParams.toString()
  return qs ? `?${qs}` : ""
}

export function fetchThemes(
  params?: ThemeSearchParams,
): Promise<ThemePublic[]> {
  const url = `/api/themes${buildQueryString(params as Record<string, string | number | undefined>)}`
  return apiFetch(url, "themes")
}

export function fetchBreadcrumbs(
  themeId: number,
): Promise<BreadcrumbPublic[]> {
  return apiFetch(`/api/themes/${themeId}/breadcrumbs`, "breadcrumbs")
}

export function fetchTags(): Promise<TagWithCount[]> {
  return apiFetch("/api/tags", "tags")
}

export function fetchMonths(): Promise<MonthSummary[]> {
  return apiFetch("/api/months", "months")
}

// ---------------------------------------------------------------------------
// Mutation helper (POST / PUT / DELETE)
// ---------------------------------------------------------------------------

async function apiMutate<T = void>(
  url: string,
  { method, body, label }: { method: string; body?: unknown; label: string },
): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {}
  if (body) headers["Content-Type"] = "application/json"
  if (token) headers["Authorization"] = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(url, {
      method,
      headers: Object.keys(headers).length ? headers : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch (err) {
    throw new Error(UNREACHABLE, { cause: err })
  }
  if (!res.ok) {
    if (res.status === 401) {
      clearToken()
      window.location.href = "/login"
      throw new Error("Your session expired. Log in again.")
    }
    let detail = ""
    try {
      const b = await res.json()
      detail = typeof b.detail === "string" ? b.detail : JSON.stringify(b.detail)
    } catch {
      // Response body wasn't JSON
    }
    throw new ApiError(
      `Failed to ${label} (${res.status})${detail ? `: ${detail}` : ""}`,
      res.status,
    )
  }
  if (res.status === 204) return undefined as T
  return res.json()
}

// ---------------------------------------------------------------------------
// Single-theme fetch
// ---------------------------------------------------------------------------

export function fetchTheme(themeId: number): Promise<ThemePublic> {
  return apiFetch(`/api/themes/${themeId}`, "theme")
}

export function fetchThemeNeighbors(themeId: number): Promise<ThemeNeighbors> {
  return apiFetch(`/api/themes/${themeId}/neighbors`, "nearby themes")
}

// ---------------------------------------------------------------------------
// Theme mutations
// ---------------------------------------------------------------------------

export function createTheme(data: ThemeCreateInput): Promise<ThemePublic> {
  return apiMutate("/api/themes", {
    method: "POST",
    body: data,
    label: "create theme",
  })
}

export function updateTheme(
  themeId: number,
  data: ThemeUpdateInput,
): Promise<ThemePublic> {
  return apiMutate(`/api/themes/${themeId}`, {
    method: "PUT",
    body: data,
    label: "update theme",
  })
}

export function deleteTheme(themeId: number): Promise<void> {
  return apiMutate(`/api/themes/${themeId}`, {
    method: "DELETE",
    label: "delete theme",
  })
}

export function generateThemeImage(themeId: number): Promise<GenerateImageResponse> {
  return apiMutate(`/api/themes/${themeId}/generate-image`, {
    method: "POST",
    label: "generate theme image",
  })
}

export function commitThemeImage(
  themeId: number,
  sourceUrl: string,
): Promise<ThemePublic> {
  return apiMutate(`/api/themes/${themeId}/image`, {
    method: "POST",
    body: { source_url: sourceUrl },
    label: "commit theme image",
  })
}

export function clearThemeImage(themeId: number): Promise<ThemePublic> {
  return apiMutate(`/api/themes/${themeId}/image`, {
    method: "DELETE",
    label: "clear theme image",
  })
}

// ---------------------------------------------------------------------------
// Breadcrumb mutations
// ---------------------------------------------------------------------------

export function createBreadcrumb(
  themeId: number,
  data: BreadcrumbInput,
): Promise<BreadcrumbPublic> {
  return apiMutate(`/api/themes/${themeId}/breadcrumbs`, {
    method: "POST",
    body: data,
    label: "create breadcrumb",
  })
}

export function updateBreadcrumb(
  themeId: number,
  breadcrumbId: number,
  data: BreadcrumbInput,
): Promise<BreadcrumbPublic> {
  return apiMutate(`/api/themes/${themeId}/breadcrumbs/${breadcrumbId}`, {
    method: "PUT",
    body: data,
    label: "update breadcrumb",
  })
}

export function deleteBreadcrumb(
  themeId: number,
  breadcrumbId: number,
): Promise<void> {
  return apiMutate(`/api/themes/${themeId}/breadcrumbs/${breadcrumbId}`, {
    method: "DELETE",
    label: "delete breadcrumb",
  })
}

// ---------------------------------------------------------------------------
// Weekly digests
// ---------------------------------------------------------------------------

export function fetchDigests(params?: {
  limit?: number
  offset?: number
}): Promise<DigestPublic[]> {
  const url = `/api/digests${buildQueryString(params as Record<string, string | number | undefined>)}`
  return apiFetch(url, "digests")
}

export function fetchDigest(digestId: number): Promise<DigestPublic> {
  return apiFetch(`/api/digests/${digestId}`, "digest")
}

export function fetchAllDigests(): Promise<DigestPublic[]> {
  return apiFetch("/api/digests/admin", "digests (admin)")
}

export function fetchDigestFailures(): Promise<DigestFailure[]> {
  return apiFetch("/api/digests/failures", "failed digests")
}

export interface DigestRequest {
  digest_type: DigestType
  period_start?: string
  period_end?: string
}

export function generateDigest({
  digest_type,
  period_start,
  period_end,
}: DigestRequest): Promise<DigestPublic> {
  const query = buildQueryString({ digest_type, period_start, period_end })
  return apiMutate(`/api/digests/generate${query}`, {
    method: "POST",
    label: "generate digest",
  })
}

export function publishDigest(digestId: number): Promise<DigestPublic> {
  return apiMutate(`/api/digests/${digestId}/publish`, {
    method: "POST",
    label: "publish digest",
  })
}

export function sendDigest(digestId: number): Promise<{ sent: number; failed: number; skipped: number }> {
  return apiMutate(`/api/digests/${digestId}/send`, {
    method: "POST",
    label: "send digest",
  })
}

// ---------------------------------------------------------------------------
// Image uploads
// ---------------------------------------------------------------------------

export async function uploadImage(file: File): Promise<{ url: string }> {
  const token = getToken()
  const formData = new FormData()
  formData.append("file", file)

  let res: Response
  try {
    res = await fetch("/api/uploads", {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    })
  } catch (err) {
    throw new Error(UNREACHABLE, { cause: err })
  }
  if (!res.ok) {
    if (res.status === 401) {
      clearToken()
      window.location.href = "/login"
      throw new Error("Your session expired. Log in again.")
    }
    let detail = ""
    try {
      const b = await res.json()
      detail = typeof b.detail === "string" ? b.detail : JSON.stringify(b.detail)
    } catch {
      // Response body wasn't JSON
    }
    throw new Error(`Failed to upload image (${res.status})${detail ? `: ${detail}` : ""}`)
  }
  return res.json()
}

export function suggestTags(themeId: number): Promise<{ tags: string[] }> {
  return apiMutate(`/api/themes/${themeId}/suggest-tags`, {
    method: "POST",
    label: "suggest tags",
  })
}

export function reorderTags(tagIds: number[]): Promise<{ ok: boolean }> {
  return apiMutate("/api/tags/reorder", {
    method: "PATCH",
    body: { tag_ids: tagIds },
    label: "reorder tags",
  })
}

export function subscribe(email: string): Promise<{ message: string }> {
  return apiMutate("/api/subscribers/subscribe", {
    method: "POST",
    body: { email },
    label: "subscribe",
  })
}

export function confirmSubscription(token: string): Promise<{ message: string }> {
  return apiMutate(`/api/subscribers/confirm${buildQueryString({ token })}`, {
    method: "POST",
    label: "confirm",
  })
}

export function unsubscribe(token: string): Promise<{ message: string }> {
  return apiMutate(`/api/subscribers/unsubscribe${buildQueryString({ token })}`, {
    method: "POST",
    label: "unsubscribe",
  })
}

