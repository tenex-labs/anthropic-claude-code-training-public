import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import { PaymentFilters } from "@/data/types"
import {
  ExportScope,
  exportFilename,
  parseExportColumns,
  parseExportScope,
  toCsv,
} from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

/**
 * Exports the payments table as CSV (NWP-101).
 *
 * Query parameters, all validated before use:
 * - `columns`: comma-separated names from EXPORT_COLUMNS, in the order wanted.
 *   Missing means the default set, which leaves out the card last four.
 * - `scope`: `current` (the filters in the rest of the query, the default)
 *   or `all` (every payment).
 * - the usual payment filters, read by `parseFilters`.
 *
 * Every matching row is exported, not one page: the query builder runs
 * without `paginate`.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const columns = parseExportColumns(params.get("columns"))
  if (!columns.ok) return badRequest(columns.error)

  const scope = parseExportScope(params.get("scope"))
  if (!scope.ok) return badRequest(scope.error)

  const parsed = parseFilters(params)
  // "All payments" still goes through the one query builder, with no filters.
  const filters: PaymentFilters =
    scope.value === "all"
      ? { sort: parsed.sort, direction: parsed.direction }
      : parsed

  const rows = sortPayments(filterPayments(filters), filters.sort, filters.direction)

  return new Response(toCsv(rows, columns.value), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${exportFilename(
        new Date(),
        scopeLabel(scope.value, parsed),
      )}"`,
    },
  })
}

/**
 * The filename label, built only from validated values: `all`, an allowlisted
 * status such as `disputed`, or `filtered` for a merchant, search or date filter.
 */
function scopeLabel(scope: ExportScope, filters: PaymentFilters): string {
  if (scope === "all") return "all"
  if (filters.status && filters.status !== "all") return filters.status
  if (filters.merchantId || filters.search || filters.from || filters.to) {
    return "filtered"
  }
  return "all"
}

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 })
}
