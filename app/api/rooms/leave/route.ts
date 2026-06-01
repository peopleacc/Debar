import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function POST(req: Request) {
    try {
        // sendBeacon mengirim body sebagai text, jadi parse manual
        const body = await req.text()
        let roomId: string, userId: string

        try {
            const parsed = JSON.parse(body)
            roomId = parsed.roomId
            userId = parsed.userId
        } catch {
            return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
        }

        if (!roomId || !userId) {
            return NextResponse.json({ error: 'Missing roomId or userId' }, { status: 400 })
        }

        // 1. Hapus partisipan ini dari room
        await supabaseAdmin
            .from('room_participants')
            .delete()
            .eq('room_id', roomId)
            .eq('user_id', userId)

        // 2. Cek apakah room masih punya partisipan
        const { count } = await supabaseAdmin
            .from('room_participants')
            .select('*', { count: 'exact', head: true })
            .eq('room_id', roomId)

        // 3. (Dihapus) Jangan hapus room secara otomatis meskipun kosong.
        // Ini untuk mencegah room terhapus saat Host hanya me-refresh (F5) halaman.
        // Room yang mati bisa dibersihkan menggunakan Cron Job atau tombol End Room nanti.

        return NextResponse.json({ success: true })
    } catch (error: any) {
        console.error('Leave room error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
