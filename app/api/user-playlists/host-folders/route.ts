import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

// GET: Ambil semua playlist folders milik host dari room tertentu
// Query params: roomId
export async function GET(req: Request) {
    const { searchParams } = new URL(req.url)
    const roomId = searchParams.get('roomId')

    if (!roomId) {
        return NextResponse.json({ error: 'roomId required' }, { status: 400 })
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

    const hostId = room.host_id

    // Ambil semua playlist milik host
    const { data: folders, error: foldersError } = await supabaseAdmin
        .from('user_playlist_folders')
        .select('id, name, created_at')
        .eq('user_id', hostId)
        .order('created_at', { ascending: true })

    if (foldersError) {
        return NextResponse.json({ error: foldersError.message }, { status: 500 })
    }

    return NextResponse.json(folders || [])
}
