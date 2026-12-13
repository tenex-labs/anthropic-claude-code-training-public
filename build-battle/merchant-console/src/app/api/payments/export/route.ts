import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import { exportFilename, parseExportColumns, toCsv } from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

const SCOPES = ["filtered", "all"] as const
type Scope = (typeof SCOPES)[number]

function badRequest(error: string) {
  return NextResponse.json({ error }, { status: 400 })
}

/**
 * Exports payments as CSV.
 *
 * `columns` — comma-separated, checked against the export allowlist. Absent
 *   means the defaults, which leave out the card last four.
 * `scope` — `filtered` (default) honors the active filters; `all` ignores them.
 *
 * Either way the rows come from the one query builder, unpaginated, so the
 * file holds every matching payment rather than the page on screen.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const parsed = parseExportColumns(params.get("columns"))
  if (!parsed.ok) return badRequest(parsed.error)

  const scopeParam = params.get("scope") ?? "filtered"
  if (!(SCOPES as readonly string[]).includes(scopeParam)) {
    return badRequest("Scope must be either filtered or all.")
  }
  const scope = scopeParam as Scope

  const filters = parseFilters(params)
  const rows = sortPayments(
    filterPayments(scope === "all" ? { status: "all" } : filters),
    filters.sort,
    filters.direction,
  )

  // Both label sources are allowlisted: a literal, or a status parseFilters accepted.
  const label =
    scope === "all"
      ? "all"
      : filters.status && filters.status !== "all"
        ? filters.status
        : undefined

  return new Response(toCsv(rows, parsed.columns), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${exportFilename(new Date(), label)}"`,
    },
  })
}
