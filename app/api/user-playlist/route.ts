import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { auth } from '@/lib/auth'

// GET: ambil semua lagu di playlist pribadi user
export async function GET(req: Request) {
    const session = await auth()
    if (!session?.user?.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data, error } = await supabaseAdmin
        .from('user_playlists')
        .select('*')
        .eq('user_id', session.user.id)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true })

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data || [])
}

// POST: tambah lagu ke playlist pribadi
export async function POST(req: Request) {
    const session = await auth()
    if (!session?.user?.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { youtube_video_id, title, artist, cover_url } = await req.json()
    if (!youtube_video_id || !title) {
        return NextResponse.json({ error: 'youtube_video_id dan title wajib diisi' }, { status: 400 })
    }

    // Cek duplikat
    const { data: existing } = await supabaseAdmin
        .from('user_playlists')
        .select('id')
        .eq('user_id', session.user.id)
        .eq('youtube_video_id', youtube_video_id)
        .single()

    if (existing) {
        return NextResponse.json({ error: 'Lagu ini sudah ada di playlist kamu' }, { status: 409 })
    }

    // Ambil posisi terakhir
    const { data: lastItem } = await supabaseAdmin
        .from('user_playlists')
        .select('position')
        .eq('user_id', session.user.id)
        .order('position', { ascending: false })
        .limit(1)
        .single()

    const nextPosition = (lastItem?.position ?? -1) + 1

    const { data, error } = await supabaseAdmin
        .from('user_playlists')
        .insert({
            user_id: session.user.id,
            youtube_video_id,
            title: title.slice(0, 200),
            artist: artist?.slice(0, 100) || '',
            cover_url: cover_url || '',
            position: nextPosition,
        })
        .select()
        .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data)
}

// DELETE: hapus lagu dari playlist pribadi
export async function DELETE(req: Request) {
    const session = await auth()
    if (!session?.user?.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await req.json()
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

    // Pastikan hanya bisa hapus milik sendiri
    const { error } = await supabaseAdmin
        .from('user_playlists')
        .delete()
        .eq('id', id)
        .eq('user_id', session.user.id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
}
