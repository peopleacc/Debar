import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function POST(req: Request) {
    try {
        const { roomId, track, isPlaying, currentTimestamp, playlistIndex } = await req.json()

        if (!roomId) {
            return NextResponse.json({ error: 'roomId is required' }, { status: 400 })
        }

        const updateData: any = {
            is_playing: isPlaying ?? false,
            playback_position: currentTimestamp ?? 0,
        }

        // Update now playing fields jika track diberikan
        if (track !== undefined) {
            updateData.now_playing_yt_id = track?.ytVideoId ?? null
            updateData.now_playing_title = track?.title ?? null
            updateData.now_playing_artist = track?.artist ?? null
            updateData.now_playing_cover = track?.coverUrl ?? null
        }

        // Update playlist index jika diberikan
        if (playlistIndex !== undefined) {
            updateData.playlist_index = playlistIndex
        }

        const { error } = await supabaseAdmin
            .from('rooms')
            .update(updateData)
            .eq('id', roomId)

        if (error) {
            console.error('rooms/update error:', error)
            return NextResponse.json({ error: error.message }, { status: 500 })
        }
        return NextResponse.json({ ok: true })
    } catch (err: any) {
        console.error('rooms/update catch:', err)
        return NextResponse.json({ error: err?.message || 'Unknown error' }, { status: 500 })
    }
}