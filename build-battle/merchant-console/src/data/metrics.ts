import { lastUtcDays, utcDayKey } from "@/lib/dates"
import { CURRENCIES, sumMinorUnits } from "@/lib/money"
import { GENERATED_AT } from "./generate"
import { store } from "./store"
import { Currency } from "./types"

/**
 * Dashboard metrics. Amounts are integer minor units and are never summed
 * across currencies: there are no exchange rates here, so each currency is
 * reported on its own.
 */

export interface DailyVolume {
  date: string
  captured: number
  refunded: number
}

export function dailyVolume(currency: Currency, days = 30): DailyVolume[] {
  const keys = lastUtcDays(days, GENERATED_AT)
  const buckets = new Map<string, DailyVolume>(
    keys.map((date) => [date, { date, captured: 0, refunded: 0 }]),
  )

  for (const payment of store.payments) {
    if (payment.currency !== currency) continue
    const bucket = buckets.get(utcDayKey(payment.createdAt))
    if (!bucket) continue

    if (payment.status === "captured") {
      bucket.captured += payment.amount
    }
    if (payment.status === "refunded") {
      bucket.refunded += payment.amount
    }
  }

  return keys.map((date) => buckets.get(date)!)
}

export function headlineMetrics() {
  // Gross volume is everything that moved through the platform.
  const moved = store.payments.filter(
    (p) => p.status === "captured" || p.status === "refunded",
  )

  const authorized = store.payments.filter(
    (p) => p.status !== "failed",
  ).length
  const authRate = store.payments.length
    ? authorized / store.payments.length
    : 0

  const openDisputes = store.disputes.filter(
    (d) => d.status === "needs_response" || d.status === "under_review",
  )

  const totalByCurrency = (rows: { amount: number; currency: Currency }[]) =>
    CURRENCIES.map((currency) => ({
      currency,
      amount: sumMinorUnits(
        rows.filter((r) => r.currency === currency).map((r) => r.amount),
      ),
    }))

  return {
    grossVolume: totalByCurrency(moved),
    authRate,
    paymentCount: store.payments.length,
    openDisputes: openDisputes.length,
    disputedAmount: totalByCurrency(openDisputes),
  }
}
