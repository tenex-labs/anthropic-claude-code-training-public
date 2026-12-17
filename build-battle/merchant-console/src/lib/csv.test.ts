import { describe, expect, it } from "vitest"
import { Payment } from "@/data/types"
import {
  DEFAULT_EXPORT_COLUMNS,
  EXPORT_COLUMNS,
  exportFilename,
  parseExportColumns,
  parseExportScope,
  toCsv,
} from "./csv"

/**
 * The export is the file ops hands to a merchant, so a broken cell is a
 * support ticket rather than a stack trace. These tests pin the escaping and
 * the column contract; NWP-101 changes which columns ship, not how a cell is
 * written, and these should still pass afterwards.
 */

const payment: Payment = {
  id: "pay_0001",
  merchantId: "mch_01",
  amount: 25000,
  currency: "USD",
  status: "captured",
  method: "card",
  cardBrand: "visa",
  last4: "4242",
  createdAt: "2026-03-14T10:15:00.000Z",
  description: "Order 1180",
}

describe("toCsv", () => {
  it("writes a header row followed by one row per payment", () => {
    const lines = toCsv([payment]).split("\n")
    expect(lines).toHaveLength(2)
    expect(lines[0]).toBe(EXPORT_COLUMNS.join(","))
  })

  it("writes only the requested columns, in the order given", () => {
    expect(toCsv([payment], ["id", "amount"])).toBe(
      ["id,amount", "pay_0001,$250.00"].join("\n"),
    )
  })

  it("quotes cells containing a comma, so amounts do not split", () => {
    const large = { ...payment, amount: 123456789 }
    expect(toCsv([large], ["amount"])).toBe(['amount', '"$1,234,567.89"'].join("\n"))
  })

  it("doubles embedded quotes rather than dropping them", () => {
    const quoted = { ...payment, description: 'Order "rush"' }
    expect(toCsv([quoted], ["description"])).toBe(
      ["description", '"Order ""rush"""'].join("\n"),
    )
  })

  it("keeps a newline inside a description in one quoted cell", () => {
    const multiline = { ...payment, description: "Order 1180\nsecond line" }
    const body = toCsv([multiline], ["description"]).split("\n").slice(1).join("\n")
    expect(body).toBe('"Order 1180\nsecond line"')
  })

  it("resolves the merchant name, and falls back to the id when unknown", () => {
    expect(toCsv([payment], ["merchant"])).toContain("Lumen Coffee Roasters")
    const orphan = { ...payment, merchantId: "mch_missing" }
    expect(toCsv([orphan], ["merchant"])).toContain("mch_missing")
  })

  it("writes an empty cell for a payment with no card", () => {
    const bank: Payment = {
      ...payment,
      method: "bank_transfer",
      cardBrand: null,
      last4: null,
    }
    expect(toCsv([bank], ["card_brand", "last4"])).toBe(
      ["card_brand,last4", ","].join("\n"),
    )
  })

  it("emits a header even with no rows", () => {
    expect(toCsv([], ["id"])).toBe("id")
  })
})

describe("exportFilename", () => {
  it("stamps the UTC date, so two exports on the same day collide by design", () => {
    expect(exportFilename(new Date("2026-03-14T23:00:00.000Z"))).toBe(
      "payments-2026-03-14.csv",
    )
  })

  it("puts the scope in the name, before the date", () => {
    const day = new Date("2026-08-13T09:00:00.000Z")
    expect(exportFilename(day, "disputed")).toBe("payments-disputed-2026-08-13.csv")
    expect(exportFilename(day, "all")).toBe("payments-all-2026-08-13.csv")
  })

  it("drops a label that is not a plain word instead of putting it in a header", () => {
    const day = new Date("2026-08-13T09:00:00.000Z")
    expect(exportFilename(day, '../x".csv')).toBe("payments-2026-08-13.csv")
  })
})

describe("parseExportColumns", () => {
  it("returns a subset of columns in the order requested", () => {
    const result = parseExportColumns("amount,id,currency")
    expect(result).toEqual({ ok: true, columns: ["amount", "id", "currency"] })
    if (result.ok) {
      expect(toCsv([payment], result.columns)).toBe(
        ["amount,id,currency", "$250.00,pay_0001,USD"].join("\n"),
      )
    }
  })

  it("leaves card last four out by default", () => {
    expect(DEFAULT_EXPORT_COLUMNS).not.toContain("last4")
    expect(DEFAULT_EXPORT_COLUMNS).toHaveLength(EXPORT_COLUMNS.length - 1)

    const result = parseExportColumns(null)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.columns).not.toContain("last4")
      expect(toCsv([payment], result.columns)).not.toContain("4242")
    }
  })

  it("includes last four only when it is asked for by name", () => {
    expect(parseExportColumns("id,last4")).toEqual({
      ok: true,
      columns: ["id", "last4"],
    })
  })

  it("rejects an empty selection rather than producing an empty file", () => {
    expect(parseExportColumns("").ok).toBe(false)
    expect(parseExportColumns("   ").ok).toBe(false)
  })

  it("rejects names that are not export columns", () => {
    expect(parseExportColumns("id,card_number").ok).toBe(false)
    expect(parseExportColumns("id;drop").ok).toBe(false)
    expect(parseExportColumns("ID").ok).toBe(false)
  })

  it("rejects a column named twice", () => {
    expect(parseExportColumns("id,id").ok).toBe(false)
  })
})

describe("parseExportScope", () => {
  it("defaults to the current filter and accepts only the two known scopes", () => {
    expect(parseExportScope(null)).toBe("filter")
    expect(parseExportScope("filter")).toBe("filter")
    expect(parseExportScope("all")).toBe("all")
    expect(parseExportScope("everything")).toBeNull()
  })
})
