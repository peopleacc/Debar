import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

// GET: Ambil lagu dalam playlist milik host dari room tertentu
// Query params: playlistId, roomId (roomId sebagai validasi bahwa user boleh akses)
export async function GET(req: Request) {
    const { searchParams } = new URL(req.url)
    const playlistId = searchParams.get('playlistId')
    const roomId = searchParams.get('roomId')

    if (!playlistId || !roomId) {
        return NextResponse.json({ error: 'playlistId dan roomId required' }, { status: 400 })
    }

    // Ambil host_id dari room
    const { data: room, error: roomError } = await supabaseAdmin
        .from('rooms')
        .select('host_id')
        .eq('id', roomId)
        .single()

    if (roomError || !room) {
        return NextResponse.json({ error: 'Room tidak ditemukan' }, { status: 404 })
    }

    // Pastikan playlist ini memang milik host dari room tersebut
    const { data: folder } = await supabaseAdmin
        .from('user_playlist_folders')
        .select('id')
        .eq('id', playlistId)
        .eq('user_id', room.host_id)
        .maybeSingle()

    if (!folder) {
        return NextResponse.json({ error: 'Playlist tidak ditemukan atau bukan milik host' }, { status: 404 })
    }

    // Ambil semua lagu dalam playlist
    const { data, error } = await supabaseAdmin
        .from('user_playlist_songs')
        .select('id, playlist_id, youtube_video_id, title, artist, cover_url, position')
        .eq('playlist_id', playlistId)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true })

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data || [])
}
