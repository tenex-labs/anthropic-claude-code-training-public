import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import { PaymentFilters } from "@/data/types"
import { exportFilename, parseExportColumns, toCsv } from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

const SCOPES = ["filter", "all"] as const
type Scope = (typeof SCOPES)[number]

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 })
}

/**
 * Exports the payments table as CSV (NWP-101).
 *
 * Query params, all validated here before use:
 * - `scope`: `filter` (default) honours the table's filters; `all` ignores them.
 * - `columns`: comma-separated names from EXPORT_COLUMNS, in output order.
 *   Absent means the defaults, which leave out the card last four.
 * - the usual filter params, read through `parseFilters`.
 *
 * Rows come from the shared query builder and are not paginated, so the file
 * holds every matching payment rather than the page on screen.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const rawScope = params.get("scope") ?? "filter"
  if (!SCOPES.includes(rawScope as Scope)) {
    return badRequest('Scope must be "filter" or "all".')
  }
  const scope = rawScope as Scope

  const parsed = parseExportColumns(params.get("columns"))
  if (!parsed.ok) return badRequest(parsed.error)

  const requested = parseFilters(params)
  const filters: PaymentFilters =
    scope === "all"
      ? { status: "all", sort: requested.sort, direction: requested.direction }
      : requested

  const rows = sortPayments(
    filterPayments(filters),
    filters.sort,
    filters.direction,
  )

  // Only allowlisted values reach the filename: the scope, or a validated status.
  const label =
    scope === "all"
      ? "all"
      : filters.status && filters.status !== "all"
        ? filters.status
        : "filtered"

  return new Response(toCsv(rows, parsed.columns), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${exportFilename(new Date(), label)}"`,
    },
  })
}
