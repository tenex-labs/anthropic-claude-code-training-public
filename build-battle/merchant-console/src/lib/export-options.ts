import type { PaymentFilters } from "@/data/types"

/**
 * The payments export's options (NWP-101): which columns, which scope, what
 * the file is called, and the link that asks for it.
 *
 * This module has no runtime imports on purpose. The export dialog runs in the
 * browser and needs these; the serializer in `csv.ts` needs data modules and
 * stays on the server.
 *
 * Columns and scope arrive from the client, so the route checks them here
 * against allowlists before they reach the serializer or the filename. The
 * card last four is off unless asked for, because these files often go
 * straight to a merchant.
 */

export const EXPORT_COLUMNS = [
  "id",
  "created_at",
  "merchant",
  "description",
  "status",
  "method",
  "card_brand",
  "last4",
  "amount",
  "currency",
] as const

export type ExportColumn = (typeof EXPORT_COLUMNS)[number]

/** What ships when the client does not choose: everything but the card last four. */
export const DEFAULT_EXPORT_COLUMNS: readonly ExportColumn[] =
  EXPORT_COLUMNS.filter((column) => column !== "last4")

export const EXPORT_SCOPES = ["filtered", "all"] as const
export type ExportScope = (typeof EXPORT_SCOPES)[number]

type Parsed<T> = { ok: true; value: T } | { ok: false; message: string }

/**
 * Parses the `columns` parameter: a comma-separated list of column names.
 * Missing means the defaults. Order is kept, duplicates are dropped, and an
 * empty list or any name outside EXPORT_COLUMNS is rejected.
 */
export function parseExportColumns(raw: string | null): Parsed<ExportColumn[]> {
  if (raw === null) return { ok: true, value: [...DEFAULT_EXPORT_COLUMNS] }

  const requested = raw
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
  if (requested.length === 0) {
    return { ok: false, message: "Choose at least one column to export." }
  }

  const unknown = requested.filter(
    (name) => !EXPORT_COLUMNS.includes(name as ExportColumn),
  )
  if (unknown.length > 0) {
    return {
      ok: false,
      message: `Unknown export column: ${unknown.join(", ")}`,
    }
  }

  return { ok: true, value: [...new Set(requested)] as ExportColumn[] }
}

/** Parses the `scope` parameter. Missing means the current filter. */
export function parseExportScope(raw: string | null): Parsed<ExportScope> {
  if (raw === null) return { ok: true, value: "filtered" }
  if (EXPORT_SCOPES.includes(raw as ExportScope)) {
    return { ok: true, value: raw as ExportScope }
  }
  return { ok: false, message: `Unknown export scope: ${raw}` }
}

/**
 * `payments-<label>-<UTC date>.csv`, where the label is "all", the status for
 * a status-filtered export, or "filtered" otherwise.
 *
 * `date` is required: callers pass `GENERATED_AT`, the app's "today", never
 * the wall clock. `status` is typed to the parseFilters allowlist so free
 * text cannot reach the Content-Disposition header.
 */
export function exportFilename({
  scope,
  status,
  date,
}: {
  scope: ExportScope
  status: PaymentFilters["status"]
  date: Date
}): string {
  const day = date.toISOString().slice(0, 10)
  const label =
    scope === "all" ? "all" : status && status !== "all" ? status : "filtered"
  return `payments-${label}-${day}.csv`
}

/** Query params that survive an "all payments" export: ordering, not filtering. */
const ORDERING_PARAMS = ["sort", "direction"] as const

/** Strips a query down to its ordering params. The route uses this for scope=all. */
export function orderingParamsOnly(params: URLSearchParams): URLSearchParams {
  const kept = new URLSearchParams()
  for (const key of ORDERING_PARAMS) {
    const value = params.get(key)
    if (value !== null) kept.set(key, value)
  }
  return kept
}

/**
 * The export link for the dialog's choices. `query` is the page's filter
 * query string. For "all" only the ordering params are kept, matching what
 * the route does with them. `page` is always dropped, since exports are not
 * paginated.
 */
export function buildExportHref(
  query: string,
  scope: ExportScope,
  columns: readonly ExportColumn[],
): string {
  const source = new URLSearchParams(query)
  const params = scope === "all" ? orderingParamsOnly(source) : source
  params.delete("page")
  params.set("scope", scope)
  params.set("columns", columns.join(","))
  return `/api/payments/export?${params.toString()}`
}
