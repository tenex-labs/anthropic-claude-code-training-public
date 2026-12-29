import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { utcDayKey } from "@/lib/dates"
import { countAndVolumeByWeek, volumeByWeek } from "./analytics"
import { dailyVolume, headlineMetrics } from "./metrics"
import { store } from "./store"
import { Currency } from "./types"

/**
 * Dashboard totals must match the payments they summarize to the cent, on the
 * right UTC day, without mixing currencies.
 */

const CURRENCIES: Currency[] = ["USD", "EUR", "GBP"]

const captured = (currency: Currency) =>
  store.payments.filter(
    (p) => p.status === "captured" && p.currency === currency,
  )

const total = (rows: { amount: number }[]) =>
  rows.reduce((sum, row) => sum + row.amount, 0)

describe("dailyVolume", () => {
  const zone = process.env.TZ
  beforeAll(() => {
    // Far from UTC, so bucketing by the server's own calendar would show.
    process.env.TZ = "America/Los_Angeles"
  })
  afterAll(() => {
    if (zone === undefined) delete process.env.TZ
    else process.env.TZ = zone
  })

  it.each(CURRENCIES)("matches the %s payments on each UTC day", (currency) => {
    const days = dailyVolume(currency, 30)
    expect(days).toHaveLength(30)
    for (const day of days) {
      const rows = captured(currency).filter(
        (p) => utcDayKey(p.createdAt) === day.date,
      )
      expect(day.captured).toBe(total(rows))
    }
  })
})

describe("headlineMetrics", () => {
  it("keeps gross volume separate per currency", () => {
    const expected = CURRENCIES.map((currency) => ({
      currency,
      amount: total(
        store.payments.filter(
          (p) =>
            p.currency === currency &&
            (p.status === "captured" || p.status === "refunded"),
        ),
      ),
    }))
    expect(headlineMetrics().grossVolume).toEqual(expected)
  })

  it("keeps the disputed amount separate per currency", () => {
    const open = store.disputes.filter(
      (d) => d.status === "needs_response" || d.status === "under_review",
    )
    expect(headlineMetrics().disputedAmount).toEqual(
      CURRENCIES.map((currency) => ({
        currency,
        amount: total(open.filter((d) => d.currency === currency)),
      })),
    )
  })
})

describe("weekly volume", () => {
  it.each(CURRENCIES)("reports %s in exact minor units", (currency) => {
    // 18 weeks covers all 120 generated days, apart from the anchor date.
    const rows = captured(currency).filter(
      (p) => p.createdAt < "2026-08-13T00:00:00.000Z",
    )
    const weekly = volumeByWeek(currency, 18)
    expect(weekly.reduce((sum, w) => sum + w["This period"], 0)).toBe(
      total(rows),
    )
    expect(
      countAndVolumeByWeek(currency, 18).map((w) => w["Captured volume"]),
    ).toEqual(weekly.map((w) => w["This period"]))
  })
})
