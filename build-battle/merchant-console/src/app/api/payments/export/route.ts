import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import { PaymentFilters } from "@/data/types"
import { exportFilename, parseExportColumns, toCsv } from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

const SCOPES = ["filtered", "all"] as const
type ExportScope = (typeof SCOPES)[number]

function parseScope(param: string | null): ExportScope | null {
  if (param === null) return "filtered"
  return (SCOPES as readonly string[]).includes(param)
    ? (param as ExportScope)
    : null
}

/** The part of the filename that says what is in the file. Allowlisted values only. */
function scopeLabel(scope: ExportScope, filters: PaymentFilters): string {
  if (scope === "all") return "all"
  if (filters.status && filters.status !== "all") return filters.status
  return "filtered"
}

/**
 * Exports the payments table as CSV.
 *
 * Query params, on top of the usual filters:
 * - `columns`: comma-separated names from `EXPORT_COLUMNS`. Default is every
 *   column except the card last four.
 * - `scope`: `filtered` (default) honors the active filters; `all` ignores
 *   them. Both keep the sort.
 *
 * Everything from the client is allowlisted here before it reaches the query
 * builder, the serializer, or the filename. Filtering runs on the server over
 * the whole table, so the file is never limited to the visible page.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const columns = parseExportColumns(params.get("columns"))
  if (!columns) {
    return NextResponse.json(
      { message: "Choose at least one column from the export column list." },
      { status: 400 },
    )
  }

  const scope = parseScope(params.get("scope"))
  if (!scope) {
    return NextResponse.json(
      { message: "Scope must be 'filtered' or 'all'." },
      { status: 400 },
    )
  }

  const filters = parseFilters(params)
  const effective: PaymentFilters =
    scope === "all"
      ? { sort: filters.sort, direction: filters.direction }
      : filters

  const rows = sortPayments(
    filterPayments(effective),
    effective.sort,
    effective.direction,
  )

  return new Response(toCsv(rows, columns), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${exportFilename(
        new Date(),
        scopeLabel(scope, filters),
      )}"`,
    },
  })
}
