import { GENERATED_AT } from "@/data/generate"
import { filterPayments } from "@/data/queries"
import { NextRequest } from "next/server"
import { describe, expect, it } from "vitest"
import { GET } from "./route"

/** Route-level checks for NWP-101: validation, scope, and the file it names. */

const get = (query: string) =>
  GET(new NextRequest(`http://localhost/api/payments/export?${query}`))

const dataRows = (body: string) => body.split("\n").slice(1)

describe("GET /api/payments/export", () => {
  it("exports the current filter with default columns and a status filename", async () => {
    const response = await get("status=disputed")
    expect(response.status).toBe(200)

    const day = GENERATED_AT.toISOString().slice(0, 10)
    expect(response.headers.get("content-disposition")).toBe(
      `attachment; filename="payments-disputed-${day}.csv"`,
    )

    const body = await response.text()
    expect(body.split("\n")[0].split(",")).not.toContain("last4")
    expect(dataRows(body)).toHaveLength(
      filterPayments({ status: "disputed" }).length,
    )
  })

  it("ignores every filter for scope=all", async () => {
    const response = await get(
      "status=disputed&search=zzz-no-match&scope=all&columns=id",
    )
    const body = await response.text()
    expect(dataRows(body)).toHaveLength(
      filterPayments({ status: "all" }).length,
    )
    expect(response.headers.get("content-disposition")).toContain(
      "payments-all-",
    )
  })

  it.each([
    ["an empty selection", "columns="],
    ["an unknown column", "columns=id,pan"],
    ["an unknown scope", "scope=everything"],
  ])("rejects %s with a 400 and the shared error shape", async (_, query) => {
    const response = await get(query)
    expect(response.status).toBe(400)
    const body = await response.json()
    expect(typeof body.error.message).toBe("string")
    expect(body.error.message.length).toBeGreaterThan(0)
  })
})
