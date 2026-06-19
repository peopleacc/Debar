import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url)
    const roomId = searchParams.get('roomId')
    const status = searchParams.get('status') || 'PENDING'

    if (!roomId) return NextResponse.json({ error: 'roomId required' }, { status: 400 })

    const { data, error } = await supabaseAdmin
        .from('room_queue')
        .select('*')
        .eq('room_id', roomId)
        .eq('status', status)
        .order('id') // urutkan berdasarkan id agar sesuai urutan insert

    if (error) return NextResponse.json({ error }, { status: 500 })
    return NextResponse.json(data)
}

export async function POST(req: Request) {
    const { roomId, tracks, addedBy } = await req.json()

    const rows = tracks.map((t: any) => ({
        room_id: roomId,
        youtube_video_id: t.youtube_video_id,
        title: t.title,
        artist: t.artist,
        cover_url: t.cover_url,
        added_by: addedBy,
        status: 'PENDING',
    }))

    const { data, error } = await supabaseAdmin.from('room_queue').insert(rows).select()

    if (error) return NextResponse.json({ error }, { status: 500 })
    return NextResponse.json(data)
}