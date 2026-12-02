import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import { PaymentFilters } from "@/data/types"
import {
  exportFilename,
  exportLabel,
  parseExportColumns,
  parseExportScope,
  toCsv,
} from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

function badRequest(message: string) {
  return NextResponse.json({ message }, { status: 400 })
}

/**
 * Exports payments as CSV.
 *
 * `columns` — comma-separated names, checked against the allowlist. Absent
 *   means the default set, which leaves the card last four out.
 * `scope` — `filter` (default) honors the active filters; `all` ignores them.
 *
 * Rows always come from the query builder and are never paginated, so the
 * file holds every matching payment rather than the page on screen.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const scope = parseExportScope(params.get("scope"))
  if (!scope) {
    return badRequest("Scope must be the current filter or all payments.")
  }

  const selection = parseExportColumns(params.get("columns"))
  if (!selection.ok) return badRequest(selection.message)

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
  const filename = exportFilename(new Date(), exportLabel(scope, filters))

  return new Response(toCsv(rows, selection.columns), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  })
}
