import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { auth } from '@/lib/auth'

// GET: Ambil lagu dalam playlist tertentu
export async function GET(req: Request) {
    const session = await auth()
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { searchParams } = new URL(req.url)
    const playlistId = searchParams.get('playlistId')
    if (!playlistId) return NextResponse.json({ error: 'playlistId required' }, { status: 400 })

    // Verifikasi playlist ini milik user yang request
    const { data: folder } = await supabaseAdmin
        .from('user_playlist_folders')
        .select('id')
        .eq('id', playlistId)
        .eq('user_id', session.user.id)
        .maybeSingle()

    if (!folder) {
        return NextResponse.json({ error: 'Playlist tidak ditemukan atau bukan milikmu' }, { status: 404 })
    }

    const { data, error } = await supabaseAdmin
        .from('user_playlist_songs')
        .select('id, playlist_id, youtube_video_id, title, artist, cover_url, position')
        .eq('playlist_id', playlistId)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true })

    if (error) {
        console.error('GET /api/user-playlists/songs error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json(data || [])
}

// POST: Tambah lagu ke playlist
export async function POST(req: Request) {
    const session = await auth()
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (session.user.id.startsWith('guest_')) {
        return NextResponse.json({ error: 'Guest tidak bisa menambah lagu ke playlist' }, { status: 403 })
    }

    const { playlistId, youtube_video_id, title, artist, cover_url } = await req.json()

    if (!playlistId || !youtube_video_id || !title) {
        return NextResponse.json(
            { error: 'playlistId, youtube_video_id, dan title wajib diisi' },
            { status: 400 }
        )
    }

    // Pastikan playlist ini milik user yang request
    const { data: folder } = await supabaseAdmin
        .from('user_playlist_folders')
        .select('id')
        .eq('id', playlistId)
        .eq('user_id', session.user.id)
        .maybeSingle()

    if (!folder) {
        return NextResponse.json({ error: 'Playlist tidak ditemukan atau bukan milikmu' }, { status: 404 })
    }

    // Cek duplikat lagu dalam playlist yang sama
    const { data: existing } = await supabaseAdmin
        .from('user_playlist_songs')
        .select('id')
        .eq('playlist_id', playlistId)
        .eq('youtube_video_id', youtube_video_id)
        .maybeSingle()

    if (existing) {
        return NextResponse.json({ error: 'Lagu sudah ada di playlist ini' }, { status: 409 })
    }

    // Hitung posisi berikutnya (auto-increment)
    const { data: lastItem } = await supabaseAdmin
        .from('user_playlist_songs')
        .select('position')
        .eq('playlist_id', playlistId)
        .order('position', { ascending: false })
        .limit(1)
        .maybeSingle()

    const nextPosition = (lastItem?.position ?? -1) + 1

    const { data, error } = await supabaseAdmin
        .from('user_playlist_songs')
        .insert({
            playlist_id: playlistId,
            youtube_video_id,
            title: title.slice(0, 200),
            artist: artist?.slice(0, 100) || '',
            cover_url: cover_url || '',
            position: nextPosition,
        })
        .select('id, playlist_id, youtube_video_id, title, artist, cover_url, position')
        .single()

    if (error) {
        console.error('POST /api/user-playlists/songs error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json(data)
}

// DELETE: Hapus lagu dari playlist
export async function DELETE(req: Request) {
    const session = await auth()
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { id } = await req.json()
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

    // Verifikasi lagu ini ada di playlist milik user yang request
    const { data: song } = await supabaseAdmin
        .from('user_playlist_songs')
        .select('id, playlist_id')
        .eq('id', id)
        .maybeSingle()

    if (!song) {
        return NextResponse.json({ error: 'Lagu tidak ditemukan' }, { status: 404 })
    }

    // Cek apakah playlist pemilik lagu adalah milik user
    const { data: folder } = await supabaseAdmin
        .from('user_playlist_folders')
        .select('id')
        .eq('id', song.playlist_id)
        .eq('user_id', session.user.id)
        .maybeSingle()

    if (!folder) {
        return NextResponse.json({ error: 'Kamu tidak punya akses ke lagu ini' }, { status: 403 })
    }

    const { error } = await supabaseAdmin
        .from('user_playlist_songs')
        .delete()
        .eq('id', id)

    if (error) {
        console.error('DELETE /api/user-playlists/songs error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json({ ok: true })
}
