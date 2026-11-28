import type { Card, CardAction, CardCategory, CardStatus, Currency, Merchant } from "@/data/types"

/**
 * Card rules (NWP-201): number generation, masking, the status state machine,
 * and validation of an issue request. Type-only imports, so the dialog can
 * share these allowlists. Randomness is injected; only the server calls
 * generateCardNumber.
 */

export const CARD_BIN = "4242"
export const CARD_CURRENCIES: readonly Currency[] = ["USD", "EUR", "GBP"]
export const MAX_SPEND_LIMIT = 5_000_000
export const NICKNAME_MAX_LENGTH = 40
export const CARD_CATEGORIES: Record<CardCategory, string> = {
  advertising: "Advertising",
  software: "Software & subscriptions",
  travel: "Travel",
  contractors: "Contractors",
  office_supplies: "Office supplies",
}

/** Luhn check digit for digits that do not yet carry one. */
export function luhnCheckDigit(partial: string): number {
  let sum = 0
  for (let i = 0; i < partial.length; i++) {
    let digit = Number(partial[partial.length - 1 - i])
    if (i % 2 === 0) digit = digit * 2 > 9 ? digit * 2 - 9 : digit * 2
    sum += digit
  }
  return (10 - (sum % 10)) % 10
}

export const isValidLuhn = (number: string) =>
  /^\d{2,}$/.test(number) && luhnCheckDigit(number.slice(0, -1)) === Number(number.at(-1))

/** 16 digits on the 4242 test BIN with a valid check digit. `randomDigit` returns 0–9. */
export function generateCardNumber(randomDigit: () => number): string {
  let body = CARD_BIN
  while (body.length < 15) body += String(randomDigit())
  return body + luhnCheckDigit(body)
}

export const maskCardNumber = (last4: string) => `•••• ${last4}`
export const groupCardNumber = (number: string) => number.replace(/(\d{4})(?=\d)/g, "$1 ")

type Result<T> = { ok: true; value: T } | { ok: false; message: string }

/** `active ⇄ frozen`, either to `cancelled`; `cancelled` is terminal. */
const TRANSITIONS: Record<CardStatus, Partial<Record<CardAction, CardStatus>>> = {
  active: { freeze: "frozen", cancel: "cancelled" },
  frozen: { unfreeze: "active", cancel: "cancelled" },
  cancelled: {},
}

export function nextCardStatus(status: CardStatus, action: CardAction): Result<CardStatus> {
  const next = TRANSITIONS[status][action]
  if (next) return { ok: true, value: next }
  return {
    ok: false,
    message: status === "cancelled" ? "This card is cancelled and cannot be changed." : `Cannot ${action} a ${status} card.`,
  }
}

export function parseCardAction(raw: unknown): Result<CardAction> {
  return raw === "freeze" || raw === "unfreeze" || raw === "cancel"
    ? { ok: true, value: raw }
    : { ok: false, message: "Unknown card action." }
}

export type IssueCardInput = Pick<Card, "merchantId" | "nickname" | "spendLimit" | "currency" | "category">

type Invalid = { ok: false; field: keyof IssueCardInput; message: string }
const invalid = (field: keyof IssueCardInput, message: string): Invalid => ({ ok: false, field, message })

/**
 * Validates an issue request from the client against allowlists, rejecting
 * early with the field at fault. `spendLimit` must be integer minor units.
 */
export function validateIssueCard(
  body: unknown,
  findMerchant: (id: string) => Merchant | undefined,
): { ok: true; value: IssueCardInput } | Invalid {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>

  const merchant = typeof input.merchantId === "string" ? findMerchant(input.merchantId) : undefined
  if (!merchant) return invalid("merchantId", "Choose a merchant.")

  const nickname = typeof input.nickname === "string" ? input.nickname.trim() : ""
  if (!nickname) return invalid("nickname", "Give the card a nickname.")
  if (nickname.length > NICKNAME_MAX_LENGTH) return invalid("nickname", `Keep the nickname to ${NICKNAME_MAX_LENGTH} characters.`)

  const limit = input.spendLimit
  if (typeof limit !== "number" || !Number.isSafeInteger(limit)) {
    return invalid("spendLimit", "Spend limit must be a whole number of minor units.")
  }
  if (limit <= 0) return invalid("spendLimit", "Spend limit must be more than zero.")
  if (limit > MAX_SPEND_LIMIT) return invalid("spendLimit", "Spend limit cannot exceed 5,000,000 minor units.")

  const currency = input.currency as Currency
  if (!CARD_CURRENCIES.includes(currency)) return invalid("currency", "Currency must be USD, EUR, or GBP.")
  // A card spends in its merchant's settlement currency.
  if (currency !== merchant.currency) {
    return invalid("currency", `${merchant.name} settles in ${merchant.currency}, so the card must too.`)
  }

  const category = input.category as CardCategory
  if (!Object.hasOwn(CARD_CATEGORIES, category)) return invalid("category", "Choose a spending category.")

  return { ok: true, value: { merchantId: merchant.id, nickname, spendLimit: limit, currency, category } }
}
