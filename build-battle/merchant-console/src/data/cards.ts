import { generateCardNumber, IssueCardInput, nextCardStatus } from "@/lib/cards"
import { randomBytes, randomInt } from "node:crypto"
import { GENERATED_AT } from "./generate"
import { store } from "./store"
import { Card, CardAction } from "./types"

/** "Now" in app time: GENERATED_AT plus time since boot, so new cards sort after seed data. */
const appNow = () => new Date(GENERATED_AT.getTime() + Date.now() - store.startedAt).toISOString()

export const listCards = () => [...store.cards].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
export const cardById = (id: string) => store.cards.find((card) => card.id === id) ?? null

/**
 * Issues a card. The number is generated here, server-side, and returned once;
 * the stored card keeps only the last four. A repeated idempotency key
 * returns the existing card and never the number.
 */
export function issueCard(input: IssueCardInput, idempotencyKey?: string) {
  const existing = idempotencyKey && cardById(store.cardIdempotency.get(idempotencyKey) ?? "")
  if (existing) return { ok: false as const, duplicateOf: existing }

  const number = generateCardNumber(() => randomInt(10))
  const at = appNow()
  const card: Card = {
    ...input,
    id: `card_${randomBytes(6).toString("hex")}`,
    last4: number.slice(-4),
    numberRef: `cref_${randomBytes(8).toString("hex")}`,
    spent: 0,
    status: "active",
    createdAt: at,
    events: [{ type: "issued", at }],
  }
  store.cards.push(card)
  if (idempotencyKey) store.cardIdempotency.set(idempotencyKey, card.id)
  return { ok: true as const, card, number }
}

const EVENT = { freeze: "frozen", unfreeze: "unfrozen", cancel: "cancelled" } as const

/** Applies a status change through the state machine and records it as an event. */
export function transitionCard(id: string, action: CardAction) {
  const card = cardById(id)
  if (!card) return { ok: false as const, status: 404, message: "Card not found." }
  const next = nextCardStatus(card.status, action)
  if (!next.ok) return { ok: false as const, status: 409, message: next.message }
  card.status = next.value
  card.events.push({ type: EVENT[action], at: appNow() })
  return { ok: true as const, card }
}
