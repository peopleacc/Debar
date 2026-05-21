import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function POST(req: Request) {
    const { roomCode } = await req.json()

    const { data, error } = await supabaseAdmin
        .from('rooms')
        .select('id, room_code')
        .eq('room_code', roomCode.toUpperCase().trim())
        .single()

    if (error || !data) {
        return NextResponse.json({ error: 'Room tidak ditemukan' }, { status: 404 })
    }

    // Bergabung via kode = akses langsung (tanpa perlu password)
    const response = NextResponse.json(data)
    response.cookies.set(`room_access_${data.id}`, '1', {
        httpOnly: true,
        maxAge: 60 * 60 * 24 * 7,
        path: '/',
        sameSite: 'lax',
    })
    return response
}
