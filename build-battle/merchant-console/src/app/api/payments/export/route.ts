import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import { PaymentFilters } from "@/data/types"
import { exportFilename, parseExportColumns, toCsv } from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

/** Only fixed words and an allowlisted status reach the filename. */
function scopeLabel({ status, merchantId, search, from, to }: PaymentFilters) {
  if (status && status !== "all") return status
  return merchantId || search?.trim() || from || to ? "filtered" : "all"
}

/**
 * Exports the payments table as CSV.
 *
 * `columns` picks the columns and their order. `scope` is `filter` (the
 * default, honoring the active filters) or `all`. Both are checked against an
 * allowlist, and rows come from the shared query builder, never from a page.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const columns = parseExportColumns(params.get("columns"))
  if (!columns) {
    return NextResponse.json(
      { message: "Choose at least one column, using only the listed columns." },
      { status: 400 },
    )
  }

  const scope = params.get("scope") ?? "filter"
  if (scope !== "filter" && scope !== "all") {
    return NextResponse.json(
      { message: "Choose either the current filter or all payments." },
      { status: 400 },
    )
  }

  const { sort, direction, ...active } = parseFilters(params)
  const filters: PaymentFilters = scope === "all" ? {} : active
  const rows = sortPayments(filterPayments(filters), sort, direction)
  const filename = exportFilename(new Date(), scopeLabel(filters))

  return new Response(toCsv(rows, columns), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  })
}
