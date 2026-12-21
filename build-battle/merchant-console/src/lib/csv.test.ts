import { describe, expect, it } from "vitest"
import { Payment } from "@/data/types"
import {
  DEFAULT_EXPORT_COLUMNS,
  EXPORT_COLUMNS,
  exportFilename,
  exportScopeLabel,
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

describe("parseExportColumns", () => {
  it("exports a requested subset of columns in the requested order", () => {
    const parsed = parseExportColumns("amount,id,status")
    expect(parsed).toEqual({ ok: true, columns: ["amount", "id", "status"] })
    if (!parsed.ok) throw new Error("expected ok")
    expect(toCsv([payment], parsed.columns)).toBe(
      ["amount,id,status", "$250.00,pay_0001,captured"].join("\n"),
    )
  })

  it("excludes card last four by default", () => {
    const parsed = parseExportColumns(null)
    if (!parsed.ok) throw new Error("expected ok")
    expect(parsed.columns).toEqual([...DEFAULT_EXPORT_COLUMNS])
    expect(parsed.columns).not.toContain("last4")

    const [header, row] = toCsv([payment], parsed.columns).split("\n")
    expect(header.split(",")).not.toContain("last4")
    expect(row).not.toContain("4242")
  })

  it("rejects an empty selection rather than writing an empty file", () => {
    expect(parseExportColumns("")).toEqual({
      ok: false,
      error: "Choose at least one column to export.",
    })
    expect(parseExportColumns(" , ,")).toMatchObject({ ok: false })
  })

  it("rejects any column outside the allowlist", () => {
    expect(parseExportColumns("id,card_number")).toMatchObject({ ok: false })
    expect(parseExportColumns("id,amount;DROP")).toMatchObject({ ok: false })
  })

  it("includes last four only when asked, and drops duplicates", () => {
    expect(parseExportColumns("id,last4,id")).toEqual({
      ok: true,
      columns: ["id", "last4"],
    })
  })
})

describe("parseExportScope", () => {
  it("defaults to the current filter and accepts only 'all' otherwise", () => {
    expect(parseExportScope(null)).toBe("filtered")
    expect(parseExportScope("all")).toBe("all")
    expect(parseExportScope("everything")).toBe("filtered")
  })
})

describe("exportFilename", () => {
  it("stamps the scope and the UTC date", () => {
    expect(
      exportFilename("disputed", new Date("2026-08-13T23:00:00.000Z")),
    ).toBe("payments-disputed-2026-08-13.csv")
  })

  it("labels the scope from allowlisted values only", () => {
    expect(exportScopeLabel("all", "disputed")).toBe("all")
    expect(exportScopeLabel("filtered", "disputed")).toBe("disputed")
    expect(exportScopeLabel("filtered", "all")).toBe("filtered")
    expect(exportScopeLabel("filtered")).toBe("filtered")
  })
})
