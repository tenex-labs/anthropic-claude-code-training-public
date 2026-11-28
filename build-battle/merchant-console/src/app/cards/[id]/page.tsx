import { Divider } from "@/components/Divider"
import { CardActions } from "@/components/ui/cards/CardActions"
import { SpendBar } from "@/components/ui/cards/SpendBar"
import { StatusBadge } from "@/components/ui/payments/StatusBadge"
import { cardById } from "@/data/cards"
import { merchantById } from "@/data/merchants"
import { CARD_CATEGORIES, maskCardNumber } from "@/lib/cards"
import { formatInZone } from "@/lib/dates"
import { formatMoney } from "@/lib/money"
import Link from "next/link"
import { notFound } from "next/navigation"

export const dynamic = "force-dynamic"

export default async function CardDetail({ params }: { params: Promise<{ id: string }> }) {
  const card = cardById((await params).id)
  if (!card) notFound()
  const merchant = merchantById(card.merchantId)!
  const when = (iso: string) => formatInZone(iso, merchant.timezone)

  return (
    <div className="p-4 sm:p-6">
      <Link href="/cards" className="text-sm text-gray-500 hover:text-gray-900 dark:hover:text-gray-50">
        ← All cards
      </Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-3 text-2xl font-semibold text-gray-900 dark:text-gray-50">
          {card.nickname} <StatusBadge status={card.status} />
        </h1>
        <CardActions card={card} showCancel />
      </div>
      <Divider />

      <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-50">Spend</h2>
      <SpendBar spent={card.spent} limit={card.spendLimit} currency={card.currency} />
      <Divider />

      <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
        {[
          ["Number", maskCardNumber(card.last4)],
          ["Merchant", merchant.name],
          ["Spend limit", `${formatMoney(card.spendLimit, card.currency)} ${card.currency}`],
          ["Category lock", CARD_CATEGORIES[card.category]],
          [`Created (${merchant.timezone})`, when(card.createdAt)],
          ["Card ID", card.id],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-gray-500">{label}</dt>
            <dd className="mt-1 text-gray-900 dark:text-gray-50">{value}</dd>
          </div>
        ))}
      </dl>
      <Divider />

      <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-50">History</h2>
      <ol className="mt-3 space-y-3 text-sm">
        {[...card.events].reverse().map((event, i) => (
          <li key={i}>
            <span className="capitalize text-gray-900 dark:text-gray-50">{event.type}</span>
            <span className="ml-2 text-gray-500">{when(event.at)}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
