import { describe, expect, it } from "vitest"
import { Payment } from "@/data/types"
import {
  buildExportHref,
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
    expect(toCsv([large], ["amount"])).toBe(
      ["amount", '"$1,234,567.89"'].join("\n"),
    )
  })

  it("doubles embedded quotes rather than dropping them", () => {
    const quoted = { ...payment, description: 'Order "rush"' }
    expect(toCsv([quoted], ["description"])).toBe(
      ["description", '"Order ""rush"""'].join("\n"),
    )
  })

  it("keeps a newline inside a description in one quoted cell", () => {
    const multiline = { ...payment, description: "Order 1180\nsecond line" }
    const body = toCsv([multiline], ["description"])
      .split("\n")
      .slice(1)
      .join("\n")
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
    const date = new Date("2026-03-14T23:00:00.000Z")
    expect(exportFilename({ scope: "filtered", status: "all", date })).toBe(
      "payments-filtered-2026-03-14.csv",
    )
  })
})

describe("parseExportColumns (NWP-101)", () => {
  it("keeps a subset of columns in the order requested", () => {
    const parsed = parseExportColumns("amount,id,status")
    expect(parsed).toEqual({ ok: true, value: ["amount", "id", "status"] })
    if (!parsed.ok) throw new Error(parsed.message)
    expect(toCsv([payment], parsed.value)).toBe(
      ["amount,id,status", "$250.00,pay_0001,captured"].join("\n"),
    )
  })

  it("trims names and drops duplicates", () => {
    expect(parseExportColumns(" id , amount,id ")).toEqual({
      ok: true,
      value: ["id", "amount"],
    })
  })

  it("leaves the card last four out by default", () => {
    expect(DEFAULT_EXPORT_COLUMNS).not.toContain("last4")
    expect(DEFAULT_EXPORT_COLUMNS).toHaveLength(EXPORT_COLUMNS.length - 1)

    const parsed = parseExportColumns(null)
    if (!parsed.ok) throw new Error(parsed.message)
    expect(parsed.value).toEqual(DEFAULT_EXPORT_COLUMNS)

    const [header, row] = toCsv([payment], parsed.value).split("\n")
    expect(header.split(",")).not.toContain("last4")
    expect(row.split(",")).not.toContain("4242")
    expect(header.split(",")).toContain("card_brand")
  })

  it("writes the card last four when it is asked for", () => {
    const parsed = parseExportColumns("id,last4")
    if (!parsed.ok) throw new Error(parsed.message)
    expect(toCsv([payment], parsed.value)).toBe(
      ["id,last4", "pay_0001,4242"].join("\n"),
    )
  })

  it("rejects an empty selection rather than producing an empty file", () => {
    expect(parseExportColumns("")).toMatchObject({ ok: false })
    expect(parseExportColumns(" , ,")).toMatchObject({ ok: false })
  })

  it("rejects a column outside the allowlist and names it", () => {
    const parsed = parseExportColumns("id,card_number")
    expect(parsed.ok).toBe(false)
    if (parsed.ok) return
    expect(parsed.message).toContain("card_number")
  })
})

describe("parseExportScope (NWP-101)", () => {
  it("defaults to the current filter and accepts all", () => {
    expect(parseExportScope(null)).toEqual({ ok: true, value: "filtered" })
    expect(parseExportScope("all")).toEqual({ ok: true, value: "all" })
  })

  it("rejects anything else", () => {
    expect(parseExportScope("everything")).toMatchObject({ ok: false })
  })
})

describe("exportFilename with a scope (NWP-101)", () => {
  const date = new Date("2026-08-13T00:00:00.000Z")

  it("names a status-filtered export after the status", () => {
    expect(
      exportFilename({ scope: "filtered", status: "disputed", date }),
    ).toBe("payments-disputed-2026-08-13.csv")
  })

  it("names an all-payments export, whatever the filter was", () => {
    expect(exportFilename({ scope: "all", status: "disputed", date })).toBe(
      "payments-all-2026-08-13.csv",
    )
  })

  it("falls back to 'filtered' when no status is set", () => {
    expect(exportFilename({ scope: "filtered", status: "all", date })).toBe(
      "payments-filtered-2026-08-13.csv",
    )
  })
})

describe("buildExportHref (NWP-101)", () => {
  const query = "status=disputed&search=rush&sort=amount&direction=asc&page=3"

  const paramsOf = (href: string) => {
    const [path, search] = href.split("?")
    expect(path).toBe("/api/payments/export")
    return new URLSearchParams(search)
  }

  it("carries the current filter and the chosen columns, in order, without page", () => {
    const params = paramsOf(
      buildExportHref(query, "filtered", ["amount", "id"]),
    )
    expect(params.get("status")).toBe("disputed")
    expect(params.get("search")).toBe("rush")
    expect(params.get("scope")).toBe("filtered")
    expect(params.get("columns")).toBe("amount,id")
    expect(params.has("page")).toBe(false)
  })

  it("drops the filters for all payments but keeps the sort", () => {
    const params = paramsOf(buildExportHref(query, "all", ["id"]))
    expect(params.has("status")).toBe(false)
    expect(params.has("search")).toBe(false)
    expect(params.has("page")).toBe(false)
    expect(params.get("sort")).toBe("amount")
    expect(params.get("direction")).toBe("asc")
    expect(params.get("scope")).toBe("all")
  })
})
