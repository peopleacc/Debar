import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { auth } from '@/lib/auth'
import yts from 'youtube-search-api'

export async function POST(req: Request) {
    try {
        const session = await auth()
        if (!session?.user?.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { roomId, scoreLimit, songType, country, songTypeFilter } = await req.json()

        if (!roomId) {
            return NextResponse.json({ error: 'Room ID wajib diisi' }, { status: 400 })
        }

        // Hanya Host/Co-Host yang boleh memulai game — sebelumnya endpoint ini bisa dipanggil
        // siapa saja yang tahu roomId, memotong tombol "Host/Co-Host only" yang cuma hiasan di UI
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
            return NextResponse.json({ error: 'Hanya Host/Co-Host yang bisa memulai game' }, { status: 403 })
        }

        // 1. Ambil data lagu tebak lagu dari DB berdasarkan filter
        let dbQuery = supabaseAdmin.from('game_quiz_songs').select('*')
        
        if (country) {
            dbQuery = dbQuery.ilike('country', country)
        }
        if (songTypeFilter) {
            dbQuery = dbQuery.ilike('song_type', songTypeFilter)
        }

        const { data: songs, error: fetchErr } = await dbQuery
        if (fetchErr) throw fetchErr

        if (!songs || songs.length === 0) {
            return NextResponse.json({ 
                error: 'Tidak ada lagu di bank kuis yang cocok dengan filter tersebut. Silakan isi lagu terlebih dahulu di Halaman Kelola!' 
            }, { status: 400 })
        }

        // 2. Acak (shuffle) lagu menggunakan algoritma Fisher-Yates
        const shuffled = [...songs]
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        const songPoolVideoIds = shuffled.map(s => s.youtube_video_id)

        // 3. Reset skor semua peserta di ruangan ini menjadi 0
        const { error: resetScoresErr } = await supabaseAdmin
            .from('room_participants')
            .update({ game_score: 0 })
            .eq('room_id', roomId)

        if (resetScoresErr) {
            console.error('Error resetting participant scores:', resetScoresErr)
        }

        // 5. Update tabel rooms untuk mengaktifkan game mode dalam status LOBBY
        const { error: updateRoomErr } = await supabaseAdmin
            .from('rooms')
            .update({
                game_mode_active: true,
                game_score_limit: scoreLimit || 50,
                game_song_type: songType || 'MUSIC',
                game_song_pool: songPoolVideoIds,
                game_song_index: -1, // Indeks -1 menandakan game di lobby (belum dimulai)
                game_correct_answer: 'LOBBY',
                game_correct_guessers: [],
                now_playing_yt_id: null,
                now_playing_title: 'Tebak Lagu (Lobby)',
                now_playing_artist: '???',
                now_playing_cover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=60', // Placeholder
                is_playing: false,
                playback_position: 0,
                game_round_end_at: null
            })
            .eq('id', roomId)

        if (updateRoomErr) throw updateRoomErr

        return NextResponse.json({ success: true })
    } catch (err: any) {
        console.error('API game/start error:', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}
