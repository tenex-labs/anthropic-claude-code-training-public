"use client"

import { BarChart } from "@/components/BarChart"
import { Currency } from "@/data/types"
import { formatMoney } from "@/lib/money"

export function VolumeChart({
  data,
  currency,
}: {
  /** Amounts in minor units. */
  data: { date: string; Captured: number; Refunded: number }[]
  currency: Currency
}) {
  return (
    <BarChart
      className="mt-6 h-72"
      data={data}
      index="date"
      categories={["Captured", "Refunded"]}
      colors={["blue", "gray"]}
      valueFormatter={(value: number) => formatMoney(value, currency)}
      yAxisWidth={84}
      showLegend
    />
  )
}
