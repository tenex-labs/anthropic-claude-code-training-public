import { describe, expect, it } from "vitest"
import { payment } from "./fixtures.test-helpers"
import { sortPayments } from "./queries"

describe("sortPayments by amount", () => {
  const rows = [
    payment({ id: "pay_25000", amount: 25000 }),
    payment({ id: "pay_9000", amount: 9000 }),
    payment({ id: "pay_100000", amount: 100000 }),
    payment({ id: "pay_5", amount: 5 }),
  ]

  it("orders numerically ascending", () => {
    expect(sortPayments(rows, "amount", "asc").map((p) => p.amount)).toEqual([
      5, 9000, 25000, 100000,
    ])
  })

  it("orders numerically descending", () => {
    expect(sortPayments(rows, "amount", "desc").map((p) => p.amount)).toEqual([
      100000, 25000, 9000, 5,
    ])
  })
})
