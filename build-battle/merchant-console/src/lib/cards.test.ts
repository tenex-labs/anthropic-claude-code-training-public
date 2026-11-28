import { merchantById } from "@/data/merchants"
import { describe, expect, it } from "vitest"
import { generateCardNumber, isValidLuhn, MAX_SPEND_LIMIT, nextCardStatus, parseCardAction, validateIssueCard } from "./cards"

describe("Luhn on the 4242 test BIN", () => {
  it("checks the published test number and rejects an off-by-one", () => {
    expect(isValidLuhn("4242424242424242")).toBe(true)
    expect(isValidLuhn("4242424242424241")).toBe(false)
  })

  it("generates 16 valid digits on the BIN for any random source", () => {
    for (let i = 0; i < 500; i++) {
      const number = generateCardNumber(() => Math.floor(Math.random() * 10))
      expect(number).toMatch(/^4242\d{12}$/)
      expect(isValidLuhn(number)).toBe(true)
    }
  })
})

describe("card status state machine", () => {
  it("allows active ⇄ frozen and either to cancelled", () => {
    expect(nextCardStatus("active", "freeze")).toEqual({ ok: true, value: "frozen" })
    expect(nextCardStatus("frozen", "unfreeze")).toEqual({ ok: true, value: "active" })
    expect(nextCardStatus("active", "cancel")).toEqual({ ok: true, value: "cancelled" })
    expect(nextCardStatus("frozen", "cancel")).toEqual({ ok: true, value: "cancelled" })
  })

  it("rejects no-ops and anything from cancelled", () => {
    expect(nextCardStatus("active", "unfreeze").ok).toBe(false)
    expect(nextCardStatus("frozen", "freeze").ok).toBe(false)
    for (const action of ["freeze", "unfreeze", "cancel"] as const) {
      expect(nextCardStatus("cancelled", action).ok).toBe(false)
    }
    expect(parseCardAction("delete").ok).toBe(false)
  })
})

describe("validateIssueCard", () => {
  // mch_01 settles in USD.
  const valid = { merchantId: "mch_01", nickname: " Ads ", spendLimit: 25_000, currency: "USD", category: "advertising" }
  const check = (overrides: object) => validateIssueCard({ ...valid, ...overrides }, merchantById)

  it("accepts a valid request, trims the nickname, and allows exactly the maximum", () => {
    expect(check({})).toEqual({ ok: true, value: { ...valid, nickname: "Ads" } })
    expect(check({ spendLimit: MAX_SPEND_LIMIT }).ok).toBe(true)
  })

  it.each([
    [{ merchantId: undefined }, "merchantId"],
    [{ merchantId: "mch_999" }, "merchantId"],
    [{ nickname: "  " }, "nickname"],
    [{ spendLimit: 0 }, "spendLimit"],
    [{ spendLimit: -1 }, "spendLimit"],
    [{ spendLimit: MAX_SPEND_LIMIT + 1 }, "spendLimit"],
    [{ spendLimit: 250.5 }, "spendLimit"],
    [{ spendLimit: "25000" }, "spendLimit"],
    [{ currency: "JPY" }, "currency"],
    [{ currency: "EUR" }, "currency"],
    [{ category: "gambling" }, "category"],
  ])("rejects %o on %s", (overrides, field) => {
    expect(check(overrides)).toMatchObject({ ok: false, field })
  })
})
