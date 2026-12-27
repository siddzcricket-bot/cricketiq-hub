import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

async function adminClient() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return null
  const { data } = await client.rpc('is_admin')
  return data === true ? client : null
}
export async function GET() {
  const client = await adminClient()
  if (!client) return NextResponse.json({ error:'Access denied' }, { status:403 })
  const { data, error } = await client.rpc('admin_notification_feed')
  if (error) return NextResponse.json({ error:'Notifications unavailable' }, { status:503 })
  return NextResponse.json(data, { headers: { 'Cache-Control':'private, no-store' } })
}
export async function POST(request: Request) {
  const client = await adminClient()
  if (!client) return NextResponse.json({ error:'Access denied' }, { status:403 })
  if (request.headers.get('origin') !== new URL(request.url).origin) return NextResponse.json({ error:'Invalid origin' }, { status:403 })
  const body = await request.json().catch(()=>null)
  if (!Number.isSafeInteger(body?.through) || body.through < 1) return NextResponse.json({ error:'Invalid notification' }, { status:400 })
  const { error } = await client.rpc('mark_admin_notifications_read', { p_through:body.through })
  return NextResponse.json({ ok:!error }, { status:error?503:200 })
}
