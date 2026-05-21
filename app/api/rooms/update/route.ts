import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function POST(req: Request) {
    const { roomId, track, isPlaying, currentTimestamp } = await req.json()

    const { error } = await supabaseAdmin
        .from('rooms')
        .update({
            now_playing_yt_id: track?.ytVideoId ?? null,
            now_playing_title: track?.title ?? null,
            now_playing_artist: track?.artist ?? null,
            now_playing_cover: track?.coverUrl ?? null,
            is_playing: isPlaying,
            playback_position: currentTimestamp ?? 0,
        })
        .eq('id', roomId)

    if (error) return NextResponse.json({ error }, { status: 500 })
    return NextResponse.json({ ok: true })
}