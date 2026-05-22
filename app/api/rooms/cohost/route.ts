import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { auth } from '@/lib/auth'

export async function POST(req: Request) {
    const session = await auth()
    if (!session?.user?.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { roomId, targetUserId, action } = await req.json()
    // action: 'promote' | 'demote'

    if (!roomId || !targetUserId || !action) {
        return NextResponse.json({ error: 'roomId, targetUserId, dan action wajib diisi' }, { status: 400 })
    }

    // Cek apakah yang request ini adalah Host asli
    const { data: room, error: roomError } = await supabaseAdmin
        .from('rooms')
        .select('host_id, co_host_ids')
        .eq('id', roomId)
        .single()

    if (roomError || !room) {
        return NextResponse.json({ error: 'Room tidak ditemukan' }, { status: 404 })
    }

    if (room.host_id !== session.user.id) {
        return NextResponse.json({ error: 'Hanya Host yang bisa mengubah peran' }, { status: 403 })
    }

    const currentCoHosts: string[] = room.co_host_ids || []
    let updatedCoHosts: string[]

    if (action === 'promote') {
        // Tambahkan targetUserId ke co_host_ids jika belum ada
        if (currentCoHosts.includes(targetUserId)) {
            return NextResponse.json({ message: 'User sudah menjadi Co-Host' })
        }
        updatedCoHosts = [...currentCoHosts, targetUserId]
    } else if (action === 'demote') {
        // Hapus targetUserId dari co_host_ids
        updatedCoHosts = currentCoHosts.filter(id => id !== targetUserId)
    } else {
        return NextResponse.json({ error: 'Action tidak valid. Gunakan "promote" atau "demote"' }, { status: 400 })
    }

    const { error: updateError } = await supabaseAdmin
        .from('rooms')
        .update({ co_host_ids: updatedCoHosts })
        .eq('id', roomId)

    if (updateError) {
        return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    return NextResponse.json({ 
        success: true, 
        action,
        co_host_ids: updatedCoHosts 
    })
}
