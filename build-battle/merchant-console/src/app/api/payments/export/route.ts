import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import { exportFilename, parseExportOptions, toCsv } from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

/**
 * Exports payments as CSV with the columns and scope ops chose (NWP-101).
 *
 * Both options are validated against allowlists before anything else runs.
 * Rows come from the one query builder and are never paginated, so the file
 * holds every matching payment, not the page on screen.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const options = parseExportOptions(params)
  if (!options.ok) {
    return NextResponse.json({ error: options.message }, { status: 400 })
  }

  const filters = parseFilters(params)
  const scoped = options.scope === "all" ? filterPayments({}) : filterPayments(filters)
  const rows = sortPayments(scoped, filters.sort, filters.direction)

  // Every label below is an allowlisted value: a scope or a validated status.
  const label =
    options.scope === "all"
      ? "all"
      : filters.status && filters.status !== "all"
        ? filters.status
        : "filtered"

  return new Response(toCsv(rows, options.columns), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${exportFilename(new Date(), label)}"`,
    },
  })
}
