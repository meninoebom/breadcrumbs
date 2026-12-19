/**
 * API response types for the Breadcrumbs backend.
 *
 * These are intentional subsets of what the API returns — we only
 * declare the fields we consume on the frontend. If a new feature
 * needs additional fields, add them here.
 */

export interface TagPublic {
  id: number
  name: string
}

export type Visibility = "draft" | "published"

export interface ThemePublic {
  id: number
  body_md: string
  visibility: Visibility
  image_url: string | null
  created_at: string
  updated_at: string | null
  tags: TagPublic[]
}

export interface ThemeNeighbors {
  newer: ThemePublic | null
  older: ThemePublic | null
}

export interface BreadcrumbPublic {
  id: number
  body_md: string
  created_at: string
  updated_at: string | null
  parent_id: number | null
}

export interface TagWithCount extends TagPublic {
  theme_count: number
}

/** Search params for the index route. Shared across components that link to "/". */
export interface StreamSearch {
  tag?: string
  q?: string
  /** Comma-separated YYYY-MM keys of expanded past months. */
  open?: string
}

/** Input for POST /themes */
export interface ThemeCreateInput {
  body_md: string
  visibility?: Visibility
  tags?: { name: string }[]
}

/** Input for PUT /themes/{id} — all fields optional (partial update). image_url is set/cleared via dedicated endpoints. */
export interface ThemeUpdateInput {
  body_md?: string
  visibility?: Visibility
  tags?: { name: string }[]
}

/** Response from POST /themes/{id}/generate-image */
export interface GenerateImageResponse {
  prompt: string
  candidates: string[]
}

/** Input for POST breadcrumbs */
export interface BreadcrumbInput {
  body_md: string
  parent_id?: number
}

export type DigestType = "weekly" | "monthly"

/** Digest (weekly or monthly) */
export interface DigestPublic {
  id: number
  title: string
  summary_md: string
  digest_type: DigestType
  period_start: string
  period_end: string
  status: "draft" | "published" | "sent"
  sent_at: string | null
  created_at: string
}

export type DigestFailure = Pick<
  DigestPublic,
  "digest_type" | "period_start" | "period_end"
> & { error: string }

/** A past calendar month rendered collapsed in the feed. */
export interface MonthSummary {
  year: number
  month: number // 1-12
  theme_count: number
  monthly_digest: DigestPublic | null
}
