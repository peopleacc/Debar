import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { auth } from '@/lib/auth'

export async function POST(req: Request) {
    const session = await auth()
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { roomId, password } = await req.json()
    if (!roomId) return NextResponse.json({ error: 'roomId diperlukan' }, { status: 400 })

    const { data: room, error } = await supabaseAdmin
        .from('rooms')
        .select('id, room_password, host_id')
        .eq('id', roomId)
        .single()

    if (error || !room) return NextResponse.json({ error: 'Room tidak ditemukan' }, { status: 404 })

    // Host selalu punya akses penuh
    const isHost = room.host_id === session.user.id

    if (!isHost && room.room_password) {
        if (!password || password !== room.room_password) {
            return NextResponse.json({ error: 'Password salah!' }, { status: 401 })
        }
    }

    // Berikan akses via cookie
    const response = NextResponse.json({ success: true, roomId })
    response.cookies.set(`room_access_${roomId}`, '1', {
        httpOnly: true,
        maxAge: 60 * 60 * 24 * 7, // 7 hari
        path: '/',
        sameSite: 'lax',
    })
    return response
}
