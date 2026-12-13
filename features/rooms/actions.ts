'use server'
import {createClient} from '@/lib/supabase/server'

// Create a room through the authenticated database RPC.
export async function createRoom(kind:string,name:string){const s=await createClient();const {data,error}=await s.rpc('create_cricket_room',{p_kind:kind,p_name:name});if(error)throw new Error(error.message);return data as string}

// Read the public snapshot and resolve the current participant's permissions.
export async function readRoom(id:string){const s=await createClient();const {data:{user}}=await s.auth.getUser();const {data,error}=await s.from('cricket_rooms').select('*').eq('id',id).single();if(error)throw new Error(error.message);const {data:member}=user?await s.from('cricket_room_members').select('role,team').eq('room_id',id).eq('user_id',user.id).maybeSingle():{data:null};return {room:data,host:user?.id===data.host,member,userId:user?.id??null}}

// Submit a versioned mutation; authorization and concurrency checks run in PostgreSQL.
export async function changeRoom(id:string,version:number,action:string,p:unknown){const s=await createClient();const {error}=await s.rpc('manage_cricket_room',{p_id:id,p_version:version,p_action:action,p});if(error)throw new Error(error.message)}
