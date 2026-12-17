import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import {
  exportFilename,
  parseExportColumns,
  parseExportScope,
  toCsv,
} from "@/lib/csv"
import { NextRequest } from "next/server"

/**
 * Exports payments as CSV.
 *
 * `columns` (comma separated, order kept) and `scope` (`filter` or `all`) come
 * from the client, so both are checked against allowlists before anything else
 * happens. Rows still come from the shared query builder.
 */
function badRequest(message: string) {
  return Response.json({ error: message }, { status: 400 })
}

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const selection = parseExportColumns(params.get("columns"))
  if (!selection.ok) return badRequest(selection.error)

  const scope = parseExportScope(params.get("scope"))
  if (!scope) return badRequest("Unknown export scope.")

  const parsed = parseFilters(params)
  // "all" drops the filters but keeps the requested ordering.
  const filters =
    scope === "all"
      ? { sort: parsed.sort, direction: parsed.direction }
      : parsed

  const rows = sortPayments(
    filterPayments(filters),
    filters.sort,
    filters.direction,
  )

  const label =
    scope === "all" ? "all" : parsed.status !== "all" ? parsed.status : undefined

  return new Response(toCsv(rows, selection.columns), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${exportFilename(new Date(), label)}"`,
    },
  })
}
