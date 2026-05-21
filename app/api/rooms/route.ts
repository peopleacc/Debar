import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

function generateCode() {
    return Math.random().toString(36).substring(2, 8).toUpperCase()
}

export async function GET() {
    const { data, error } = await supabaseAdmin
        .from('rooms')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20)

    if (error) {
        console.error('API /rooms GET Error:', error)
        return NextResponse.json({ error }, { status: 500 })
    }

    // Jangan kirim password asli ke client, cukup flag has_password
    const safeData = (data || []).map((room: any) => ({
        ...room,
        has_password: !!room.room_password,
        room_password: undefined,
    }))
    return NextResponse.json(safeData)
}

export async function POST(req: Request) {
    const { hostId, roomName, roomPassword } = await req.json()
    const room_code = generateCode()

    const { data, error } = await supabaseAdmin
        .from('rooms')
        .insert({
            room_code,
            host_id: hostId,
            room_name: roomName || `Room ${room_code}`,
            room_password: roomPassword?.trim() || null,
        })
        .select()
        .single()

    if (error) {
        console.error('Create room error:', error)
        return NextResponse.json({ error }, { status: 500 })
    }

    // Set cookie akses otomatis untuk Host
    const response = NextResponse.json(data)
    response.cookies.set(`room_access_${data.id}`, '1', {
        httpOnly: true,
        maxAge: 60 * 60 * 24 * 7,
        path: '/',
        sameSite: 'lax',
    })
    return response
}