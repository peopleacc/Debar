import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

// GET: Ambil semua lagu dari next_playlist berdasarkan roomId
export async function GET(req: Request) {
    const { searchParams } = new URL(req.url)
    const roomId = searchParams.get('roomId')

    if (!roomId) return NextResponse.json({ error: 'roomId required' }, { status: 400 })

    const { data, error } = await supabaseAdmin
        .from('next_playlist')
        .select('*')
        .eq('room_id', roomId)
        .order('position')
        .order('created_at')

    if (error) return NextResponse.json({ error }, { status: 500 })
    return NextResponse.json(data)
}

// POST: Tambah lagu baru ke next_playlist
export async function POST(req: Request) {
    const { roomId, tracks, addedBy } = await req.json()

    if (!roomId || !tracks || !Array.isArray(tracks)) {
        return NextResponse.json({ error: 'roomId and tracks required' }, { status: 400 })
    }

    // Ambil posisi terakhir untuk auto-increment
    const { data: lastItem } = await supabaseAdmin
        .from('next_playlist')
        .select('position')
        .eq('room_id', roomId)
        .order('position', { ascending: false })
        .limit(1)
        .single()

    let nextPosition = (lastItem?.position ?? -1) + 1

    const rows = tracks.map((t: any) => ({
        room_id: roomId,
        youtube_video_id: t.youtube_video_id,
        title: t.title,
        artist: t.artist,
        cover_url: t.cover_url,
        added_by: addedBy,
        position: nextPosition++,
    }))

    const { data, error } = await supabaseAdmin.from('next_playlist').insert(rows).select()

    if (error) return NextResponse.json({ error }, { status: 500 })
    return NextResponse.json(data)
}

// DELETE: Hapus lagu tertentu dari next_playlist
export async function DELETE(req: Request) {
    const { id } = await req.json()

    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

    const { error } = await supabaseAdmin
        .from('next_playlist')
        .delete()
        .eq('id', id)

    if (error) return NextResponse.json({ error }, { status: 500 })
    return NextResponse.json({ ok: true })
}
