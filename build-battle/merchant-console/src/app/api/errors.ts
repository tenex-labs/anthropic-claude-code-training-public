/** The one error shape: `{ error: { message, field? } }` with a message safe to show a user. */
export function apiError(status: number, message: string, field?: string, extra?: Record<string, string>) {
  return Response.json({ error: { message, field, ...extra } }, { status })
}
