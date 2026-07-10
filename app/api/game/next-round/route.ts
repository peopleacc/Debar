import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { auth } from '@/lib/auth'
import { withRoomLock } from '@/lib/roomMutex'
import yts from 'youtube-search-api'

export async function POST(req: Request) {
    try {
        const session = await auth()
        if (!session?.user?.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { roomId, expectedCurrentAnswer } = await req.json()

        if (!roomId) {
            return NextResponse.json({ error: 'Room ID wajib diisi' }, { status: 400 })
        }

        // Hanya Host/Co-Host yang boleh memajukan ronde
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
            return NextResponse.json({ error: 'Hanya Host/Co-Host yang bisa memajukan ronde' }, { status: 403 })
        }

        // Diserialkan lewat mutex per-room: timer auto-timeout milik Host dan tombol "Skip
        // Round" milik Co-Host bisa saja terpicu nyaris bersamaan (begitu juga dua klik
        // "Mulai Permainan Sekarang!" di LOBBY). Tanpa ini, keduanya bisa sama-sama membaca
        // game_song_index yang sama dan memajukan dua ronde sekaligus alih-alih satu.
        return await withRoomLock(roomId, async () => {
            // 1. Ambil data room saat ini
            const { data: room, error: roomErr } = await supabaseAdmin
                .from('rooms')
                .select('game_mode_active, game_song_pool, game_song_index, game_song_type, game_correct_answer')
                .eq('id', roomId)
                .single()

            if (roomErr || !room) {
                return NextResponse.json({ error: 'Room tidak ditemukan' }, { status: 404 })
            }

            if (!room.game_mode_active) {
                return NextResponse.json({ error: 'Game tidak aktif' }, { status: 400 })
            }

            // Idempotency guard: kalau jawaban ronde saat ini sudah beda dari yang dikira
            // caller, berarti trigger lain (Host auto-timeout vs Co-Host skip, atau dua klik
            // "Mulai Sekarang" berbarengan) sudah lebih dulu memajukan ronde ini. No-op saja
            // agar tidak memajukan ronde untuk kedua kalinya (skip 2 lagu sekaligus).
            if (typeof expectedCurrentAnswer !== 'undefined' && room.game_correct_answer !== expectedCurrentAnswer) {
                return NextResponse.json({ success: true, skipped: true, reason: 'already_advanced' })
            }

            const songPool: string[] = room.game_song_pool || []
            let nextIndex = 0
            if (room.game_song_index !== null && room.game_song_index !== undefined) {
                nextIndex = room.game_song_index + 1
            }

            // 2. Cek apakah masih ada lagu di pool
            if (nextIndex >= songPool.length) {
                // Pool habis — tentukan pemenang berdasarkan skor tertinggi yang masih aktif,
                // agar modal pemenang tetap muncul (sebelumnya game_correct_answer diset null
                // di sini sehingga modal "WINNER:" di client tidak pernah terpicu saat lagu habis)
                const thirtySecondsAgo = new Date(Date.now() - 30_000).toISOString()
                const { data: topParticipant } = await supabaseAdmin
                    .from('room_participants')
                    .select('user_id, game_score')
                    .eq('room_id', roomId)
                    .gt('last_active_at', thirtySecondsAgo)
                    .gt('game_score', 0)
                    .order('game_score', { ascending: false })
                    .limit(1)
                    .maybeSingle()

                let winnerAnswer: string | null = null
                if (topParticipant) {
                    let winnerName = 'Guest'
                    if (topParticipant.user_id?.startsWith('guest_')) {
                        winnerName = `Guest ${topParticipant.user_id.split('_')[1] || ''}`
                    } else {
                        const { data: userRow } = await supabaseAdmin
                            .from('users')
                            .select('name')
                            .eq('id', topParticipant.user_id)
                            .single()
                        winnerName = userRow?.name || 'Registered User'
                    }
                    winnerAnswer = `WINNER:${winnerName}:${topParticipant.game_score}`
                }

                await supabaseAdmin
                    .from('rooms')
                    .update({
                        game_mode_active: false,
                        game_round_end_at: null,
                        game_correct_answer: winnerAnswer,
                    })
                    .eq('id', roomId)

                // Kirim pesan sistem
                await supabaseAdmin
                    .from('room_chats')
                    .insert({
                        room_id: roomId,
                        user_id: 'SYSTEM',
                        user_name: '📢 SISTEM',
                        message: '🎵 Semua lagu di pool sudah dimainkan! Game berakhir. Terima kasih sudah bermain!',
                    })

                return NextResponse.json({ success: true, gameEnded: true, reason: 'pool_exhausted' })
            }

            // 3. Ambil data lagu berikutnya dari game_quiz_songs berdasarkan video ID
            const nextVideoId = songPool[nextIndex]
            const { data: songData } = await supabaseAdmin
                .from('game_quiz_songs')
                .select('title, artist, youtube_video_id')
                .eq('youtube_video_id', nextVideoId)
                .single()

            if (!songData) {
                return NextResponse.json({ error: 'Lagu berikutnya tidak ditemukan di database' }, { status: 500 })
            }

            // 4. Tentukan video ID yang akan dimainkan
            let videoIdToPlay = songData.youtube_video_id

            // Jika mode KARAOKE, cari video karaoke di YouTube
            if (room.game_song_type === 'KARAOKE') {
                try {
                    const searchQuery = `${songData.artist} ${songData.title} karaoke`
                    const searchResult = await yts.GetListByKeyword(searchQuery, false, 1, [{ type: 'video' }])
                    if (searchResult?.items?.[0]?.id) {
                        videoIdToPlay = searchResult.items[0].id
                    }
                } catch (err) {
                    console.error('Gagal mencari video karaoke, memutar video asli:', err)
                }
            }

            // 5. Reset guessers dan update room untuk ronde baru
            const { error: updateErr } = await supabaseAdmin
                .from('rooms')
                .update({
                    game_song_index: nextIndex,
                    game_correct_answer: songData.title,
                    game_correct_guessers: [],
                    now_playing_yt_id: videoIdToPlay,
                    now_playing_title: 'Tebak Lagu',
                    now_playing_artist: '???',
                    now_playing_cover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=60',
                    is_playing: true,
                    playback_position: 0,
                    game_round_end_at: new Date(Date.now() + 30 * 1000).toISOString(),
                })
                .eq('id', roomId)

            if (updateErr) throw updateErr

            return NextResponse.json({ success: true, roundIndex: nextIndex })
        })
    } catch (err: any) {
        console.error('API game/next-round error:', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}
