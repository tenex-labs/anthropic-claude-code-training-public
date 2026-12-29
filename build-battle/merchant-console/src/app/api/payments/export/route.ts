import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import { PaymentFilters } from "@/data/types"
import { exportFilename, parseExportColumns, toCsv } from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

/** Names the file after what is in it, using only allowlisted words. */
function filenameLabel({ status, merchantId, search, from, to }: PaymentFilters) {
  if (status && status !== "all") return status
  return merchantId || search?.trim() || from || to ? "filtered" : "all"
}

/**
 * Exports payments as CSV.
 *
 * `columns` is a comma-separated list, checked against the allowlist.
 * `scope` is "current" (the active filters, the default) or "all".
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const selection = parseExportColumns(params.get("columns"))
  if ("error" in selection) {
    return NextResponse.json({ error: selection.error }, { status: 400 })
  }

  const scope = params.get("scope") ?? "current"
  if (scope !== "current" && scope !== "all") {
    return NextResponse.json(
      { error: 'Export scope must be "current" or "all".' },
      { status: 400 },
    )
  }

  const filters = scope === "all" ? {} : parseFilters(params)
  const rows = sortPayments(
    filterPayments(filters),
    filters.sort,
    filters.direction,
  )
  const filename = exportFilename(new Date(), filenameLabel(filters))

  return new Response(toCsv(rows, selection.columns), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  })
}
