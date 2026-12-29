import { Currency } from "@/data/types"
import { CURRENCIES } from "@/lib/money"
import { cx, focusRing } from "@/lib/utils"
import Link from "next/link"

/** Picks which currency the money charts show. Amounts are never combined. */
export function CurrencyTabs({
  path,
  current,
}: {
  path: string
  current: Currency
}) {
  return (
    <nav aria-label="Chart currency" className="flex gap-1">
      {CURRENCIES.map((currency) => (
        <Link
          key={currency}
          href={`${path}?currency=${currency}`}
          scroll={false}
          aria-current={currency === current ? "true" : undefined}
          className={cx(
            "rounded-md px-3 py-1 text-sm font-medium",
            currency === current
              ? "bg-gray-200 text-gray-900 dark:bg-gray-800 dark:text-gray-50"
              : "text-gray-500 hover:text-gray-900 dark:hover:text-gray-50",
            focusRing,
          )}
        >
          {currency}
        </Link>
      ))}
    </nav>
  )
}
