import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRoot, TableRow } from "@/components/Table"
import { CardActions } from "@/components/ui/cards/CardActions"
import { IssueCardDialog } from "@/components/ui/cards/IssueCardDialog"
import { StatusBadge } from "@/components/ui/payments/StatusBadge"
import { listCards } from "@/data/cards"
import { merchantById, merchants } from "@/data/merchants"
import { CARD_CATEGORIES, maskCardNumber } from "@/lib/cards"
import { formatDate } from "@/lib/dates"
import { formatMoney } from "@/lib/money"
import Link from "next/link"

export const dynamic = "force-dynamic"

export default function CardsPage() {
  const cards = listCards()
  return (
    <section aria-labelledby="cards-heading">
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:justify-between sm:p-6">
        <div>
          <h1 id="cards-heading" className="text-lg font-semibold text-gray-900 sm:text-xl dark:text-gray-50">
            Virtual cards
          </h1>
          <p className="mt-1 text-sm text-gray-500">Numbers are shown once, at issue. After that, only the last four.</p>
        </div>
        <IssueCardDialog merchants={merchants.map(({ id, name, currency }) => ({ id, name, currency }))} />
      </div>

      {cards.length === 0 ? (
        <div className="mx-4 mb-6 rounded-lg border border-dashed border-gray-300 px-6 py-12 text-center sm:mx-6 dark:border-gray-700">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-50">No cards issued yet</h2>
          <p className="mt-1 text-sm text-gray-500">
            When a merchant needs a card for a subscription, ad spend, or a contractor, issue it here with its limit set.
          </p>
        </div>
      ) : (
        <TableRoot className="border-t border-gray-200 dark:border-gray-800">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Card</TableHeaderCell>
                <TableHeaderCell>Merchant</TableHeaderCell>
                <TableHeaderCell>Number</TableHeaderCell>
                <TableHeaderCell className="text-right">Spend limit</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Created</TableHeaderCell>
                <TableHeaderCell>
                  <span className="sr-only">Actions</span>
                </TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {cards.map((card) => (
                <TableRow key={card.id}>
                  <TableCell>
                    <Link href={`/cards/${card.id}`} className="font-medium text-gray-900 hover:underline dark:text-gray-50">
                      {card.nickname}
                    </Link>
                    <p className="text-sm text-gray-500">{CARD_CATEGORIES[card.category]}</p>
                  </TableCell>
                  <TableCell>{merchantById(card.merchantId)?.name}</TableCell>
                  <TableCell className="font-mono">{maskCardNumber(card.last4)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(card.spendLimit, card.currency)}</TableCell>
                  <TableCell>
                    <StatusBadge status={card.status} />
                  </TableCell>
                  <TableCell className="text-gray-500">{formatDate(card.createdAt)}</TableCell>
                  <TableCell>
                    <CardActions card={card} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableRoot>
      )}
    </section>
  )
}
