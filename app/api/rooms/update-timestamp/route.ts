import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function POST(req: Request) {
    const { roomId, currentTimestamp, videoId } = await req.json()

    if (!roomId) return NextResponse.json({ error: 'roomId required' }, { status: 400 })

    // Hindari race condition: HANYA update timestamp jika lagu yang berjalan saat ini 
    // sama dengan lagu yang dilaporkan oleh Host (videoId).
    // Jika tidak sama (lagu sudah berganti), abaikan updatenya.
    let query = supabaseAdmin
        .from('rooms')
        .update({ playback_position: currentTimestamp ?? 0 })
        .eq('id', roomId)

    if (videoId) {
        query = query.eq('now_playing_yt_id', videoId)
    }

    const { error } = await query

    if (error) return NextResponse.json({ error }, { status: 500 })
    return NextResponse.json({ ok: true })
}

