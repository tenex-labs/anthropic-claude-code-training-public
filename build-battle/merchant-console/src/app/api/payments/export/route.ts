import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import { PaymentFilters } from "@/data/types"
import { exportFilename, parseExportColumns, toCsv } from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

/**
 * Exports the payments table as CSV.
 *
 * Query parameters, all validated here before they reach the query builder,
 * the serializer, or the filename:
 * - the usual payment filters, parsed by `parseFilters`
 * - `scope`: `filter` (default) exports what the filters match; `all`
 *   ignores them and exports every payment
 * - `columns`: comma-separated, checked against EXPORT_COLUMNS; omitted
 *   means the defaults, which leave out the card last four
 *
 * Rows come from the same builder behind `GET /api/payments`, unpaginated,
 * so the file holds every matching row rather than the page on screen.
 */

const SCOPES = ["filter", "all"] as const
type Scope = (typeof SCOPES)[number]

function badRequest(message: string) {
  return NextResponse.json({ error: { message } }, { status: 400 })
}

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const rawScope = params.get("scope") ?? "filter"
  if (!(SCOPES as readonly string[]).includes(rawScope)) {
    return badRequest("Scope must be either the current filter or all payments.")
  }
  const scope = rawScope as Scope

  const columns = parseExportColumns(params.get("columns"))
  if (!columns.ok) return badRequest(columns.message)

  const parsed = parseFilters(params)
  const filters: PaymentFilters =
    scope === "all"
      ? { status: "all", sort: parsed.sort, direction: parsed.direction }
      : parsed

  const rows = sortPayments(
    filterPayments(filters),
    filters.sort,
    filters.direction,
  )

  // The label is built only from allowlisted values: the scope, or a status
  // that parseFilters has already checked.
  const label =
    scope === "all"
      ? "all"
      : filters.status && filters.status !== "all"
        ? filters.status
        : "filtered"

  return new Response(toCsv(rows, columns.columns), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${exportFilename(new Date(), label)}"`,
    },
  })
}
