import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import {
  exportFilename,
  parseExportColumns,
  parseExportScope,
  toCsv,
} from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

/**
 * Exports payments as CSV (NWP-101).
 *
 * Query params, all validated against allowlists before use:
 * - `columns`: comma-separated, from EXPORT_COLUMNS, in the order wanted.
 *   Omitted means the defaults, which leave out the card last four.
 * - `scope`: `filter` (default) honors the active filters; `all` ignores them.
 * - the usual filter params, parsed by the shared query builder.
 *
 * Every matching row is exported, not just the current page.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const columns = parseExportColumns(params.get("columns"))
  if (!columns.ok) return badRequest(columns.message)

  const scope = parseExportScope(params.get("scope"))
  if (!scope.ok) return badRequest(scope.message)

  // Scope "all" goes through the same builder with the filters stripped;
  // only the sort order carries over.
  const filters =
    scope.value === "all"
      ? parseFilters(sortOnly(params))
      : parseFilters(params)

  const rows = sortPayments(filterPayments(filters), filters.sort, filters.direction)

  const label =
    scope.value === "all"
      ? "all"
      : filters.status !== "all"
        ? filters.status
        : "filtered"

  return new Response(toCsv(rows, columns.value), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${exportFilename(new Date(), label)}"`,
    },
  })
}

function sortOnly(params: URLSearchParams): URLSearchParams {
  const kept = new URLSearchParams()
  for (const key of ["sort", "direction"]) {
    const value = params.get(key)
    if (value) kept.set(key, value)
  }
  return kept
}

function badRequest(message: string) {
  return NextResponse.json({ message }, { status: 400 })
}
