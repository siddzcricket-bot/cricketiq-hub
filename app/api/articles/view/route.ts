import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Count visible article visits, never previews or server renders; cookie is a
// random identifier, not a fingerprint. SQL independently deduplicates views.
export async function POST(request: NextRequest) {
  const agent = request.headers.get('user-agent') ?? '',
    origin = request.headers.get('origin')
  if (
    !agent ||
    /bot|crawler|spider|headless|preview|curl|wget/i.test(agent) ||
    (origin && origin !== request.nextUrl.origin)
  )
    return NextResponse.json({ skipped: true })
  let id: unknown
  try {
    id = (await request.json()).id
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  if (typeof id !== 'string' || !/^\d{1,12}$/.test(id))
    return NextResponse.json({ error: 'Invalid article' }, { status: 400 })
  const existing = request.cookies.get('cricketiq-reader')?.value,
    visitor = existing && /^[0-9a-f-]{36}$/i.test(existing) ? existing : randomUUID(),
    s = await createClient()
  const { data, error } = await s.rpc('record_article_view', {
    p_article: Number(id),
    p_visitor: visitor,
  })
  if (error) return NextResponse.json({ error: 'View not recorded' }, { status: 500 })
  const response = NextResponse.json({ views: data })
  response.cookies.set('cricketiq-reader', visitor, {
    httpOnly: true,
    sameSite: 'lax',
    secure: request.nextUrl.protocol === 'https:',
    maxAge: 365 * 24 * 3600,
    path: '/',
  })
  return response
}
