import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import {
  exportFilename,
  exportScopeLabel,
  parseExportColumns,
  parseExportScope,
  toCsv,
} from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

/**
 * Exports the payments table as CSV.
 *
 * Query parameters, all checked here before anything reaches the store:
 * - `columns`: comma-separated, each checked against EXPORT_COLUMNS. Missing
 *   means the defaults, which leave out the card last four.
 * - `scope`: `filtered` (default) applies the usual filters; `all` ignores
 *   them and exports every payment. Sort order is kept either way.
 * - the usual payment filters, read through parseFilters.
 *
 * Rows come from the shared query builder and are never paginated, so the
 * file holds every matching row, not just the page on screen.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const scope = parseExportScope(params.get("scope"))
  if (!scope) return badRequest('Scope must be "filtered" or "all".')

  const selection = parseExportColumns(params.get("columns"))
  if (!selection.ok) return badRequest(selection.error)

  const parsed = parseFilters(params)
  const filters =
    scope === "all"
      ? { sort: parsed.sort, direction: parsed.direction, status: "all" as const }
      : parsed

  const rows = sortPayments(
    filterPayments(filters),
    filters.sort,
    filters.direction,
  )
  const filename = exportFilename(
    new Date(),
    exportScopeLabel(scope, filters.status),
  )

  return new Response(toCsv(rows, selection.columns), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  })
}

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 })
}
