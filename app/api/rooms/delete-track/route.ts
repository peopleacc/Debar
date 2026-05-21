import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { auth } from '@/lib/auth'

export async function POST(req: Request) {
    try {
        const session = await auth()
        if (!session?.user?.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { roomId, trackId } = await req.json()
        if (!roomId || !trackId) {
            return NextResponse.json({ error: 'Missing parameters' }, { status: 400 })
        }

        // Cek apakah user adalah host
        const { data: room } = await supabaseAdmin
            .from('rooms')
            .select('host_id')
            .eq('id', roomId)
            .single()

        if (!room || room.host_id !== session.user.id) {
            return NextResponse.json({ error: 'Only host can delete tracks' }, { status: 403 })
        }

        // Hapus lagu dari room_queue
        await supabaseAdmin
            .from('room_queue')
            .delete()
            .eq('id', trackId)
            .eq('room_id', roomId)

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error('Delete track error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
