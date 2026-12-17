import { describe, expect, it } from "vitest"
import { sortPayments } from "./queries"
import { Payment } from "./types"

const base: Payment = {
  id: "pay_0001",
  merchantId: "mch_01",
  amount: 0,
  currency: "USD",
  status: "captured",
  method: "card",
  cardBrand: "visa",
  last4: "4242",
  createdAt: "2026-03-14T10:15:00.000Z",
  description: "Order 1180",
}

const withAmounts = (amounts: number[]) =>
  amounts.map((amount, i) => ({ ...base, id: `pay_${i}`, amount }))

describe("sortPayments by amount", () => {
  it("orders minor units numerically, not as text", () => {
    const sorted = sortPayments(withAmounts([10004, 9999, 1000, 250]), "amount", "asc")
    expect(sorted.map((p) => p.amount)).toEqual([250, 1000, 9999, 10004])
  })

  it("reverses the order for descending", () => {
    const sorted = sortPayments(withAmounts([10004, 9999, 1000, 250]), "amount", "desc")
    expect(sorted.map((p) => p.amount)).toEqual([10004, 9999, 1000, 250])
  })

  it("does not reorder the input array", () => {
    const input = withAmounts([300, 100, 200])
    sortPayments(input, "amount", "asc")
    expect(input.map((p) => p.amount)).toEqual([300, 100, 200])
  })
})
