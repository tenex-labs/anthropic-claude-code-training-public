import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import {
  EXPORT_SCOPES,
  ExportScope,
  exportFilename,
  parseExportColumns,
  toCsv,
} from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

function badRequest(message: string) {
  return NextResponse.json({ message }, { status: 400 })
}

/**
 * Exports the payments table as CSV.
 *
 * `columns` (comma-separated) and `scope` ("filter" or "all") come from the
 * client and are checked against allowlists before anything else happens.
 * Rows go through the same query builder as GET /api/payments, without
 * pagination, so the file holds every matching row.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const rawScope = params.get("scope") ?? "filter"
  if (!(EXPORT_SCOPES as readonly string[]).includes(rawScope)) {
    return badRequest(`Unknown scope. Use one of: ${EXPORT_SCOPES.join(", ")}.`)
  }
  const scope = rawScope as ExportScope

  const { columns, invalid } = parseExportColumns(params.get("columns"))
  if (invalid.length > 0) {
    return badRequest(`Unknown columns: ${invalid.join(", ")}.`)
  }
  if (columns.length === 0) {
    return badRequest("Select at least one column.")
  }

  const filters = parseFilters(params)
  // "All payments" drops the filters but keeps the requested sort.
  const applied =
    scope === "all" ? parseFilters(new URLSearchParams()) : filters
  const rows = sortPayments(
    filterPayments(applied),
    filters.sort,
    filters.direction,
  )
  const filename = exportFilename({ scope, status: filters.status })

  return new Response(toCsv(rows, columns), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  })
}
