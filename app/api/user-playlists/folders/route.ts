import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { auth } from '@/lib/auth'

// GET: Ambil semua folder/playlist milik user
export async function GET() {
    const session = await auth()
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    // Blokir guest user
    if (session.user.id.startsWith('guest_')) {
        return NextResponse.json([], { status: 200 })
    }

    const { data, error } = await supabaseAdmin
        .from('user_playlist_folders')
        .select('id, name, created_at')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: true })

    if (error) {
        console.error('GET /api/user-playlists/folders error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json(data || [])
}

// POST: Buat playlist baru
export async function POST(req: Request) {
    const session = await auth()
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (session.user.id.startsWith('guest_')) {
        return NextResponse.json({ error: 'Guest tidak bisa membuat playlist' }, { status: 403 })
    }

    const { name } = await req.json()
    if (!name?.trim()) return NextResponse.json({ error: 'Nama playlist wajib diisi' }, { status: 400 })

    // Cek nama duplikat untuk user yang sama
    const { data: existing } = await supabaseAdmin
        .from('user_playlist_folders')
        .select('id')
        .eq('user_id', session.user.id)
        .eq('name', name.trim())
        .maybeSingle()

    if (existing) {
        return NextResponse.json({ error: 'Playlist dengan nama ini sudah ada' }, { status: 409 })
    }

    const { data, error } = await supabaseAdmin
        .from('user_playlist_folders')
        .insert({ user_id: session.user.id, name: name.trim().slice(0, 60) })
        .select('id, name, created_at')
        .single()

    if (error) {
        console.error('POST /api/user-playlists/folders error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json(data)
}

// DELETE: Hapus playlist (songs ikut terhapus karena ON DELETE CASCADE)
export async function DELETE(req: Request) {
    const session = await auth()
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { id } = await req.json()
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

    // Verifikasi kepemilikan sebelum hapus
    const { data: folder } = await supabaseAdmin
        .from('user_playlist_folders')
        .select('id, user_id')
        .eq('id', id)
        .maybeSingle()

    if (!folder) {
        return NextResponse.json({ error: 'Playlist tidak ditemukan' }, { status: 404 })
    }

    if (folder.user_id !== session.user.id) {
        return NextResponse.json({ error: 'Kamu tidak punya akses ke playlist ini' }, { status: 403 })
    }

    const { error } = await supabaseAdmin
        .from('user_playlist_folders')
        .delete()
        .eq('id', id)

    if (error) {
        console.error('DELETE /api/user-playlists/folders error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json({ ok: true })
}
