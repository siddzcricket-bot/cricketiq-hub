'use server'

import { createClient } from '@/lib/supabase/server'
import ipl from './ipl-2027.json'
import type { RoomSnapshot, RoomSummary, Template } from './auction'

// The browser never receives service-role credentials. Every mutation is
// authorised and version-checked in PostgreSQL, including delegated actions.
export async function createRoom(
  kind: string,
  name: string,
  visibility = 'public',
  schedule: string | null = null,
  inviteHours = 168,
) {
  const s = await createClient()
  const { data, error } = await s.rpc('create_cricket_room_v2', {
    p_kind: kind,
    p_name: name,
    p_visibility: visibility,
    p_schedule: schedule,
    p_invite_hours: inviteHours,
  })
  if (error) throw Error(error.message)
  return data as string
}
export async function joinRoom(code: string) {
  const s = await createClient()
  const { data, error } = await s.rpc('join_cricket_room', { p_code: code })
  if (error) throw Error(error.message)
  return data as { id: string; status: string }
}
export async function readRoom(id: string) {
  const s = await createClient()
  const { data, error } = await s.rpc('read_cricket_room_v2', { p_id: id })
  if (error) throw Error(error.message)
  return data as RoomSnapshot
}
export async function listRooms() {
  const s = await createClient()
  const { data, error } = await s.rpc('list_my_cricket_rooms')
  if (error) throw Error(error.message)
  return (data ?? []) as RoomSummary[]
}
export async function changeRoom(
  id: string,
  version: number,
  action: string,
  payload: Record<string, unknown>,
) {
  const s = await createClient()
  // Use the checked-in IPL snapshot rather than accepting a modified preset
  // from the client. Custom pools remain defined by the auctioneer.
  const p = action === 'setup' && payload.mode === 'ipl2027' ? { ...payload, ...ipl } : payload
  const { data, error } = await s.rpc('manage_cricket_room', {
    p_id: id,
    p_version: version,
    p_action: action,
    p,
  })
  if (error) throw Error(error.message)
  return Number(data)
}
export async function changeTeam(
  id: string,
  version: number,
  action: string,
  p: Record<string, unknown>,
) {
  const s = await createClient()
  const { data, error } = await s.rpc('manage_cricket_team', {
    p_id: id,
    p_version: version,
    p_action: action,
    p,
  })
  if (error) throw Error(error.message)
  return Number(data)
}
export async function listAuctionTemplates() {
  const s = await createClient()
  const { data, error } = await s
    .from('cricket_auction_templates')
    .select('id,name,config')
    .order('created_at', { ascending: false })
    .limit(30)
  if (error) throw Error(error.message)
  return (data ?? []) as Template[]
}
export async function saveAuctionTemplate(id: string, name: string) {
  const s = await createClient()
  const { error } = await s.rpc('save_cricket_auction_template', { p_id: id, p_name: name })
  if (error) throw Error(error.message)
}
export async function deleteAuctionTemplate(id: string) {
  const s = await createClient()
  const { error } = await s.from('cricket_auction_templates').delete().eq('id', id)
  if (error) throw Error(error.message)
}
