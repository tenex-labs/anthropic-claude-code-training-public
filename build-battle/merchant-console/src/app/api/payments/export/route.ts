import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import { PaymentFilters } from "@/data/types"
import {
  exportFilename,
  exportScopeLabel,
  parseExportColumns,
  parseExportScope,
  toCsv,
} from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

/**
 * Exports the payments table as CSV (NWP-101).
 *
 * `columns` (comma-separated) and `scope` (`filtered` | `all`) come from the
 * client and are checked against allowlists before anything else runs.
 * Filtering always goes through the one query builder; this route never
 * paginates, so the file holds every matching row, not the visible page.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const selection = parseExportColumns(params.get("columns"))
  if (!selection.ok) return badRequest(selection.error)

  const scope = parseExportScope(params.get("scope"))
  if (!scope) return badRequest('Scope must be "filtered" or "all".')

  const parsed = parseFilters(params)
  const filters: PaymentFilters =
    scope === "all"
      ? { sort: parsed.sort, direction: parsed.direction }
      : parsed

  const rows = sortPayments(
    filterPayments(filters),
    filters.sort,
    filters.direction,
  )
  const filename = exportFilename(new Date(), exportScopeLabel(scope, filters))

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
