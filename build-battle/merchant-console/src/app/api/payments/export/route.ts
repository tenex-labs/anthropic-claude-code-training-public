import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import { exportFilename, parseColumns, toCsv } from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

const SCOPES = ["filtered", "all"] as const
type Scope = (typeof SCOPES)[number]

/**
 * Exports the payments table as CSV.
 *
 * `columns` (comma-separated, allowlisted) picks the columns, with card last
 * four off by default. `scope` is `filtered` (the active filters, default) or
 * `all`. Both go through the shared query builder; neither is paginated.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const columns = parseColumns(params.get("columns"))
  if (!columns.ok) {
    return NextResponse.json({ error: columns.error }, { status: 400 })
  }

  const scope = params.get("scope") ?? "filtered"
  if (!SCOPES.includes(scope as Scope)) {
    return NextResponse.json({ error: "Unknown export scope." }, { status: 400 })
  }

  const filters = parseFilters(
    scope === "all" ? new URLSearchParams() : params,
  )
  const rows = sortPayments(
    filterPayments(filters),
    filters.sort,
    filters.direction,
  )

  // Label comes only from allowlisted values, never raw input.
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
