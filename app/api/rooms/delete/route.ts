import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function POST(req: Request) {
    try {
        const { searchParams } = new URL(req.url)
        const roomId = searchParams.get('roomId')

        if (!roomId) {
            return NextResponse.json({ error: 'Missing roomId' }, { status: 400 })
        }

        // Hapus room dan semua antreannya (jika ada cascade delete, room_queue otomatis terhapus)
        const { error } = await supabaseAdmin
            .from('rooms')
            .delete()
            .eq('id', roomId)

        if (error) throw error

        return NextResponse.json({ success: true })
    } catch (error: any) {
        console.error('Gagal menghapus room:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
