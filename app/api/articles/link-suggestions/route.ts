import { NextResponse } from 'next/server'
import { createPublicClient } from '@/lib/supabase/public'
export async function GET(request: Request) {
  const term=new URL(request.url).searchParams.get('q')?.trim().replace(/[%_,()*]/g,' ').slice(0,80)
  if(!term||term.length<3)return NextResponse.json([])
  const {data,error}=await createPublicClient().from('article_public_catalog').select('title,slug').ilike('title','%'+term+'%').order('published_at',{ascending:false}).limit(6)
  return NextResponse.json(error?[]:data??[])
}
