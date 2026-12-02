import { describe, expect, it } from "vitest"
import { Payment } from "@/data/types"
import {
  DEFAULT_EXPORT_COLUMNS,
  EXPORT_COLUMNS,
  exportFilename,
  exportLabel,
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

describe("parseExportColumns (NWP-101 column selection)", () => {
  it("returns a subset of columns in the order requested", () => {
    const selection = parseExportColumns("currency,id,amount")
    expect(selection).toEqual({
      ok: true,
      columns: ["currency", "id", "amount"],
    })
    if (!selection.ok) throw new Error("expected a valid selection")
    expect(toCsv([payment], selection.columns)).toBe(
      ["currency,id,amount", "USD,pay_0001,$250.00"].join("\n"),
    )
  })

  it("excludes the card last four by default", () => {
    const selection = parseExportColumns(null)
    if (!selection.ok) throw new Error("expected a valid selection")
    expect(selection.columns).not.toContain("last4")
    expect(selection.columns).toEqual(
      EXPORT_COLUMNS.filter((column) => column !== "last4"),
    )
    expect(DEFAULT_EXPORT_COLUMNS).not.toContain("last4")

    const csv = toCsv([payment], selection.columns)
    expect(csv.split("\n")[0]).not.toContain("last4")
    expect(csv).not.toContain("4242")
  })

  it("includes the card last four only when it is asked for", () => {
    expect(parseExportColumns("id,last4")).toEqual({
      ok: true,
      columns: ["id", "last4"],
    })
  })

  it("rejects an empty selection rather than producing an empty file", () => {
    for (const raw of ["", " ", ",", " , ,"]) {
      const selection = parseExportColumns(raw)
      expect(selection.ok).toBe(false)
      if (selection.ok) throw new Error("expected a rejection")
      expect(selection.message).toBe("Choose at least one column to export.")
    }
  })

  it("rejects a column that is not on the allowlist, without echoing it", () => {
    const selection = parseExportColumns("id,amount; DROP TABLE payments")
    expect(selection.ok).toBe(false)
    if (selection.ok) throw new Error("expected a rejection")
    expect(selection.message).not.toContain("DROP")
  })

  it("trims whitespace and drops repeated columns", () => {
    expect(parseExportColumns(" id , status,id ")).toEqual({
      ok: true,
      columns: ["id", "status"],
    })
  })

  it("rejects an amount without its currency column", () => {
    expect(parseExportColumns("id,amount").ok).toBe(false)
    expect(parseExportColumns("id,amount,currency").ok).toBe(true)
  })
})

describe("parseExportScope", () => {
  it("defaults to the current filter and rejects anything off the list", () => {
    expect(parseExportScope(null)).toBe("filter")
    expect(parseExportScope("filter")).toBe("filter")
    expect(parseExportScope("all")).toBe("all")
    expect(parseExportScope("everything")).toBeNull()
  })
})

describe("exportLabel", () => {
  it("names the status when one is filtered", () => {
    expect(exportLabel("filter", { status: "disputed" })).toBe("disputed")
  })

  it("says filtered for a merchant or search, never the text itself", () => {
    expect(exportLabel("filter", { status: "all", merchantId: "mch_01" })).toBe(
      "filtered",
    )
    expect(exportLabel("filter", { search: "../../etc" })).toBe("filtered")
  })

  it("says all for the all-payments scope or when nothing is filtered", () => {
    expect(exportLabel("all", { status: "disputed" })).toBe("all")
    expect(exportLabel("filter", { status: "all" })).toBe("all")
  })
})

describe("exportFilename", () => {
  it("reflects the scope and the date", () => {
    expect(
      exportFilename(new Date("2026-08-13T09:00:00.000Z"), "disputed"),
    ).toBe("payments-disputed-2026-08-13.csv")
  })


  it("stamps the UTC date, so two exports on the same day collide by design", () => {
    expect(exportFilename(new Date("2026-03-14T23:00:00.000Z"))).toBe(
      "payments-2026-03-14.csv",
    )
  })
})
