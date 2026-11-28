import { afterEach, beforeEach } from "vitest"
import { store } from "./store"
import { Payment } from "./types"

/** A payment with sensible defaults, for tests that need exact amounts. */
export function payment(overrides: Partial<Payment>): Payment {
  return {
    id: "pay_test",
    merchantId: "mer_test",
    amount: 0,
    currency: "USD",
    status: "captured",
    method: "card",
    cardBrand: "visa",
    last4: "4242",
    createdAt: "2026-08-10T12:00:00.000Z",
    description: "Test payment",
    ...overrides,
  }
}

/**
 * Swap the store's payments for a fixed set for the duration of each test,
 * then put the generated ones back. Seed data itself is never edited.
 */
export function withPayments(rows: () => Payment[]) {
  let original: Payment[] = []
  beforeEach(() => {
    original = store.payments.splice(0, store.payments.length, ...rows())
  })
  afterEach(() => {
    store.payments.splice(0, store.payments.length, ...original)
  })
}
