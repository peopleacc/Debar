import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

function generateCode() {
    return Math.random().toString(36).substring(2, 8).toUpperCase()
}

export async function GET() {
    // === LAZY CLEANUP ===
    // Tahap A: Hapus partisipan yang sudah tidak aktif (> 1 menit)
    await supabaseAdmin
        .from('room_participants')
        .delete()
        .lt('last_active_at', new Date(Date.now() - 60_000).toISOString())

    // Tahap B: Cari semua room, lalu filter yang tidak punya partisipan
    const { data: allRooms } = await supabaseAdmin
        .from('rooms')
        .select('id, room_participants(id)')

    if (allRooms && allRooms.length > 0) {
        const emptyRoomIds = allRooms
            .filter((r: any) => !r.room_participants || r.room_participants.length === 0)
            .map((r: any) => r.id)

        if (emptyRoomIds.length > 0) {
            await supabaseAdmin
                .from('rooms')
                .delete()
                .in('id', emptyRoomIds)
        }
    }

    // === Query normal: ambil daftar room yang masih hidup ===
    const { data, error } = await supabaseAdmin
        .from('rooms')
        .select('*, room_participants(count)')
        .eq('is_public', true)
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
        participant_count: room.room_participants?.[0]?.count ?? 0,
        room_participants: undefined,
    }))
    return NextResponse.json(safeData)
}

export async function POST(req: Request) {
    const { hostId, roomName, roomPassword, isPublic } = await req.json()
    const room_code = generateCode()

    const { data, error } = await supabaseAdmin
        .from('rooms')
        .insert({
            room_code,
            host_id: hostId,
            room_name: roomName || `Room ${room_code}`,
            room_password: roomPassword?.trim() || null,
            is_public: isPublic ?? true,
        })
        .select()
        .single()

    if (error) {
        console.error('Create room error:', error)
        return NextResponse.json({ error }, { status: 500 })
    }

    // Otomatis insert Host sebagai partisipan pertama
    await supabaseAdmin
        .from('room_participants')
        .insert({
            room_id: data.id,
            user_id: hostId,
            last_active_at: new Date().toISOString(),
        })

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