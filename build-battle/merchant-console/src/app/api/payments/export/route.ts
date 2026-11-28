import { GENERATED_AT } from "@/data/generate"
import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import {
  exportFilename,
  orderingParamsOnly,
  parseExportColumns,
  parseExportScope,
  toCsv,
} from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

/**
 * Exports the payments table as CSV (NWP-101).
 *
 * - `columns`: comma-separated, checked against EXPORT_COLUMNS. Missing means
 *   every column except the card last four.
 * - `scope`: `filtered` (default) honors the active filters; `all` drops them
 *   and keeps only the sort.
 *
 * Rows come from the one query builder, unpaginated, so the file holds every
 * matching payment rather than the page on screen.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const columns = parseExportColumns(params.get("columns"))
  if (!columns.ok) return badRequest(columns.message)

  const scope = parseExportScope(params.get("scope"))
  if (!scope.ok) return badRequest(scope.message)

  const filters =
    scope.value === "all"
      ? parseFilters(orderingParamsOnly(params))
      : parseFilters(params)

  const rows = sortPayments(
    filterPayments(filters),
    filters.sort,
    filters.direction,
  )

  const filename = exportFilename({
    scope: scope.value,
    status: filters.status,
    date: GENERATED_AT,
  })

  return new Response(toCsv(rows, columns.value), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  })
}

function badRequest(message: string) {
  return NextResponse.json({ error: { message } }, { status: 400 })
}
