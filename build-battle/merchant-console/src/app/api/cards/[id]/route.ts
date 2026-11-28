import { cardById, transitionCard } from "@/data/cards"
import { parseCardAction } from "@/lib/cards"
import { NextRequest } from "next/server"
import { apiError } from "../../errors"

type Params = { params: Promise<{ id: string }> }

/** One card. Never includes the full number. */
export async function GET(_: NextRequest, { params }: Params) {
  const card = cardById((await params).id)
  return card ? Response.json({ card }) : apiError(404, "Card not found.")
}

/** `{ action: "freeze" | "unfreeze" | "cancel" }`, guarded by the state machine. */
export async function PATCH(request: NextRequest, { params }: Params) {
  const body = await request.json().catch(() => null)
  const action = parseCardAction(body?.action)
  if (!action.ok) return apiError(400, action.message, "action")
  const result = transitionCard((await params).id, action.value)
  return result.ok ? Response.json({ card: result.card }) : apiError(result.status, result.message)
}
