import { filterError, parseFilters, queryPayments } from "@/data/queries"
import { NextRequest, NextResponse } from "next/server"

export function GET(request: NextRequest) {
  const error = filterError(request.nextUrl.searchParams)
  if (error) return NextResponse.json({ error }, { status: 400 })

  const filters = parseFilters(request.nextUrl.searchParams)
  return NextResponse.json(queryPayments(filters))
}
