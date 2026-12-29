import { describe, expect, it } from "vitest"
import { filterError, queryPayments, sortPayments } from "./queries"
import { store } from "./store"

describe("sortPayments", () => {
  const amounts = [994, 9999, 25000, 9873]
  const rows = amounts.map((amount) => ({ ...store.payments[0], amount }))

  it("orders amounts as numbers, not text", () => {
    expect(sortPayments(rows, "amount", "asc").map((p) => p.amount)).toEqual([
      994, 9873, 9999, 25000,
    ])
    expect(sortPayments(rows, "amount", "desc").map((p) => p.amount)).toEqual([
      25000, 9999, 9873, 994,
    ])
  })
})

describe("filterError", () => {
  const check = (query: string) => filterError(new URLSearchParams(query))

  it("accepts known merchants, UTC dates, and no filters at all", () => {
    expect(check("")).toBeNull()
    expect(check("merchantId=mch_01&from=2026-08-01")).toBeNull()
    expect(check("to=2026-08-13T10:15:00.000Z")).toBeNull()
  })

  it("rejects an unknown merchant instead of dropping the filter", () => {
    expect(check("merchantId=mch_99")).toBe("Unknown merchant.")
  })

  it.each(["yesterday", "2026-13-01", "2026-02-30", "08/13/2026"])(
    "rejects %s as a date",
    (value) => {
      expect(check(`from=${value}`)).toContain('"from"')
      expect(check(`to=${value}`)).toContain('"to"')
    },
  )
})

describe("queryPayments", () => {
  it("still returns every payment when nothing is filtered", () => {
    expect(queryPayments({}).total).toBe(store.payments.length)
  })
})
