import { issueCard, listCards } from "@/data/cards"
import { merchantById } from "@/data/merchants"
import { validateIssueCard } from "@/lib/cards"
import { NextRequest } from "next/server"
import { apiError } from "../errors"

/** Every card, newest first. Never includes a full number. */
export function GET() {
  return Response.json({ cards: listCards() })
}

/**
 * Issues a card. The body is validated against allowlists before it reaches
 * the store; the 201 is the only response that ever carries the full number.
 */
export async function POST(request: NextRequest) {
  const input = validateIssueCard(await request.json().catch(() => null), merchantById)
  if (!input.ok) return apiError(400, input.message, input.field)

  const key = request.headers.get("idempotency-key")?.slice(0, 100) || undefined
  const result = issueCard(input.value, key)
  if (!result.ok) {
    return apiError(409, "This request already issued a card; its number cannot be shown again.", undefined, {
      cardId: result.duplicateOf.id,
    })
  }
  return Response.json({ card: result.card, number: result.number }, { status: 201, headers: { "cache-control": "no-store" } })
}
