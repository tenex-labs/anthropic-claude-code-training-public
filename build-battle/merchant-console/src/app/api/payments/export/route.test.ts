import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { filterPayments } from "@/data/queries"
import { DEFAULT_EXPORT_COLUMNS } from "@/lib/csv"
import { GET } from "./route"

const get = (query = "") =>
  GET(new NextRequest(`http://localhost/api/payments/export${query}`))

const lines = async (query: string) => (await get(query).text()).split("\n")

const filename = (query: string) =>
  get(query).headers.get("content-disposition")

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-08-13T23:00:00.000Z") })
})
afterEach(() => {
  vi.useRealTimers()
})

describe("GET /api/payments/export columns", () => {
  it("leaves the card last four out when no columns are named", async () => {
    const [header] = await lines("")
    expect(header).toBe(DEFAULT_EXPORT_COLUMNS.join(","))
    expect(header).not.toContain("last4")
  })

  it("exports the requested columns in the requested order", async () => {
    const [header] = await lines("?columns=amount,last4,id")
    expect(header).toBe("amount,last4,id")
  })

  it.each(["?columns=", "?columns=id,secret", "?columns=toString"])(
    "rejects %s with a message",
    async (query) => {
      const response = get(query)
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ message: expect.any(String) })
    },
  )
})

describe("GET /api/payments/export scope", () => {
  it("exports every row of the current filter by default, not one page", async () => {
    const expected = filterPayments({ status: "disputed" })
    expect(expected.length).toBeGreaterThan(20)

    const [, ...ids] = await lines("?status=disputed&page=2&columns=id")
    expect(ids.sort()).toEqual(expected.map((p) => p.id).sort())
  })

  it("ignores the filters when the scope is all", async () => {
    const [, ...ids] = await lines("?status=disputed&scope=all&columns=id")
    expect(ids).toHaveLength(filterPayments({}).length)
  })

  it("rejects an unknown scope with a message", async () => {
    const response = get("?scope=everything")
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ message: expect.any(String) })
  })
})

describe("GET /api/payments/export filename", () => {
  it.each([
    ["?status=disputed", "payments-disputed-2026-08-13.csv"],
    ["?status=disputed&scope=all", "payments-all-2026-08-13.csv"],
    ["", "payments-all-2026-08-13.csv"],
    ["?search=order", "payments-filtered-2026-08-13.csv"],
    ['?merchantId=x"%0d%0ay', "payments-filtered-2026-08-13.csv"],
    ["?status=../evil", "payments-all-2026-08-13.csv"],
  ])("names %s after its scope and UTC date", (query, expected) => {
    expect(filename(query)).toBe(`attachment; filename="${expected}"`)
  })
})
