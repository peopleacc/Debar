import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

const MAX_PARTICIPANTS_FREE = 6
const MAX_PARTICIPANTS_PREMIUM = 15

export async function POST(req: Request) {
    try {
        const { roomId, userId } = await req.json()

        if (!roomId || !userId) {
            return NextResponse.json({ error: 'Missing roomId or userId' }, { status: 400 })
        }

        // Cek apakah user sudah ada di room_participants
        const { data: existing } = await supabaseAdmin
            .from('room_participants')
            .select('id')
            .eq('room_id', roomId)
            .eq('user_id', userId)
            .single()

        if (existing) {
            // User sudah ada → update last_active_at saja
            await supabaseAdmin
                .from('room_participants')
                .update({ last_active_at: new Date().toISOString() })
                .eq('id', existing.id)

            return NextResponse.json({ success: true })
        }

        // User belum ada → cek kapasitas sebelum insert

        // 1. Ambil data room + host_id
        const { data: room, error: roomError } = await supabaseAdmin
            .from('rooms')
            .select('id, host_id')
            .eq('id', roomId)
            .single()

        if (roomError || !room) {
            return NextResponse.json({ error: 'Room tidak ditemukan' }, { status: 404 })
        }

        // 2. Cek apakah Host premium
        const { data: hostUser } = await supabaseAdmin
            .from('users')
            .select('is_premium')
            .eq('id', room.host_id)
            .single()

        const isPremium = hostUser?.is_premium ?? false
        const maxParticipants = isPremium ? MAX_PARTICIPANTS_PREMIUM : MAX_PARTICIPANTS_FREE

        // 3. Hitung partisipan aktif (last_active_at > 30 detik yang lalu)
        const thirtySecondsAgo = new Date(Date.now() - 30_000).toISOString()
        const { count } = await supabaseAdmin
            .from('room_participants')
            .select('*', { count: 'exact', head: true })
            .eq('room_id', roomId)
            .gt('last_active_at', thirtySecondsAgo)

        const currentCount = count ?? 0

        if (currentCount >= maxParticipants) {
            return NextResponse.json(
                { error: 'Room penuh!', maxParticipants, currentCount },
                { status: 403 }
            )
        }

        // 4. Insert partisipan baru
        const { error: insertError } = await supabaseAdmin
            .from('room_participants')
            .insert({
                room_id: roomId,
                user_id: userId,
                last_active_at: new Date().toISOString(),
            })

        if (insertError) {
            // Jika duplikat (race condition), abaikan
            if (insertError.code === '23505') {
                return NextResponse.json({ success: true })
            }
            throw insertError
        }

        return NextResponse.json({ success: true, currentCount: currentCount + 1, maxParticipants })
    } catch (error: any) {
        console.error('Heartbeat error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
