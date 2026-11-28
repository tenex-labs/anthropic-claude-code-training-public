import { Currency } from "@/data/types"
import { formatMoney } from "@/lib/money"

/** Spend against the limit; amber past 80%. SVG, so the width needs no inline style. */
export function SpendBar({ spent, limit, currency }: { spent: number; limit: number; currency: Currency }) {
  const share = Math.min(spent / limit, 1)
  const label = `${formatMoney(spent, currency)} of ${formatMoney(limit, currency)} (${Math.round(share * 100)}%)`
  return (
    <div className="mt-3 max-w-xl text-sm">
      <p className={share > 0.8 ? "text-amber-700 dark:text-amber-500" : "text-gray-700 dark:text-gray-300"}>{label}</p>
      <svg role="meter" aria-label="Spend against limit" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={spent} aria-valuetext={label} className="mt-2 h-2 w-full rounded-full">
        <rect width="100%" height="100%" rx="4" className="fill-gray-200 dark:fill-gray-800" />
        <rect width={`${share * 100}%`} height="100%" rx="4" className={share > 0.8 ? "fill-amber-500" : "fill-blue-500"} />
      </svg>
    </div>
  )
}
