import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { auth } from '@/lib/auth'

export async function POST(req: Request) {
    try {
        const session = await auth()
        if (!session?.user?.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { roomId } = await req.json()
        if (!roomId) {
            return NextResponse.json({ error: 'Room ID wajib diisi' }, { status: 400 })
        }

        // Hanya Host/Co-Host yang boleh menghentikan game
        const { data: authRoom, error: authRoomErr } = await supabaseAdmin
            .from('rooms')
            .select('host_id, co_host_ids')
            .eq('id', roomId)
            .single()

        if (authRoomErr || !authRoom) {
            return NextResponse.json({ error: 'Room tidak ditemukan' }, { status: 404 })
        }

        const isAuthorized = authRoom.host_id === session.user.id || (authRoom.co_host_ids || []).includes(session.user.id)
        if (!isAuthorized) {
            return NextResponse.json({ error: 'Hanya Host/Co-Host yang bisa menghentikan game' }, { status: 403 })
        }

        const { error } = await supabaseAdmin
            .from('rooms')
            .update({
                game_mode_active: false,
                game_round_end_at: null,
                game_correct_answer: null,
                game_correct_guessers: [],
                game_song_pool: [],
                game_song_index: 0,
                now_playing_title: 'Game Selesai',
                now_playing_artist: '???',
                is_playing: false
            })
            .eq('id', roomId)

        if (error) throw error
        return NextResponse.json({ success: true })
    } catch (err: any) {
        console.error('API game/stop error:', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}
