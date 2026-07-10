import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import yts from 'youtube-search-api'

const spotifyUrlInfo = require('spotify-url-info')
const { getTracks } = spotifyUrlInfo(fetch)

export async function GET() {
    try {
        const { data, error } = await supabaseAdmin
            .from('game_quiz_songs')
            .select('*')
            .order('created_at', { ascending: false })

        if (error) throw error
        return NextResponse.json(data)
    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json()
        const { action } = body

        if (action === 'add_manual') {
            const { title, artist, country, song_type, youtube_video_id } = body

            if (!title || !artist || !country || !song_type || !youtube_video_id) {
                return NextResponse.json({ error: 'Semua kolom harus diisi' }, { status: 400 })
            }

            const { data, error } = await supabaseAdmin
                .from('game_quiz_songs')
                .insert([{ title, artist, country, song_type, youtube_video_id }])
                .select()

            if (error) throw error
            return NextResponse.json(data[0])
        }

        if (action === 'import_spotify') {
            const { url, country, song_type } = body

            if (!url || !country || !song_type) {
                return NextResponse.json({ error: 'URL, Negara, dan Tipe Lagu wajib diisi' }, { status: 400 })
            }

            let tracks
            try {
                tracks = await getTracks(url)
            } catch {
                return NextResponse.json({ error: 'URL Spotify tidak valid' }, { status: 400 })
            }

            // Batasi 50 lagu per import demi kestabilan API
            const slicedTracks = tracks.slice(0, 50)

            const results = await Promise.all(
                slicedTracks.map(async (track: any) => {
                    const query = `lirik lagu ${track.name} ${track.artist ?? ''}`
                    try {
                        const result = await yts.GetListByKeyword(query, false, 1, [{ type: 'video' }])
                        const video = result.items?.[0]
                        if (video?.id) {
                            return {
                                youtube_video_id: video.id,
                                title: track.name,
                                artist: track.artist ?? '',
                                country,
                                song_type
                            }
                        }
                    } catch (err) {
                        console.error('Gagal mencari YouTube ID untuk track:', track.name, err)
                    }
                    return null
                })
            )

            // Filter out nulls
            const validSongs = results.filter((r) => r !== null)

            if (validSongs.length === 0) {
                return NextResponse.json({ error: 'Tidak ada video YouTube yang cocok untuk track di playlist ini' }, { status: 400 })
            }

            const { data, error } = await supabaseAdmin
                .from('game_quiz_songs')
                .insert(validSongs)
                .select()

            if (error) throw error
            return NextResponse.json({ message: `Berhasil mengimpor ${validSongs.length} lagu`, data })
        }

        return NextResponse.json({ error: 'Aksi tidak valid' }, { status: 400 })
    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}

export async function DELETE(req: Request) {
    try {
        const { searchParams } = new URL(req.url)
        const id = searchParams.get('id')

        if (!id) {
            return NextResponse.json({ error: 'ID wajib dikirim' }, { status: 400 })
        }

        const { error } = await supabaseAdmin
            .from('game_quiz_songs')
            .delete()
            .eq('id', id)

        if (error) throw error
        return NextResponse.json({ success: true })
    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}
