import { handleTutorRequest } from '@/lib/ai/tutor'

// Per-request, server-only: reads env (provider, key, limits) at runtime and keeps the key off the client.
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: Request): Promise<Response> {
  return handleTutorRequest(req)
}
