import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

// POST: Start playlist — pindahkan semua lagu dari next_playlist ke room_queue aktif
// dan set rooms.playlist_video_ids + mulai memutar
export async function POST(req: Request) {
    try {
        const { roomId } = await req.json()

        if (!roomId) {
            return NextResponse.json({ error: 'roomId required' }, { status: 400 })
        }

        // 1. Ambil semua lagu dari next_playlist
        const { data: nextTracks, error: fetchErr } = await supabaseAdmin
            .from('next_playlist')
            .select('*')
            .eq('room_id', roomId)
            .order('position')
            .order('created_at')

        if (fetchErr) {
            return NextResponse.json({ error: fetchErr.message }, { status: 500 })
        }

        if (!nextTracks || nextTracks.length === 0) {
            // Tidak ada lagu di next playlist — stop playback
            await supabaseAdmin
                .from('rooms')
                .update({
                    is_playing: false,
                    playlist_video_ids: [],
                    playlist_index: 0,
                    playlist_started: false,
                    now_playing_yt_id: null,
                    now_playing_title: null,
                    now_playing_artist: null,
                    now_playing_cover: null,
                    playback_position: 0,
                })
                .eq('id', roomId)

            return NextResponse.json({ ok: true, started: false, message: 'No tracks in next playlist' })
        }

        // 2. Mark semua lagu lama di room_queue sebagai FINISHED
        await supabaseAdmin
            .from('room_queue')
            .update({ status: 'FINISHED' })
            .eq('room_id', roomId)
            .in('status', ['PLAYING', 'PENDING'])

        // 3. Insert lagu-lagu dari next_playlist ke room_queue sebagai PLAYING
        const queueRows = nextTracks.map((t) => ({
            room_id: roomId,
            youtube_video_id: t.youtube_video_id,
            title: t.title,
            artist: t.artist,
            cover_url: t.cover_url,
            added_by: t.added_by,
            status: 'PLAYING',
        }))

        const { error: insertErr } = await supabaseAdmin.from('room_queue').insert(queueRows)
        
        if (insertErr) {
            console.error('room_queue insert error:', insertErr)
            // Rollback status FINISHED? (Idealnya pakai transaction, tapi supabase rpc lebih ribet. Kita kembalikan error saja)
            return NextResponse.json({ error: 'Gagal memasukkan lagu ke playlist play: ' + insertErr.message }, { status: 500 })
        }

        // 4. Buat array video IDs untuk loadPlaylist
        const videoIds = nextTracks.map((t) => t.youtube_video_id)
        const firstTrack = nextTracks[0]

        // 5. Update rooms — set playlist aktif
        await supabaseAdmin
            .from('rooms')
            .update({
                playlist_video_ids: videoIds,
                playlist_index: 0,
                playlist_started: true,
                is_playing: true,
                now_playing_yt_id: firstTrack.youtube_video_id,
                now_playing_title: firstTrack.title,
                now_playing_artist: firstTrack.artist,
                now_playing_cover: firstTrack.cover_url,
                playback_position: 0,
            })
            .eq('id', roomId)

        // 6. Kosongkan next_playlist untuk room ini
        await supabaseAdmin
            .from('next_playlist')
            .delete()
            .eq('room_id', roomId)

        return NextResponse.json({
            ok: true,
            started: true,
            videoIds,
            firstTrack: {
                ytVideoId: firstTrack.youtube_video_id,
                title: firstTrack.title,
                artist: firstTrack.artist,
                coverUrl: firstTrack.cover_url,
            }
        })

    } catch (err: any) {
        console.error('playlist/start error:', err)
        return NextResponse.json({ error: err?.message || 'Unknown error' }, { status: 500 })
    }
}
